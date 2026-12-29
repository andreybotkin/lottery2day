"""Playful ways to a number."""

import numpy as np
from fastapi import APIRouter

from lottery2day.draws.domain.model import Prize
from lottery2day.draws.domain.schedule import next_draw_date
from lottery2day.entrypoints.api.dependencies import ContainerDep, SnapshotDep
from lottery2day.entrypoints.api.schemas import (
    BirthdayQuestion,
    ChanceQuestion,
    DreamQuestion,
    DreamSymbol,
    LuckyNumberQuestion,
    OracleQuestion,
    ReadingOut,
)
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.targets import positions
from lottery2day.oracles.domain.chance import consult_siam_si, consult_tarot, roll_dice
from lottery2day.oracles.domain.personal import (
    DREAM_BOOK,
    consult_birthday,
    consult_dream,
    consult_lucky_number,
)
from lottery2day.oracles.domain.reading import OracleKind, Reading

router = APIRouter()


@router.post("/oracles", tags=["oracles"])
def consult_oracle(
    question: OracleQuestion, snapshot: SnapshotDep, container: ContainerDep
) -> ReadingOut:
    """Ask an oracle for a number. Nothing about the question is stored."""
    target_date = next_draw_date(container.clock())
    consensus = (
        snapshot.forecasts[-1].consensus[Prize.FIRST]
        if snapshot.forecasts
        else DigitDistribution.uniform(positions(Prize.FIRST))
    )
    reading: Reading
    match question:
        case LuckyNumberQuestion():
            reading = consult_lucky_number(question.number, consensus, target_date)
        case BirthdayQuestion():
            reading = consult_birthday(question.born_on, consensus, target_date)
        case DreamQuestion():
            reading = consult_dream(question.symbols, consensus, target_date)
        case ChanceQuestion(kind=OracleKind.TAROT):
            reading = consult_tarot(consensus, np.random.default_rng())
        case ChanceQuestion(kind=OracleKind.SIAM_SI):
            reading = consult_siam_si(consensus, np.random.default_rng())
        case ChanceQuestion():
            reading = roll_dice(np.random.default_rng())
    return ReadingOut.of(reading, target_date)


@router.get("/oracles/dream-book", tags=["oracles"])
def list_dream_symbols() -> list[DreamSymbol]:
    return [DreamSymbol(symbol=name, digits=list(pair)) for name, pair in DREAM_BOOK.items()]
