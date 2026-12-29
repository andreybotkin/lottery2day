"""Levels, streaks and achievements, derived from a player's tickets."""

from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from math import isqrt

from lottery2day.arena.domain.model import MAX_TICKETS_PER_DRAW, Ticket
from lottery2day.draws.domain.model import Prize
from lottery2day.draws.domain.schedule import scheduled_between
from lottery2day.oracles.domain.reading import OracleKind

XP_PER_TICKET = 10
_XP_UNIT = 50


class Achievement(StrEnum):
    FIRST_TICKET = "first_ticket"
    FULL_HAND = "full_hand"
    ALL_ORACLES = "all_oracles"
    STREAK_3 = "streak_3"
    STREAK_12 = "streak_12"
    LUCKY_TAIL = "lucky_tail"
    THREE_DIGITS = "three_digits"
    MACHINE_BEATER = "machine_beater"


@dataclass(frozen=True, slots=True)
class Progress:
    xp: int
    level: int
    next_level_xp: int
    streak: int
    achievements: tuple[Achievement, ...]


def progress(tickets: Sequence[Ticket], consensus_points: Mapping[date, int]) -> Progress:
    xp = sum(XP_PER_TICKET + (ticket.points or 0) for ticket in tickets)
    level = 1 + isqrt(xp // _XP_UNIT)
    streak = _streak({ticket.target_date for ticket in tickets})
    return Progress(
        xp=xp,
        level=level,
        next_level_xp=level**2 * _XP_UNIT,
        streak=streak,
        achievements=tuple(_achievements(tickets, consensus_points)),
    )


def _streak(entered: set[date]) -> int:
    """Longest run of consecutive draws with at least one ticket."""
    best = current = 0
    previous: date | None = None
    for day in sorted(entered):
        follows = previous is not None and not scheduled_between(previous, day)
        current = current + 1 if follows else 1
        best = max(best, current)
        previous = day
    return best


def _achievements(
    tickets: Sequence[Ticket], consensus_points: Mapping[date, int]
) -> list[Achievement]:
    per_draw = Counter(ticket.target_date for ticket in tickets)
    best: dict[date, int] = defaultdict(int)
    for ticket in tickets:
        best[ticket.target_date] = max(best[ticket.target_date], ticket.points or 0)
    prizes = {prize for ticket in tickets for prize in ticket.prizes}
    streak = _streak(set(per_draw))
    earned = {
        Achievement.FIRST_TICKET: bool(tickets),
        Achievement.FULL_HAND: MAX_TICKETS_PER_DRAW in per_draw.values(),
        Achievement.ALL_ORACLES: set(OracleKind) <= {ticket.origin for ticket in tickets},
        Achievement.STREAK_3: streak >= 3,  # noqa: PLR2004
        Achievement.STREAK_12: streak >= 12,  # noqa: PLR2004
        Achievement.LUCKY_TAIL: Prize.LAST2 in prizes,
        Achievement.THREE_DIGITS: bool({Prize.FRONT3, Prize.LAST3} & prizes),
        Achievement.MACHINE_BEATER: any(
            day in consensus_points and points > consensus_points[day]
            for day, points in best.items()
        ),
    }
    return [achievement for achievement, is_earned in earned.items() if is_earned]
