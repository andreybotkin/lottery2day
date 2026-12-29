"""The official JSON API of the Government Lottery Office."""

from collections.abc import Mapping
from datetime import date
from typing import Any

import httpx

from lottery2day.draws.domain.model import FRONT3_INTRODUCED, Prize, PrizeSheet
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.domain.reconciliation import OFFICIAL_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch

_BASE_URL = "https://www.glo.or.th/api"
_PRIZE_KEYS = {
    Prize.FIRST: "first",
    Prize.SECOND: "second",
    Prize.THIRD: "third",
    Prize.FOURTH: "fourth",
    Prize.FIFTH: "fifth",
    Prize.LAST2: "last2",
    Prize.FRONT3: "last3f",
    Prize.LAST3: "last3b",
    Prize.NEAR_FIRST: "near1",
}


class GloSource:
    name = "glo.or.th"

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def latest(self) -> Claim | None:
        return self._claim(self._post("/lottery/getLatestLottery", None))

    def claim_for(self, held_on: date) -> Claim | None:
        body = {"date": f"{held_on:%d}", "month": f"{held_on:%m}", "year": f"{held_on:%Y}"}
        response = self._post("/checking/getLotteryResult", body)
        return self._claim(response.get("result")) if response else None

    def _post(self, path: str, body: Mapping[str, str] | None) -> Any:
        response = fetch(self._client, "POST", f"{_BASE_URL}{path}", json=body or {})
        try:
            return response.raise_for_status().json()["response"]
        except (httpx.HTTPStatusError, ValueError, KeyError) as error:
            message = f"{self.name}: unexpected answer, HTTP {response.status_code}"
            raise SourceUnavailableError(message) from error

    def _claim(self, result: Mapping[str, Any] | None) -> Claim | None:
        if not result or not result.get("data"):
            return None
        held_on = date.fromisoformat(result["date"])
        numbers = {
            prize: tuple(
                item["value"].strip()
                for item in (result["data"].get(key) or {}).get("number") or ()
                if item.get("value")
            )
            for prize, key in _PRIZE_KEYS.items()
        }
        if held_on < FRONT3_INTRODUCED:
            numbers[Prize.LAST3] += numbers.pop(Prize.FRONT3)
        if not numbers[Prize.FIRST]:
            return None
        return Claim(self.name, OFFICIAL_TRUST, held_on, PrizeSheet(numbers))
