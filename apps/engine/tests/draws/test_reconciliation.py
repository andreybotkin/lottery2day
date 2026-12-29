from datetime import date

import pytest

from lottery2day.draws.domain.model import Prize, PrizeSheet, Verification
from lottery2day.draws.domain.reconciliation import (
    ARCHIVE_TRUST,
    OFFICIAL_TRUST,
    Claim,
    reconcile,
)

DAY = date(2026, 12, 17)


def claim(source: str, first: str = "605203", last2: str = "01", trust: int = 1) -> Claim:
    return Claim(source, trust, DAY, PrizeSheet({Prize.FIRST: (first,), Prize.LAST2: (last2,)}))


def test_two_agreeing_sources_confirm_a_draw() -> None:
    draw = reconcile([claim("a"), claim("b")])
    assert draw.verification is Verification.CONFIRMED
    assert draw.sources == ("a", "b")
    assert not draw.dissent


def test_a_lone_source_is_not_a_confirmation() -> None:
    assert reconcile([claim("a")]).verification is Verification.SINGLE_SOURCE


def test_the_majority_wins_and_dissent_is_kept() -> None:
    draw = reconcile([claim("a"), claim("b"), claim("c", last2="99")])
    assert draw.last2 == "01"
    assert draw.verification is Verification.CONFIRMED
    assert draw.dissent == {"c": {Prize.LAST2: ("99",)}}


def test_an_unresolved_conflict_is_disputed() -> None:
    draw = reconcile([claim("a"), claim("b", first="111111")])
    assert draw.verification is Verification.DISPUTED


def test_the_official_source_outweighs_archives() -> None:
    official = claim("official", trust=OFFICIAL_TRUST)
    others = [claim(name, first="111111", trust=ARCHIVE_TRUST) for name in ("a", "b")]
    assert reconcile([official, *others]).first == "605203"


def test_incomplete_lists_do_not_vote() -> None:
    partial = Claim(
        "partial",
        ARCHIVE_TRUST,
        DAY,
        PrizeSheet({Prize.FIRST: ("605203",), Prize.LAST2: ("01",), Prize.LAST3: ("703",)}),
    )
    assert reconcile([partial, claim("b")]).sheet[Prize.LAST3] == ()


def test_claims_about_different_draws_cannot_be_mixed() -> None:
    other = Claim("b", ARCHIVE_TRUST, date(2026, 12, 1), claim("b").sheet)
    with pytest.raises(ValueError, match="exactly one draw"):
        reconcile([claim("a"), other])
