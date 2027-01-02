"""Result pages of Amarin TV, one for every draw, with all prizes."""

import re
from datetime import date

import httpx

from lottery2day.draws.domain.model import Numbers, Prize, PrizeSheet
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.domain.reconciliation import ARCHIVE_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch
from lottery2day.draws.infrastructure.sources.thai_text import parse_day, visible_text

_URL = "https://www.amarintv.com/lotto"
_HEADING = re.compile(r"ผลสลากกินแบ่งรัฐบาล วันที่ (\d{1,2} \S+ \d{4}) ")
_WORTH = r"(?:รางวัลละ )?[\d,]+ บาท"
# The first prize is printed digit by digit, and the short numbers stand before their titles.
_NUMBERS = {
    Prize.FIRST: rf"รางวัลที่ 1 {_WORTH} ((?:\d ){{6}})",
    Prize.LAST2: r"(?<!\S)(\d{2}) เลขท้าย 2 ตัว",
    Prize.FRONT3: r"(?<!\S)(\d{3} \d{3}) เลขหน้า 3 ตัว",
    Prize.LAST3: r"(?<!\S)(\d{3} \d{3}) เลขท้าย 3 ตัว",
} | {
    prize: rf"{title} มี \d+ รางวัล {_WORTH}(?: แชร์)?((?: \d{{6}}(?!\S))+)"
    for prize, title in {
        Prize.NEAR_FIRST: "รางวัลข้างเคียงรางวัลที่ 1",
        Prize.SECOND: "รางวัลที่ 2",
        Prize.THIRD: "รางวัลที่ 3",
        Prize.FOURTH: "รางวัลที่ 4",
        Prize.FIFTH: "รางวัลที่ 5",
    }.items()
}


class AmarinSource:
    name = "amarintv.com"

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def latest(self) -> Claim | None:
        return self._read(_URL)

    def claim_for(self, held_on: date) -> Claim | None:
        claim = self._read(f"{_URL}/{held_on}")
        return claim if claim and claim.held_on == held_on else None

    def _read(self, url: str) -> Claim | None:
        response = fetch(self._client, "GET", url)
        if response.status_code == httpx.codes.NOT_FOUND:
            return None
        text = visible_text(response.text)
        heading = _HEADING.search(text)
        if response.is_error or heading is None:
            message = f"{self.name}: unexpected answer, HTTP {response.status_code}"
            raise SourceUnavailableError(message)
        result = text[heading.end() :]
        sheet = PrizeSheet({prize: self._numbers(prize, result) for prize in Prize})
        return Claim(self.name, ARCHIVE_TRUST, parse_day(heading[1]), sheet)

    @staticmethod
    def _numbers(prize: Prize, text: str) -> Numbers:
        match = re.search(_NUMBERS[prize], text)
        if match is None:
            return ()
        digits = match[1].split()
        return ("".join(digits),) if prize is Prize.FIRST else tuple(digits)
