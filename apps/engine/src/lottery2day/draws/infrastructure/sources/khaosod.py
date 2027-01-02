"""The latest result as the Khaosod newspaper shows it, with all prizes."""

import json
import re
from collections import defaultdict
from datetime import date

import httpx

from lottery2day.draws.domain.model import Prize, PrizeSheet
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.domain.reconciliation import ARCHIVE_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch
from lottery2day.draws.infrastructure.sources.thai_text import (
    drawn_numbers,
    parse_day,
    visible_text,
)

_URL = "https://www.khaosod.co.th/lottery"
_NUMBERS = re.compile(r"var lotto_js = (\[.*?\]);", re.DOTALL)
_HEADING = re.compile(r"ผลสลากกินแบ่งรัฐบาล งวด (\d{1,2} \S+ \d{4})")
_PRIZE_TITLES = {
    "รางวัลที่ 1": Prize.FIRST,
    "รางวัลที่ 2": Prize.SECOND,
    "รางวัลที่ 3": Prize.THIRD,
    "รางวัลที่ 4": Prize.FOURTH,
    "รางวัลที่ 5": Prize.FIFTH,
    "เลขหน้า 3 ตัว": Prize.FRONT3,
    "เลขท้าย 3 ตัว": Prize.LAST3,
    "เลขท้าย 2 ตัว": Prize.LAST2,
    "รางวัลข้างเคียงรางวัลที่ 1": Prize.NEAR_FIRST,
}


class KhaosodSource:
    name = "khaosod.co.th"

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def latest(self) -> Claim | None:
        response = fetch(self._client, "GET", _URL)
        try:
            page = response.raise_for_status().text
            held_on = parse_day(_HEADING.findall(visible_text(page))[0])
            numbers = defaultdict(list)
            for item in json.loads(_NUMBERS.findall(page)[0]):
                numbers[_PRIZE_TITLES[item["title"]]].append(item["number"])
        except (httpx.HTTPStatusError, LookupError, TypeError, ValueError) as error:
            message = f"{self.name}: unexpected answer, HTTP {response.status_code}"
            raise SourceUnavailableError(message) from error
        sheet = PrizeSheet({prize: drawn_numbers(prize, it) for prize, it in numbers.items()})
        return Claim(self.name, ARCHIVE_TRUST, held_on, sheet)

    def claim_for(self, held_on: date) -> Claim | None:
        latest = self.latest()
        return latest if latest and latest.held_on == held_on else None
