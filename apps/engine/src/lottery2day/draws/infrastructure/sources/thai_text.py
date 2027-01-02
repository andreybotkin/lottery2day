"""Helpers for the Thai web pages that publish results."""

import html
import re
from collections.abc import Iterable
from datetime import date

from lottery2day.draws.domain.model import NUMBER_LENGTH, Numbers, Prize

BUDDHIST_ERA_OFFSET = 543

_MONTHS = (
    "มกราคม",
    "กุมภาพันธ์",
    "มีนาคม",
    "เมษายน",
    "พฤษภาคม",
    "มิถุนายน",
    "กรกฎาคม",
    "สิงหาคม",
    "กันยายน",
    "ตุลาคม",
    "พฤศจิกายน",
    "ธันวาคม",
)
_SHORT_MONTHS = (
    "ม.ค.",
    "ก.พ.",
    "มี.ค.",
    "เม.ย.",
    "พ.ค.",
    "มิ.ย.",
    "ก.ค.",
    "ส.ค.",
    "ก.ย.",
    "ต.ค.",
    "พ.ย.",
    "ธ.ค.",
)
_INVISIBLE = re.compile(r"<(script|style)\b.*?</\1\s*>|<!--.*?-->", re.DOTALL | re.IGNORECASE)
_TAG = re.compile(r"<[^>]+>")


def visible_text(page: str) -> str:
    """The text of an HTML page with single spaces between fragments."""
    return " ".join(html.unescape(_TAG.sub(" ", _INVISIBLE.sub(" ", page))).split())


def month_name(month: int) -> str:
    return _MONTHS[month - 1]


def month_number(name: str) -> int:
    return _MONTHS.index(name.strip()) + 1


def buddhist_year(held_on: date) -> int:
    return held_on.year + BUDDHIST_ERA_OFFSET


def parse_day(text: str) -> date:
    """Read a day such as "2 มกราคม 2570" or "2 ม.ค. 2570"."""
    day, month, year = text.split()
    names = _SHORT_MONTHS if month in _SHORT_MONTHS else _MONTHS
    return date(int(year) - BUDDHIST_ERA_OFFSET, names.index(month) + 1, int(day))


def drawn_numbers(prize: Prize, values: Iterable[str]) -> Numbers:
    """The numbers that are out. Live pages hold places for the others, such as "xxxxxx"."""
    return tuple(
        value
        for value in map(str.strip, values)
        if len(value) == NUMBER_LENGTH[prize] and value.isascii() and value.isdigit()
    )
