"""When draws happen.

Draws are held on the 1st and the 16th. The Government Lottery Office moves a draw when it
falls on certain holidays. Fixed shifts are rules here; one-off shifts are listed by date.
"""

from datetime import date, datetime, time, timedelta

from lottery2day.shared.clock import BANGKOK

_REGULAR_DAYS = (1, 16)
_FIXED_SHIFTS = {(1, 1): 2, (1, 16): 17, (5, 1): 2, (12, 16): 17}

SALES_CLOSE = time(14, 0)
"""Forecasts and arena tickets lock at this time, before the 14:30 broadcast."""

RESULTS_EXPECTED = time(14, 30)
SETTLEMENT_TOLERANCE_DAYS = 3
"""A draw settles a forecast even when it was postponed by up to this long at short notice."""


def scheduled_draw(year: int, month: int, regular_day: int) -> date:
    return date(year, month, _FIXED_SHIFTS.get((month, regular_day), regular_day))


def scheduled_between(after: date, before: date) -> list[date]:
    """Regularly scheduled draws strictly between two days."""
    months = {(after.year, after.month), (before.year, before.month)}
    cursor = after.replace(day=1)
    while cursor < before:
        months.add((cursor.year, cursor.month))
        cursor = (cursor + timedelta(days=32)).replace(day=1)
    candidates = (scheduled_draw(year, month, day) for year, month in months for day in (1, 16))
    return sorted(day for day in candidates if after < day < before)


def next_draw_date(now: datetime) -> date:
    """The first draw whose tickets can still be sold at the given moment."""
    local = now.astimezone(BANGKOK)
    earliest = local.date() if local.time() < SALES_CLOSE else local.date() + timedelta(days=1)
    year, month = earliest.year, earliest.month
    while True:
        for day in _REGULAR_DAYS:
            candidate = scheduled_draw(year, month, day)
            if candidate >= earliest:
                return candidate
        year, month = (year + 1, 1) if month == 12 else (year, month + 1)  # noqa: PLR2004


def sales_close_at(held_on: date) -> datetime:
    return datetime.combine(held_on, SALES_CLOSE, tzinfo=BANGKOK)


def is_result_window(now: datetime) -> bool:
    """Whether results of a draw held today may be appearing right now."""
    local = now.astimezone(BANGKOK)
    is_draw_day = any(
        scheduled_draw(local.year, local.month, day) == local.date() for day in _REGULAR_DAYS
    )
    window_end = time(18, 0)
    return is_draw_day and RESULTS_EXPECTED <= local.time() <= window_end
