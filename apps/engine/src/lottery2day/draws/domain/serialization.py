"""One stable JSON shape for draws, shared by the dataset file and the database."""

from collections.abc import Mapping
from datetime import date
from typing import Any

from lottery2day.draws.domain.model import Draw, Prize, PrizeSheet, Verification


def draw_to_dict(draw: Draw) -> dict[str, Any]:
    return {
        "date": draw.held_on.isoformat(),
        "verification": draw.verification.value,
        "sources": list(draw.sources),
        "prizes": {prize.value: list(numbers) for prize, numbers in draw.sheet.numbers.items()},
        "dissent": {
            source: {prize.value: list(numbers) for prize, numbers in prizes.items()}
            for source, prizes in draw.dissent.items()
        },
    }


def draw_from_dict(data: Mapping[str, Any]) -> Draw:
    return Draw(
        held_on=date.fromisoformat(data["date"]),
        sheet=PrizeSheet({Prize(key): tuple(numbers) for key, numbers in data["prizes"].items()}),
        verification=Verification(data["verification"]),
        sources=tuple(data["sources"]),
        dissent={
            source: {Prize(key): tuple(numbers) for key, numbers in prizes.items()}
            for source, prizes in data["dissent"].items()
        },
    )
