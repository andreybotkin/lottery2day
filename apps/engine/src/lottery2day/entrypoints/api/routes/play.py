"""Oracles, the arena and the catalogue of lotteries."""

import numpy as np
from fastapi import APIRouter, status

from lottery2day.catalog.lotteries import LOTTERIES
from lottery2day.draws.domain.model import Prize
from lottery2day.draws.domain.schedule import next_draw_date
from lottery2day.entrypoints.api.dependencies import ContainerDep, Limit, PlayerDep, SnapshotDep
from lottery2day.entrypoints.api.schemas import (
    BirthdayQuestion,
    ChanceQuestion,
    DreamQuestion,
    DreamSymbol,
    EntryIn,
    EntryOut,
    JoinIn,
    LotteryOut,
    LuckyNumberQuestion,
    NewPlayer,
    OracleQuestion,
    PlayerOut,
    ProfileOut,
    ReadingOut,
    StandingOut,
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


@router.post("/arena/players", tags=["arena"], status_code=status.HTTP_201_CREATED)
def join_arena(_: JoinIn, container: ContainerDep) -> NewPlayer:
    """Create a player under a random name for an adult who accepts the terms."""
    player, token = container.arena.join()
    return NewPlayer(player=PlayerOut.of(player), token=token)


@router.get("/arena/me", tags=["arena"])
def get_profile(player: PlayerDep, container: ContainerDep) -> ProfileOut:
    return ProfileOut.of(container.arena.profile(player))


@router.delete("/arena/me", tags=["arena"], status_code=status.HTTP_204_NO_CONTENT)
def leave_arena(player: PlayerDep, container: ContainerDep) -> None:
    """Delete the player with all numbers and points. This cannot be undone."""
    container.arena.leave(player)


@router.post("/arena/entries", tags=["arena"], status_code=status.HTTP_201_CREATED)
def enter_number(entry: EntryIn, player: PlayerDep, container: ContainerDep) -> EntryOut:
    return EntryOut.of(container.arena.enter(player, entry.number, entry.origin))


@router.get("/arena/standings", tags=["arena"])
def get_standings(container: ContainerDep, limit: Limit = 30) -> list[StandingOut]:
    return [StandingOut.of(row) for row in container.arena_repository.standings(limit)]


@router.get("/lotteries", tags=["catalogue"])
def list_lotteries() -> list[LotteryOut]:
    return [LotteryOut.of(lottery) for lottery in LOTTERIES]
