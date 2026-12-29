"""Read-side questions about the draw history."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date

from lottery2day.draws.domain.model import Draw, Prize, prizes_won


@dataclass(frozen=True, slots=True)
class Win:
    held_on: date
    prizes: tuple[Prize, ...]


def past_wins(ticket: str, history: Sequence[Draw]) -> list[Win]:
    """Every draw in which the ticket would have won something, newest first."""
    wins = [
        Win(held_on=draw.held_on, prizes=prizes)
        for draw in history
        if (prizes := prizes_won(ticket, draw.sheet))
    ]
    return wins[::-1]
