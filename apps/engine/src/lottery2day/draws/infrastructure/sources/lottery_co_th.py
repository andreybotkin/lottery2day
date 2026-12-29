"""Year pages of lottery.co.th, which list the headline prizes since 2016."""

import re
from datetime import date

import httpx

from lottery2day.draws.domain.model import Prize, PrizeSheet
from lottery2day.draws.domain.reconciliation import ARCHIVE_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch
from lottery2day.draws.infrastructure.sources.thai_text import (
    BUDDHIST_ERA_OFFSET,
    buddhist_year,
    month_number,
    visible_text,
)
from lottery2day.shared.clock import BANGKOK, system_clock

_RESULT = re.compile(
    r"ผลสลากกินแบ่งรัฐบาล (?P<day>\d{1,2}) (?P<month>[ก-๙]+) (?P<year>\d{2}) "
    r"รางวัลที่ 1 2 ตัว เลขท้าย 3 ตัว เลขหน้า 3 ตัว "
    r"(?P<first>\d{6}) (?P<last2>\d{2}) (?P<last3>\d{3} \d{3}) (?P<front3>\d{3} \d{3})(?!\d)"
)
_BUDDHIST_CENTURY = 2500


class LotteryCoThSource:
    name = "lottery.co.th"

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def latest(self) -> Claim | None:
        today = system_clock().astimezone(BANGKOK).date()
        claims = self.year(today.year) or self.year(today.year - 1)
        return claims[max(claims)] if claims else None

    def claim_for(self, held_on: date) -> Claim | None:
        return self.year(held_on.year).get(held_on)

    def year(self, year: int) -> dict[date, Claim]:
        url = f"https://www.lottery.co.th/year-{buddhist_year(date(year, 1, 1))}"
        response = fetch(self._client, "GET", url)
        if response.status_code == httpx.codes.NOT_FOUND:
            return {}
        claims = map(self._claim, _RESULT.finditer(visible_text(response.text)))
        return {claim.held_on: claim for claim in claims}

    def _claim(self, match: re.Match[str]) -> Claim:
        year = _BUDDHIST_CENTURY + int(match["year"]) - BUDDHIST_ERA_OFFSET
        held_on = date(year, month_number(match["month"]), int(match["day"]))
        sheet = PrizeSheet(
            {
                Prize.FIRST: (match["first"],),
                Prize.LAST2: (match["last2"],),
                Prize.LAST3: tuple(match["last3"].split()),
                Prize.FRONT3: tuple(match["front3"].split()),
            }
        )
        return Claim(self.name, ARCHIVE_TRUST, held_on, sheet)
