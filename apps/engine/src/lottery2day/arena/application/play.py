"""Use cases of the arena."""

import hashlib
import logging
import secrets
from collections.abc import Sequence
from dataclasses import dataclass, replace
from datetime import date
from uuid import NAMESPACE_URL, UUID, uuid4, uuid5

import numpy as np

from lottery2day.arena.domain.model import (
    KEPT_WITHOUT_NEW_ENTRIES,
    MAX_ENTRIES_PER_DRAW,
    Entry,
    Player,
    PlayerKind,
    random_handle,
    score,
)
from lottery2day.arena.domain.ports import ArenaRepository
from lottery2day.arena.domain.progress import Progress, progress
from lottery2day.draws.domain.model import Prize
from lottery2day.draws.domain.ports import DrawRepository
from lottery2day.draws.domain.schedule import next_draw_date
from lottery2day.forecasting.domain.forecast import CONSENSUS, MODELS, Forecast, settling_draw
from lottery2day.shared.clock import Clock
from lottery2day.shared.errors import DomainError, NotAllowedError

logger = logging.getLogger(__name__)


def machine_id(model: str) -> UUID:
    return uuid5(NAMESPACE_URL, f"https://lottery2day.com/models/{model}")


@dataclass(frozen=True, slots=True)
class Profile:
    player: Player
    entries: Sequence[Entry]
    progress: Progress


class Arena:
    def __init__(self, repository: ArenaRepository, draws: DrawRepository, clock: Clock) -> None:
        self._repository = repository
        self._draws = draws
        self._clock = clock

    def join(self) -> tuple[Player, str]:
        """Create a player with a random name. The token is shown once and stored as a hash."""
        rng = np.random.default_rng()
        player = Player(uuid4(), random_handle(rng), PlayerKind.HUMAN)
        token = secrets.token_urlsafe(32)
        self._repository.add_player(player, _hash(token))
        return player, token

    def authenticate(self, token: str) -> Player:
        player = self._repository.player_by_token(_hash(token))
        if player is None:
            raise NotAllowedError("Unknown player token")
        return player

    def enter(self, player: Player, number: str, origin: str) -> Entry:
        now = self._clock()
        entry = Entry(player.id, next_draw_date(now), number, origin, now)
        if not self._repository.add_entry(entry, limit=MAX_ENTRIES_PER_DRAW):
            raise DomainError(
                f"This number is already entered or there are {MAX_ENTRIES_PER_DRAW} for this draw"
            )
        return entry

    def leave(self, player: Player) -> None:
        """Forget a person completely: name, key, numbers and points."""
        self._repository.remove_person(player.id)

    def forget_idle_people(self) -> int:
        """Delete profiles that nobody has used for longer than the privacy policy allows."""
        forgotten = self._repository.remove_people_idle_since(
            self._clock() - KEPT_WITHOUT_NEW_ENTRIES
        )
        if forgotten:
            logger.info("Deleted %d idle profiles", forgotten)
        return forgotten

    def profile(self, player: Player) -> Profile:
        entries = self._repository.entries_of(player.id)
        consensus = self._repository.best_points(machine_id(CONSENSUS))
        return Profile(player, entries, progress(entries, consensus))

    def enter_machines(self, forecast: Forecast) -> None:
        """Every model plays its favourite first-prize number, by the same rules as people."""
        for model in MODELS:
            player = Player(machine_id(model), str(model), PlayerKind.MACHINE)
            self._repository.add_player(player, _hash(secrets.token_urlsafe(32)))
            number = forecast.picks[model][Prize.FIRST][0]
            entry = Entry(player.id, forecast.target_date, number, "model", self._clock())
            self._repository.add_entry(entry, limit=1)

    def settle(self, today: date) -> int:
        """Score all entries whose draw has taken place."""
        open_entries = self._repository.open_entries(today)
        if not open_entries:
            return 0
        draws = {draw.held_on: draw for draw in self._draws.history()}
        settled = []
        for entry in open_entries:
            draw = settling_draw(entry.target_date, draws)
            if draw is not None:
                points, prizes = score(entry.number, draw)
                settled.append(replace(entry, points=points, prizes=prizes))
        self._repository.settle(settled)
        if settled:
            logger.info("Scored %d entries", len(settled))
        return len(settled)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
