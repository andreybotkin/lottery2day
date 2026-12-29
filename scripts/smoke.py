#!/usr/bin/env python3
"""Check a running site from the outside: python3 scripts/smoke.py https://lottery2day.com

Needs nothing but the standard library. Reads only, so it is safe against production.
"""

import hashlib
import json
import sys
from collections.abc import Callable
from datetime import date
from urllib.request import Request, urlopen

LOCALES = ("en", "th")
PAGES = ("", "/history", "/play", "/play/tarot", "/arena", "/lab", "/draws", "/world", "/method", "/cookies",
         "/privacy", "/terms", "/responsible-play")
SEALED = ("target_date", "based_on", "picks", "weights", "consensus")
DISCLAIMERS = {"en": "not a recommendation", "th": "ไม่ใช่คำแนะนำ"}


class Site:
    def __init__(self, url: str) -> None:
        self.url = url.rstrip("/")

    def text(self, path: str) -> str:
        request = Request(self.url + path, headers={"User-Agent": "smoke-test"})
        with urlopen(request, timeout=20) as response:
            return response.read().decode()

    def api(self, path: str):
        return json.loads(self.text(f"/api/v1{path}"))


def every_page_answers(site: Site) -> str:
    for locale in LOCALES:
        for page in PAGES:
            html = site.text(f"/{locale}{page}")
            assert f'<html lang="{locale}"' in html, f"/{locale}{page} has the wrong language"
            assert DISCLAIMERS[locale] in html, f"/{locale}{page} has no disclaimer"
            assert "googletagmanager.com/gtm.js" not in html, f"/{locale}{page} tracks without consent"
    return f"{len(LOCALES) * len(PAGES)} pages"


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


def network_is_trained(site: Site) -> str:
    log = site.api("/training?limit=1")
    assert log["champion"], "no champion yet"
    return f"{log['total']} runs"


def world_has_twenty_more(site: Site) -> str:
    waiting = [it for it in site.api("/lotteries") if it["status"] == "in_development"]
    assert len(waiting) == 20, f"{len(waiting)} lotteries in development"
    return "20 lotteries in development"


CHECKS: tuple[Callable[[Site], str], ...] = (
    every_page_answers,
    forecast_is_sealed,
    forecast_follows_latest_draw,
    history_is_filled,
    network_is_trained,
    world_has_twenty_more,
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
