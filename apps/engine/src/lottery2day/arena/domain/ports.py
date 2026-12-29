"""What the arena needs to remember."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol
from uuid import UUID

from lottery2day.arena.domain.model import Entry, Player


@dataclass(frozen=True, slots=True)
class Standing:
    player: Player
    points: int
    entries: int


class ArenaRepository(Protocol):
    def add_player(self, player: Player, token_hash: str) -> None:
        """Insert a player. An existing player with the same id is kept."""
        ...

    def player_by_token(self, token_hash: str) -> Player | None: ...

    def remove_person(self, player_id: UUID) -> None:
        """Delete a person's profile with all entries. Models stay."""
        ...

    def remove_people_idle_since(self, moment: datetime) -> int:
        """Delete everyone whose last sign of life is older, and say how many there were."""
        ...

    def entries_of(self, player_id: UUID) -> Sequence[Entry]:
        """All entries of a player, newest first."""
        ...

    def add_entry(self, entry: Entry, *, limit: int) -> bool:
        """Insert an entry unless it is a duplicate or the player reached the limit."""
        ...

    def open_entries(self, until: date) -> Sequence[Entry]:
        """Entries without a score whose draw was due by the given day."""
        ...

    def settle(self, entries: Sequence[Entry]) -> None: ...

    def standings(self, limit: int) -> Sequence[Standing]:
        """Players by points, best first. Only the best entry of every draw counts."""
        ...

    def best_points(self, player_id: UUID) -> dict[date, int]:
        """The best settled entry of a player for every draw."""
        ...
