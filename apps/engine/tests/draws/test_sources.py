"""Adapters are tested against trimmed copies of real answers."""

import json
from datetime import date

import httpx
import pytest

from lottery2day.draws.domain.model import Prize
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.infrastructure.sources.glo import GloSource
from lottery2day.draws.infrastructure.sources.khaosod import KhaosodSource
from lottery2day.draws.infrastructure.sources.lottery_co_th import LotteryCoThSource
from lottery2day.draws.infrastructure.sources.sanook import SanookSource
from lottery2day.draws.infrastructure.sources.thairath import ThairathSource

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


def thairath_page(**numbers: list[str]) -> str:
    prizes = {"1": ["605203"], "6": ["703", "747"], "7": ["01"], "10": ["062", "766"]}
    items = {
        "lotteryDateTitle": "17 ธันวาคม 2569",
        "prizes": {key: {"data": values} for key, values in (prizes | numbers).items()},
    }
    data = {"props": {"initialState": {"lottery": {"data": {"items": items}}}}}
    return f'<script id="__NEXT_DATA__" type="application/json">{json.dumps(data)}</script>'


def test_thairath() -> None:
    claim = ThairathSource(answering(httpx.Response(200, html=thairath_page()))).latest()
    assert claim is not None
    assert claim.held_on == DAY
    assert claim.sheet.numbers == HEADLINE


def test_thairath_while_the_draw_is_on() -> None:
    page = thairath_page(**{"1": ["xxxxxx"], "6": ["703", ""]})
    claim = ThairathSource(answering(httpx.Response(200, html=page))).latest()
    assert claim is not None
    assert not claim.sheet.has_headline(DAY)
    assert claim.sheet[Prize.LAST2] == ("01",)


KHAOSOD_PAGE = """<p>ผลสลากกินแบ่งรัฐบาล</p> <p>งวด 17 ธ.ค. 2569</p><script>
var lotto_js = [{"title":"รางวัลที่ 1","number":"605203"},{"title":"เลขหน้า 3 ตัว","number":"766"},
{"title":"เลขหน้า 3 ตัว","number":"062"},{"title":"เลขท้าย 3 ตัว","number":"747"},
{"title":"เลขท้าย 3 ตัว","number":"703"},{"title":"เลขท้าย 2 ตัว","number":"01"}];</script>"""


def test_khaosod() -> None:
    source = KhaosodSource(answering(httpx.Response(200, html=KHAOSOD_PAGE)))
    claim = source.latest()
    assert claim is not None
    assert claim.held_on == DAY
    assert claim.sheet.numbers == HEADLINE
    assert source.claim_for(date(2026, 12, 1)) is None


@pytest.mark.parametrize("source", [ThairathSource, KhaosodSource])
def test_newspapers_with_an_unknown_page(source: type[ThairathSource | KhaosodSource]) -> None:
    with pytest.raises(SourceUnavailableError):
        source(answering(httpx.Response(200, html="<h1>Prove that you are human</h1>"))).latest()
