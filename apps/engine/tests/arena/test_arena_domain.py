from datetime import date
from uuid import uuid4

import numpy as np
import pytest

from conftest import NOW, make_draw
from lottery2day.arena.domain.model import Ticket, random_handle, score
from lottery2day.arena.domain.progress import Achievement, progress
from lottery2day.draws.domain.model import Prize
from lottery2day.oracles.domain.reading import OracleKind
from lottery2day.shared.errors import DomainError

PLAYER = uuid4()
DAYS = [date(2027, 1, 2), date(2027, 1, 17), date(2027, 2, 1), date(2027, 2, 16)]


def ticket(day: date, number: str = "123456", origin: str = "manual", points: int = 0) -> Ticket:
    return Ticket(PLAYER, day, number, origin, NOW, points)


def test_points_for_prizes_and_digits_in_place() -> None:
    draw = make_draw(DAYS[0], first="123456", last2="78")
    assert score("999978", draw) == (200, (Prize.LAST2,))
    assert score("123999", draw) == (30, ())
    assert score("123456", draw) == (10_060, (Prize.FIRST,))


def test_a_ticket_needs_six_digits() -> None:
    with pytest.raises(DomainError):
        ticket(DAYS[0], number="12")


def test_a_new_player_starts_at_level_one() -> None:
    fresh = progress([], {})
    assert (fresh.level, fresh.xp, fresh.streak, fresh.achievements) == (1, 0, 0, ())


def test_streaks_count_consecutive_draws() -> None:
    assert progress([ticket(day) for day in DAYS], {}).streak == 4
    assert progress([ticket(DAYS[0]), ticket(DAYS[2]), ticket(DAYS[3])], {}).streak == 2


def test_achievements() -> None:
    all_oracles = [ticket(DAYS[0], f"{i}00000", kind) for i, kind in enumerate(OracleKind)]
    assert Achievement.ALL_ORACLES in progress(all_oracles, {}).achievements
    five = [ticket(DAYS[0], f"{i}00000") for i in range(5)]
    assert Achievement.FULL_HAND in progress(five, {}).achievements
    ahead = progress([ticket(DAYS[0], points=30)], {DAYS[0]: 20}).achievements
    assert Achievement.MACHINE_BEATER in ahead


def test_levels_grow_with_experience() -> None:
    result = progress([ticket(DAYS[0], points=440)], {})
    assert result.xp == 450
    assert result.level == 4
    assert result.next_level_xp == 800


def test_handles_are_friendly() -> None:
    assert len(random_handle(np.random.default_rng(0)).split()) == 3
