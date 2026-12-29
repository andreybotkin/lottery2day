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
    MAX_TICKETS_PER_DRAW,
    Player,
    PlayerKind,
    Ticket,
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
    tickets: Sequence[Ticket]
    progress: Progress


class Arena:
    def __init__(self, repository: ArenaRepository, draws: DrawRepository, clock: Clock) -> None:
        self._repository = repository
        self._draws = draws
        self._clock = clock

    def join(self) -> tuple[Player, str]:
        """Create an anonymous player. The token is shown once and stored only as a hash."""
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

    def enter(self, player: Player, number: str, origin: str) -> Ticket:
        now = self._clock()
        ticket = Ticket(player.id, next_draw_date(now), number, origin, now)
        if not self._repository.add_ticket(ticket, limit=MAX_TICKETS_PER_DRAW):
            raise DomainError(
                f"This number is already entered or all {MAX_TICKETS_PER_DRAW} tickets are used"
            )
        return ticket

    def profile(self, player: Player) -> Profile:
        tickets = self._repository.tickets_of(player.id)
        consensus = self._repository.best_points(machine_id(CONSENSUS))
        return Profile(player, tickets, progress(tickets, consensus))

    def enter_machines(self, forecast: Forecast) -> None:
        """Every model plays its favourite first-prize number, by the same rules as people."""
        for model in MODELS:
            player = Player(machine_id(model), str(model), PlayerKind.MACHINE)
            self._repository.add_player(player, _hash(secrets.token_urlsafe(32)))
            number = forecast.picks[model][Prize.FIRST][0]
            ticket = Ticket(player.id, forecast.target_date, number, "model", self._clock())
            self._repository.add_ticket(ticket, limit=1)

    def settle(self, today: date) -> int:
        """Score all tickets whose draw has taken place."""
        open_tickets = self._repository.open_tickets(today)
        if not open_tickets:
            return 0
        draws = {draw.held_on: draw for draw in self._draws.history()}
        settled = []
        for ticket in open_tickets:
            draw = settling_draw(ticket.target_date, draws)
            if draw is not None:
                points, prizes = score(ticket.number, draw)
                settled.append(replace(ticket, points=points, prizes=prizes))
        self._repository.settle(settled)
        if settled:
            logger.info("Scored %d tickets", len(settled))
        return len(settled)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
