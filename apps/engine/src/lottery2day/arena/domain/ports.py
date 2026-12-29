"""What the arena needs to remember."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from typing import Protocol
from uuid import UUID

from lottery2day.arena.domain.model import Player, Ticket


@dataclass(frozen=True, slots=True)
class Standing:
    player: Player
    points: int
    tickets: int


class ArenaRepository(Protocol):
    def add_player(self, player: Player, token_hash: str) -> None:
        """Insert a player. An existing player with the same id is kept."""
        ...

    def player_by_token(self, token_hash: str) -> Player | None: ...

    def tickets_of(self, player_id: UUID) -> Sequence[Ticket]:
        """All tickets of a player, newest first."""
        ...

    def add_ticket(self, ticket: Ticket, *, limit: int) -> bool:
        """Insert a ticket unless it is a duplicate or the player reached the limit."""
        ...

    def open_tickets(self, until: date) -> Sequence[Ticket]:
        """Tickets without a score whose draw was due by the given day."""
        ...

    def settle(self, tickets: Sequence[Ticket]) -> None: ...

    def standings(self, limit: int) -> Sequence[Standing]:
        """Players by points, best first."""
        ...

    def best_points(self, player_id: UUID) -> dict[date, int]:
        """The best settled ticket of a player for every draw."""
        ...
