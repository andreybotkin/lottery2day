"""The versioned dataset of historical draws: how it is built, written and read."""

import json
import logging
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import replace
from datetime import date
from pathlib import Path

import httpx

from lottery2day.draws.domain.model import Draw, Prize, Verification
from lottery2day.draws.domain.ports import ResultSource, SourceUnavailableError
from lottery2day.draws.domain.reconciliation import Claim, reconcile
from lottery2day.draws.domain.serialization import draw_from_dict, draw_to_dict
from lottery2day.draws.infrastructure.sources.archives import (
    ml_thai_lottery,
    thai_lotto_archive,
    two_digit_results,
)
from lottery2day.draws.infrastructure.sources.lottery_co_th import LotteryCoThSource
from lottery2day.draws.infrastructure.sources.sanook import SanookSource

logger = logging.getLogger(__name__)

_LOTTERY_CO_TH_SINCE = 2016

# Some archives file a postponed draw under the date printed on its tickets.
_ACTUALLY_HELD_ON = {date(2020, 4, 1): date(2020, 5, 16)}


def build(client: httpx.Client) -> list[Draw]:
    """Collect claims from the archives and reconcile them into one history.

    The official API is left out on purpose: it rejects clients that download its history.
    """
    claims: dict[date, list[Claim]] = defaultdict(list)
    partial: list[Claim] = []
    for archive in (thai_lotto_archive, ml_thai_lottery, two_digit_results):
        for claim in map(_with_actual_date, archive(client)):
            (claims[claim.held_on] if claim.sheet[Prize.FIRST] else partial).append(claim)

    lottery_co_th = LotteryCoThSource(client)
    for year in range(_LOTTERY_CO_TH_SINCE, max(claims).year + 1):
        for claim in map(_with_actual_date, lottery_co_th.year(year).values()):
            claims[claim.held_on].append(claim)

    for claim in partial:
        if claim.held_on in claims:
            claims[claim.held_on].append(claim)
        else:
            logger.warning("%s lists an unknown draw on %s", claim.source, claim.held_on)

    tie_breaker = SanookSource(client)
    return [_settle(claims[held_on], tie_breaker) for held_on in sorted(claims)]


def _with_actual_date(claim: Claim) -> Claim:
    return replace(claim, held_on=_ACTUALLY_HELD_ON.get(claim.held_on, claim.held_on))


def _settle(claims: list[Claim], tie_breaker: ResultSource) -> Draw:
    """Reconcile a draw, asking one more source only when the archives disagree."""
    draw = reconcile(claims)
    if draw.verification is not Verification.DISPUTED:
        return draw
    try:
        extra = tie_breaker.claim_for(draw.held_on)
    except SourceUnavailableError as error:
        logger.warning("The draw of %s stays disputed: %s", draw.held_on, error)
        return draw
    return reconcile([*claims, extra]) if extra else draw


def write(draws: Iterable[Draw], path: Path) -> None:
    lines = (json.dumps(draw_to_dict(draw), separators=(",", ":")) for draw in draws)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def read(path: Path) -> list[Draw]:
    with path.open(encoding="utf-8") as file:
        return [draw_from_dict(json.loads(line)) for line in file]
