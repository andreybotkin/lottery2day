from datetime import date
from uuid import uuid4

import numpy as np
import pytest

from conftest import NOW, make_draw
from lottery2day.arena.domain.model import Entry, random_handle, score
from lottery2day.arena.domain.progress import Achievement, progress
from lottery2day.draws.domain.model import Prize
from lottery2day.shared.errors import DomainError

PLAYER = uuid4()
DAYS = [date(2027, 1, 2), date(2027, 1, 17), date(2027, 2, 1), date(2027, 2, 16)]


def entry(day: date, number: str = "123456", origin: str = "manual", points: int = 0) -> Entry:
    return Entry(PLAYER, day, number, origin, NOW, points)


def test_points_for_prizes_and_digits_in_place() -> None:
    draw = make_draw(DAYS[0], first="123456", last2="78")
    assert score("999978", draw) == (200, (Prize.LAST2,))
    assert score("123999", draw) == (30, ())
    assert score("123456", draw) == (10_060, (Prize.FIRST,))


def test_an_entry_needs_six_digits() -> None:
    with pytest.raises(DomainError):
        entry(DAYS[0], number="12")


def test_a_new_player_starts_at_level_one() -> None:
    fresh = progress([], {})
    assert (fresh.level, fresh.xp, fresh.achievements) == (1, 0, ())


def test_playing_often_earns_nothing() -> None:
    every_draw = [entry(day, f"{i}00000", points=0) for day in DAYS for i in range(5)]
    assert progress(every_draw, {}) == progress([], {})


def test_only_the_best_number_of_a_draw_counts() -> None:
    entries = [entry(DAYS[0], points=30), entry(DAYS[0], "654321", points=10)]
    assert progress(entries, {}).xp == 30


def test_achievements() -> None:
    assert progress([entry(DAYS[0], points=10)], {}).achievements == (Achievement.FIRST_POINTS,)
    ahead = progress([entry(DAYS[0], points=30)], {DAYS[0]: 20}).achievements
    assert Achievement.MACHINE_BEATER in ahead


def test_levels_grow_with_points() -> None:
    result = progress([entry(DAYS[0], points=450)], {})
    assert (result.level, result.next_level_xp) == (4, 800)


def test_handles_are_friendly() -> None:
    assert len(random_handle(np.random.default_rng(0)).split()) == 3
