"""Helpers for the Thai web pages that publish results."""

import html
import re
from datetime import date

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
