"""Time as the lottery sees it: Thailand has one time zone and no daylight saving."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta, timezone

BANGKOK = timezone(timedelta(hours=7), "ICT")

type Clock = Callable[[], datetime]


def system_clock() -> datetime:
    return datetime.now(UTC)
