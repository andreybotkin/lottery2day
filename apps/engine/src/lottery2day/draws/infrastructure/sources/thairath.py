"""The latest result as the Thairath newspaper shows it, with all prizes, while it is drawn."""

import json
import re
from collections.abc import Mapping
from datetime import date
from typing import Any

import httpx

from lottery2day.draws.domain.model import Prize, PrizeSheet
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.domain.reconciliation import ARCHIVE_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch
from lottery2day.draws.infrastructure.sources.thai_text import drawn_numbers, parse_day

_URL = "https://www.thairath.co.th/lottery"
_PAGE_DATA = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.DOTALL)
_PRIZE_KEYS = {
    Prize.FIRST: "1",
    Prize.SECOND: "2",
    Prize.THIRD: "3",
    Prize.FOURTH: "4",
    Prize.FIFTH: "5",
    Prize.LAST3: "6",
    Prize.LAST2: "7",
    Prize.FRONT3: "10",
    Prize.NEAR_FIRST: "11",
}


class ThairathSource:
    name = "thairath.co.th"

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def latest(self) -> Claim | None:
        response = fetch(self._client, "GET", _URL)
        try:
            page = json.loads(_PAGE_DATA.findall(response.raise_for_status().text)[0])
            result = page["props"]["initialState"]["lottery"]["data"]["items"]
            return self._claim(result)
        except (httpx.HTTPStatusError, LookupError, TypeError, ValueError) as error:
            message = f"{self.name}: unexpected answer, HTTP {response.status_code}"
            raise SourceUnavailableError(message) from error

    def claim_for(self, held_on: date) -> Claim | None:
        latest = self.latest()
        return latest if latest and latest.held_on == held_on else None

    def _claim(self, result: Mapping[str, Any]) -> Claim:
        prizes = result["prizes"]
        sheet = PrizeSheet(
            {
                prize: drawn_numbers(prize, (prizes.get(key) or {}).get("data") or ())
                for prize, key in _PRIZE_KEYS.items()
            }
        )
        return Claim(self.name, ARCHIVE_TRUST, parse_day(result["lotteryDateTitle"]), sheet)
