"""Levels and achievements, derived from a player's entries.

Only results count. Nothing rewards entering often, entering many numbers or never missing a draw,
because habits like these are what makes gambling harmful.
"""

from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from math import isqrt

from lottery2day.arena.domain.model import Entry
from lottery2day.draws.domain.model import Prize

_XP_UNIT = 50


class Achievement(StrEnum):
    FIRST_POINTS = "first_points"
    LUCKY_TAIL = "lucky_tail"
    THREE_DIGITS = "three_digits"
    MACHINE_BEATER = "machine_beater"


@dataclass(frozen=True, slots=True)
class Progress:
    xp: int
    level: int
    next_level_xp: int
    achievements: tuple[Achievement, ...]


def progress(entries: Sequence[Entry], consensus_points: Mapping[date, int]) -> Progress:
    """Only the best entry of a draw counts, so more numbers are not simply more points."""
    best = _best_points(entries)
    xp = sum(best.values())
    level = 1 + isqrt(xp // _XP_UNIT)
    return Progress(
        xp=xp,
        level=level,
        next_level_xp=level**2 * _XP_UNIT,
        achievements=tuple(_achievements(entries, best, consensus_points)),
    )


def _best_points(entries: Sequence[Entry]) -> dict[date, int]:
    best: dict[date, int] = defaultdict(int)
    for entry in entries:
        best[entry.target_date] = max(best[entry.target_date], entry.points or 0)
    return best


def _achievements(
    entries: Sequence[Entry], best: Mapping[date, int], consensus_points: Mapping[date, int]
) -> list[Achievement]:
    prizes = {prize for entry in entries for prize in entry.prizes}
    earned = {
        Achievement.FIRST_POINTS: any(best.values()),
        Achievement.LUCKY_TAIL: Prize.LAST2 in prizes,
        Achievement.THREE_DIGITS: bool({Prize.FRONT3, Prize.LAST3} & prizes),
        Achievement.MACHINE_BEATER: any(
            day in consensus_points and points > consensus_points[day]
            for day, points in best.items()
        ),
    }
    return [achievement for achievement, is_earned in earned.items() if is_earned]
