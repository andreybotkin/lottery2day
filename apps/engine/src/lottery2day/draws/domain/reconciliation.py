"""Turns what several sources claim about a draw into one accepted result."""

from collections import defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date

from lottery2day.draws.domain.model import (
    HEADLINE_PRIZES,
    Draw,
    Numbers,
    Prize,
    PrizeSheet,
    Verification,
)

OFFICIAL_TRUST = 3
ARCHIVE_TRUST = 1
_CONFIRMING_SOURCES = 2


@dataclass(frozen=True, slots=True)
class Claim:
    """What one source says about one draw."""

    source: str
    trust: int
    held_on: date
    sheet: PrizeSheet


@dataclass(frozen=True, slots=True)
class _Verdict:
    numbers: Numbers
    supporters: frozenset[str]
    opponents: Mapping[str, Numbers]


def reconcile(claims: Iterable[Claim]) -> Draw:
    """Accept, per prize, the numbers with the most trust behind them.

    A draw is confirmed when at least two sources support the first and the two-digit prize.
    It is disputed when sources disagree and no second source backs the accepted numbers.
    """
    evidence = list(claims)
    dates = {claim.held_on for claim in evidence}
    if len(dates) != 1:
        raise ValueError("Reconciliation needs claims about exactly one draw")
    held_on = dates.pop()

    verdicts = {
        prize: verdict for prize in Prize if (verdict := _decide(prize, evidence)) is not None
    }
    dissent: dict[str, dict[Prize, Numbers]] = defaultdict(dict)
    for prize, verdict in verdicts.items():
        for source, numbers in verdict.opponents.items():
            dissent[source][prize] = numbers

    return Draw(
        held_on=held_on,
        sheet=PrizeSheet({prize: verdict.numbers for prize, verdict in verdicts.items()}),
        verification=_verification(verdicts),
        sources=tuple(sorted({claim.source for claim in evidence})),
        dissent=dict(dissent),
    )


def _decide(prize: Prize, claims: list[Claim]) -> _Verdict | None:
    trust: dict[Numbers, int] = defaultdict(int)
    supporters: dict[Numbers, set[str]] = defaultdict(set)
    for claim in claims:
        # An incomplete list says nothing about the numbers it lacks, so it does not vote.
        if claim.sheet[prize] and claim.sheet.complete_for(prize, claim.held_on):
            trust[claim.sheet[prize]] += claim.trust
            supporters[claim.sheet[prize]].add(claim.source)
    if not trust:
        return None
    winner = max(trust, key=lambda numbers: (trust[numbers], len(supporters[numbers]), numbers))
    return _Verdict(
        numbers=winner,
        supporters=frozenset(supporters[winner]),
        opponents={
            source: numbers
            for numbers, sources in supporters.items()
            if numbers != winner
            for source in sources
        },
    )


def _verification(verdicts: Mapping[Prize, _Verdict]) -> Verification:
    headline = [verdicts[prize] for prize in HEADLINE_PRIZES if prize in verdicts]
    essential = [verdicts[prize] for prize in (Prize.FIRST, Prize.LAST2) if prize in verdicts]
    if any(len(v.supporters) < _CONFIRMING_SOURCES and v.opponents for v in headline):
        return Verification.DISPUTED
    if all(len(v.supporters) >= _CONFIRMING_SOURCES for v in essential):
        return Verification.CONFIRMED
    return Verification.SINGLE_SOURCE
