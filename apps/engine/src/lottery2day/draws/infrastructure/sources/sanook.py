"""Result pages of the Sanook news portal."""

import re
from datetime import date

import httpx

from lottery2day.draws.domain.model import FRONT3_INTRODUCED, Prize, PrizeSheet
from lottery2day.draws.domain.reconciliation import ARCHIVE_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch
from lottery2day.draws.infrastructure.sources.thai_text import (
    buddhist_year,
    month_name,
    visible_text,
)

_HEADLINE = re.compile(
    r"รางวัลที่ 1 (?:รางวัลละ )?[\d,]+ บาท (?P<first>\d{6}) "
    r".*?เลขหน้า 3 ตัว .*?บาท (?P<front3>\d{3} \d{3}) "
    r".*?เลขท้าย 3 ตัว .*?บาท (?P<last3>\d{3} \d{3}) "
    r".*?เลขท้าย 2 ตัว .*?บาท (?P<last2>\d{2})(?!\d)"
)


class SanookSource:
    """Supports the current prize format only, which is all that live checks need."""

    name = "sanook.com"

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def claim_for(self, held_on: date) -> Claim | None:
        if held_on < FRONT3_INTRODUCED:
            return None
        year = buddhist_year(held_on)
        url = f"https://news.sanook.com/lotto/check/{held_on:%d%m}{year}/"
        text = visible_text(fetch(self._client, "GET", url).text)
        # Unknown dates are answered with some other draw, so the page must name this one.
        title = f"งวดวันที่ {held_on.day} {month_name(held_on.month)} {year}"
        start = text.find(title)
        match = _HEADLINE.search(text, start) if start >= 0 else None
        if match is None:
            return None
        sheet = PrizeSheet(
            {
                Prize.FIRST: (match["first"],),
                Prize.LAST2: (match["last2"],),
                Prize.LAST3: tuple(match["last3"].split()),
                Prize.FRONT3: tuple(match["front3"].split()),
            }
        )
        return Claim(self.name, ARCHIVE_TRUST, held_on, sheet)
