#!/usr/bin/env python3
"""Check a running site from the outside: python3 scripts/smoke.py https://lottery2day.com

Needs nothing but the standard library. Reads only, so it is safe against production.
"""

import hashlib
import json
import re
import sys
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from itertools import product
from urllib.request import Request, urlopen

LOCALES = ("en", "th")
PAGES = ("", "/history", "/play", "/play/tarot", "/lab", "/models", "/models/1", "/blog", "/draws", "/method", "/cookies",
         "/privacy", "/terms", "/responsible-play")
SEALED = ("target_date", "based_on", "picks", "weights", "consensus")
AGE_GATE = 'id="age-gate"'
DISCLAIMERS = {"en": "not a recommendation", "th": "ไม่ใช่คำแนะนำ"}


class Site:
    def __init__(self, url: str) -> None:
        self.url = url.rstrip("/")

    def text(self, path: str, body: bytes | None = None, **headers: str) -> str:
        headers = {"User-Agent": "smoke-test", **headers}
        request = Request(self.url + path, data=body, headers=headers)
        with urlopen(request, timeout=20) as response:
            return response.read().decode()

    def api(self, path: str):
        return json.loads(self.text(f"/api/v1{path}"))


def every_page_answers(site: Site) -> str:
    def check(address: tuple[str, str]) -> None:
        locale, page = address
        html = site.text(f"/{locale}{page}")
        assert f'<html lang="{locale}"' in html, f"/{locale}{page} has the wrong language"
        assert DISCLAIMERS[locale] in html, f"/{locale}{page} has no disclaimer"
        assert AGE_GATE in html, f"/{locale}{page} does not ask for the age"
        assert "googletagmanager.com/gtm.js" not in html, f"/{locale}{page} tracks without consent"

    addresses = list(product(LOCALES, PAGES))
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(check, addresses))
    return f"{len(addresses)} pages"


def language_follows_the_browser(site: Site) -> str:
    for wish, locale in (("th-TH,th;q=0.9,en;q=0.8", "th"), ("en-GB", "en"), ("de", "en")):
        html = site.text("/", **{"Accept-Language": wish})
        assert f'<html lang="{locale}"' in html, f"{wish} does not lead to {locale}"
    return ", ".join(LOCALES)


def search_engines_find_every_draw(site: Site) -> str:
    latest = site.api("/draw-dates")[0]
    addresses = re.findall(r"<loc>(.*?)</loc>", site.text("/sitemap.xml"))
    for locale in LOCALES:
        path = f"/{locale}/draws/{latest}"
        assert any(it.endswith(path) for it in addresses), f"{path} is not in the sitemap"
        html = site.text(path)
        for mark in ('rel="canonical"', 'property="og:image"', "application/ld+json"):
            assert mark in html, f"{path} has no {mark}"
    return f"{len(addresses)} addresses"


def assistants_are_served(site: Site) -> str:
    assert "not a recommendation" in site.text("/llms.txt"), "llms.txt has no disclaimer"

    def call(tool: str, **arguments: str) -> str:
        question = {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                    "params": {"name": tool, "arguments": arguments}}
        accept = "application/json, text/event-stream"
        return site.text("/mcp", json.dumps(question).encode(),
                         **{"Content-Type": "application/json", "Accept": accept})

    reply = call("get_forecast")
    assert site.api("/forecasts/current")["seal"] in reply, "the tool gave another forecast"
    assert "not a recommendation" in reply, "the tool gave no disclaimer"
    assert "meaning" in call("play_game", game="tarot"), "the cards have no meaning"
    cards = call("read_tarot", language="ru")
    assert "how_to_read" in cards and "Прошлое" in cards, "the cards speak no Russian"
    stick = call("draw_siam_si", language="de")
    assert "how_to_read" in stick and "into German" in stick, "the stick asks for no translation"
    assert "lottery" not in cards + stick, "a fortune talks about the lottery"
    return "llms.txt and MCP"


def forecast_is_sealed(site: Site) -> str:
    forecast = site.api("/forecasts/current")
    sealed = {key: forecast[key] for key in SEALED}
    text = json.dumps(sealed, sort_keys=True, separators=(",", ":"))
    assert hashlib.sha256(text.encode()).hexdigest() == forecast["seal"], "the seal is broken"
    assert forecast["origin"] == "live", "the current forecast is simulated"
    return f"for {forecast['target_date']}"


def forecast_follows_latest_draw(site: Site) -> str:
    latest = site.api("/draws?limit=1")["items"][0]["held_on"]
    forecast = site.api("/forecasts/current")
    assert forecast["based_on"] == latest, f"based on {forecast['based_on']}, not on {latest}"
    assert date.fromisoformat(forecast["target_date"]) > date.fromisoformat(latest)
    return f"based on {latest}"


def history_is_filled(site: Site) -> str:
    entries = site.api("/models/consensus/history/last2")["entries"]
    assert len(entries) > 700, f"only {len(entries)} entries"
    return f"{len(entries)} forecasts"


def every_edition_speaks_for_itself(site: Site) -> str:
    editions = site.api("/editions")
    current = site.api("/forecasts/current")
    for edition in editions:
        number = edition["number"]
        own = site.api(f"/forecasts/{current['target_date']}?edition={number}")
        assert own["edition"] == number, f"edition {number} has no forecast of its own"
        if edition["status"] == "in_service":
            assert own["seal"] == current["seal"], f"edition {number} did not make the forecast"
    assert editions[-1]["number"] == 1, "the first edition is gone"
    assert current["edition"], "nobody made the current forecast"
    return f"{len(editions)}, in service: {current['edition']}"


def network_is_trained(site: Site) -> str:
    log = site.api("/training?limit=1")
    assert log["champion"], "no champion yet"
    return f"{log['total']} runs"


CHECKS: tuple[Callable[[Site], str], ...] = (
    every_page_answers,
    language_follows_the_browser,
    search_engines_find_every_draw,
    assistants_are_served,
    forecast_is_sealed,
    forecast_follows_latest_draw,
    history_is_filled,
    every_edition_speaks_for_itself,
    network_is_trained,
)


def main() -> int:
    site = Site(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000")
    failures = 0
    for check in CHECKS:
        name = check.__name__.replace("_", " ")
        try:
            print(f"ok    {name}: {check(site)}")
        except Exception as error:  # noqa: BLE001 - every failure is reported, none stops the run
            failures += 1
            print(f"FAIL  {name}: {error}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
