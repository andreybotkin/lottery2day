from datetime import date, datetime

import pytest

from lottery2day.draws.domain.schedule import is_result_time, next_draw_date, scheduled_between
from lottery2day.shared.clock import BANGKOK


@pytest.mark.parametrize(
    ("now", "expected"),
    [
        (datetime(2026, 12, 29, 12, 0, tzinfo=BANGKOK), date(2027, 1, 2)),
        (datetime(2027, 1, 2, 13, 59, tzinfo=BANGKOK), date(2027, 1, 2)),
        (datetime(2027, 1, 2, 14, 0, tzinfo=BANGKOK), date(2027, 1, 17)),
        (datetime(2027, 4, 20, 9, 0, tzinfo=BANGKOK), date(2027, 5, 2)),
        (datetime(2027, 2, 16, 15, 0, tzinfo=BANGKOK), date(2027, 3, 1)),
    ],
)
def test_next_draw_skips_holidays_and_closed_draws(now: datetime, expected: date) -> None:
    assert next_draw_date(now) == expected


def test_scheduled_draws_between_two_days() -> None:
    assert scheduled_between(date(2026, 12, 1), date(2027, 1, 17)) == [
        date(2026, 12, 17),
        date(2027, 1, 2),
    ]
    assert scheduled_between(date(2026, 12, 17), date(2027, 1, 2)) == []


def test_results_are_expected_only_on_draw_afternoons() -> None:
    assert is_result_time(datetime(2027, 1, 2, 14, 30, tzinfo=BANGKOK))
    assert is_result_time(datetime(2027, 1, 2, 22, 0, tzinfo=BANGKOK))
    assert not is_result_time(datetime(2027, 1, 2, 9, 0, tzinfo=BANGKOK))
    assert not is_result_time(datetime(2027, 1, 3, 15, 0, tzinfo=BANGKOK))
