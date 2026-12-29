"""The committed dataset is part of the product, so its promises are tested."""

from datetime import date
from pathlib import Path

from conftest import DATASET
from lottery2day.draws.domain.model import Prize, Verification
from lottery2day.draws.infrastructure import dataset

DRAWS = dataset.read(DATASET)


def test_history_is_complete_and_ordered() -> None:
    days = [draw.held_on for draw in DRAWS]
    assert days == sorted(set(days))
    assert days[0] == date(1995, 1, 16)
    assert len(days) >= 764
    per_year = {year: sum(day.year == year for day in days) for year in range(1996, 2026)}
    # Three draws were cancelled in spring 2020. The first draw of 2024 was held in 2023 and
    # the last one moved to January 2025.
    assert {year: count for year, count in per_year.items() if count != 24} == {2020: 21, 2024: 23}


def test_no_draw_is_listed_under_two_dates() -> None:
    results = {(draw.first, draw.last2, draw.sheet[Prize.LAST3]) for draw in DRAWS}
    assert len(results) == len(DRAWS)


def test_every_draw_has_its_headline_prizes_and_no_open_dispute() -> None:
    for draw in DRAWS:
        assert draw.verification is not Verification.DISPUTED
        for prize in (Prize.FIRST, Prize.LAST2, Prize.LAST3, Prize.FRONT3):
            assert draw.sheet.complete_for(prize, draw.held_on), (draw.held_on, prize)


def test_writing_and_reading_is_lossless(tmp_path: Path) -> None:
    dataset.write(DRAWS[-5:], tmp_path / "draws.jsonl")
    assert dataset.read(tmp_path / "draws.jsonl") == DRAWS[-5:]
