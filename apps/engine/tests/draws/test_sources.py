"""Adapters are tested against trimmed copies of real answers."""

from datetime import date

import httpx
import pytest

from lottery2day.draws.domain.model import Prize
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.infrastructure.sources.glo import GloSource
from lottery2day.draws.infrastructure.sources.lottery_co_th import LotteryCoThSource
from lottery2day.draws.infrastructure.sources.sanook import SanookSource

DAY = date(2026, 12, 17)
HEADLINE = {
    Prize.FIRST: ("605203",),
    Prize.FRONT3: ("062", "766"),
    Prize.LAST3: ("703", "747"),
    Prize.LAST2: ("01",),
}


def answering(response: httpx.Response) -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(lambda _: response))


def glo_result() -> dict[str, object]:
    values = {
        "first": ["605203"],
        "last2": ["01"],
        "last3f": ["766", "062"],
        "last3b": ["747", "703"],
    }
    data = {
        key: {"number": [{"round": 1, "value": value} for value in numbers]}
        for key, numbers in values.items()
    }
    return {"date": "2026-12-17", "data": data}


def test_glo_api() -> None:
    client = answering(httpx.Response(200, json={"response": glo_result()}))
    claim = GloSource(client).latest()
    assert claim is not None
    assert claim.held_on == DAY
    assert claim.sheet.numbers == HEADLINE


def test_glo_api_without_a_result() -> None:
    assert GloSource(answering(httpx.Response(200, json={"response": None}))).latest() is None


def test_glo_api_refusing_to_answer() -> None:
    client = answering(httpx.Response(403, html="<title>Request Rejected</title>"))
    with pytest.raises(SourceUnavailableError):
        GloSource(client).latest()


def test_lottery_co_th() -> None:
    page = """<h3>ผลสลากกินแบ่งรัฐบาล 17 ธันวาคม 69</h3><table><tr><th>รางวัลที่ 1</th>
    <th>2 ตัว</th><th>เลขท้าย 3 ตัว</th><th>เลขหน้า 3 ตัว</th></tr><tr><td>605203</td><td>01</td>
    <td>747 703</td><td>766 062</td></tr></table>"""
    claim = LotteryCoThSource(answering(httpx.Response(200, html=page))).claim_for(DAY)
    assert claim is not None
    assert claim.sheet.numbers == HEADLINE


SANOOK_PAGE = """<h1>ผลสลากกินแบ่งรัฐบาล งวดวันที่ 17 ธันวาคม 2569</h1>
<div>รางวัลที่ 1 <span>รางวัลละ 6,000,000 บาท</span> <strong>605203</strong></div>
<div>เลขหน้า 3 ตัว <span>2 รางวัลๆละ 4,000 บาท</span> <strong>062</strong> <strong>766</strong></div>
<div>เลขท้าย 3 ตัว <span>2 รางวัลๆละ 4,000 บาท</span> <strong>703</strong> <strong>747</strong></div>
<div>เลขท้าย 2 ตัว <span>1 รางวัลๆละ 2,000 บาท</span> <strong>01</strong></div>"""


def test_sanook() -> None:
    claim = SanookSource(answering(httpx.Response(200, html=SANOOK_PAGE))).claim_for(DAY)
    assert claim is not None
    assert claim.sheet.numbers == HEADLINE


def test_sanook_answering_with_another_draw() -> None:
    client = answering(httpx.Response(200, html=SANOOK_PAGE))
    assert SanookSource(client).claim_for(date(2026, 12, 1)) is None
