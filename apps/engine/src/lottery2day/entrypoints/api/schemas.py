"""Response and request bodies of the public API."""

from datetime import date, datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from lottery2day.arena.application.play import Profile
from lottery2day.arena.domain.model import Entry, Player, PlayerKind
from lottery2day.arena.domain.ports import Standing
from lottery2day.arena.domain.progress import Achievement
from lottery2day.catalog.lotteries import Lottery, Status
from lottery2day.draws.domain.model import Draw, Prize, Verification
from lottery2day.forecasting.domain.evaluation import Skill
from lottery2day.forecasting.domain.experts.base import ExpertName
from lottery2day.forecasting.domain.forecast import Forecast, HistoryEntry, Origin, Outcome
from lottery2day.forecasting.domain.neural.school import Verdict
from lottery2day.forecasting.domain.ports import TrainingRun
from lottery2day.forecasting.domain.randomness import Check, CheckResult
from lottery2day.oracles.domain.reading import OracleKind, Reading

type SixDigits = Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")]
type ModelName = Literal["consensus"] | ExpertName
type Target = Literal[Prize.FIRST, Prize.FRONT3, Prize.LAST3, Prize.LAST2]


class Schema(BaseModel):
    model_config = ConfigDict(frozen=True)


class DrawOut(Schema):
    held_on: date
    verification: Verification
    sources: list[str]
    disputed_by: list[str]
    prizes: dict[Prize, list[str]]

    @classmethod
    def of(cls, draw: Draw) -> Self:
        return cls(
            held_on=draw.held_on,
            verification=draw.verification,
            sources=list(draw.sources),
            disputed_by=sorted(draw.dissent),
            prizes={prize: list(numbers) for prize, numbers in draw.sheet.numbers.items()},
        )


class DrawPage(Schema):
    total: int
    items: list[DrawOut]


class WinOut(Schema):
    held_on: date
    prizes: list[Prize]


class NumberHistory(Schema):
    number: str
    draws_checked: int
    wins: list[WinOut]


class CheckOut(Schema):
    check: Check
    target: Prize
    position: int
    p_value: float
    suspicious: bool

    @classmethod
    def of(cls, result: CheckResult) -> Self:
        return cls(
            check=result.check,
            target=result.target,
            position=result.position,
            p_value=result.p_value,
            suspicious=result.suspicious,
        )


class Statistics(Schema):
    draws: int
    first_draw: date
    frequencies: dict[Prize, list[list[int]]]
    """Per prize and position, how often each digit from 0 to 9 was drawn."""
    audit: list[CheckOut]


class ForecastOut(Schema):
    target_date: date
    based_on: date
    origin: Origin
    published_at: datetime
    seal: str
    picks: dict[str, dict[Prize, list[str]]]
    weights: dict[Prize, dict[str, float]]
    consensus: dict[Prize, list[list[float]]]

    @classmethod
    def of(cls, forecast: Forecast) -> Self:
        content = forecast.content()
        return cls(
            target_date=forecast.target_date,
            based_on=forecast.based_on,
            origin=forecast.origin,
            published_at=forecast.published_at,
            seal=forecast.seal,
            picks=content["picks"],
            weights=content["weights"],
            consensus=content["consensus"],
        )


class Tally(Schema):
    """Hits of a model next to what blind guessing would be expected to score."""

    draws: int
    hits: int
    close: int
    expected_hits: float

    @classmethod
    def of(cls, entries: list[HistoryEntry]) -> Self:
        return cls(
            draws=len(entries),
            hits=sum(entry.outcome is Outcome.HIT for entry in entries),
            close=sum(entry.outcome is Outcome.CLOSE for entry in entries),
            expected_hits=sum(entry.chance for entry in entries),
        )


class HistoryEntryOut(Schema):
    held_on: date
    origin: Origin
    picks: list[str]
    winners: list[str]
    outcome: Outcome
    chance: float

    @classmethod
    def of(cls, entry: HistoryEntry) -> Self:
        return cls(
            held_on=entry.held_on,
            origin=entry.origin,
            picks=list(entry.picks),
            winners=list(entry.winners),
            outcome=entry.outcome,
            chance=entry.chance,
        )


class ModelHistory(Schema):
    model: str
    prize: Prize
    simulated: Tally
    live: Tally
    entries: list[HistoryEntryOut]


class ModelStanding(Schema):
    model: str
    weight: float | None
    """Share in the current consensus, absent for the consensus itself."""
    simulated: Tally
    live: Tally


class WeightPoint(Schema):
    target_date: date
    weights: dict[str, float]


class ModelBoard(Schema):
    prize: Prize
    models: list[ModelStanding]
    weights: list[WeightPoint]


class SkillOut(Schema):
    advantage: float
    standard_error: float

    @classmethod
    def of(cls, skill: Skill) -> Self:
        return cls(advantage=skill.advantage, standard_error=skill.standard_error)


class TrainingRunOut(Schema):
    finished_at: datetime
    verdict: Verdict
    steps: int
    learning_rate: float
    against_chance: SkillOut
    against_champion: SkillOut

    @classmethod
    def of(cls, run: TrainingRun) -> Self:
        return cls(
            finished_at=run.finished_at,
            verdict=run.verdict,
            steps=run.lesson.steps,
            learning_rate=run.lesson.learning_rate,
            against_chance=SkillOut.of(run.against_chance),
            against_champion=SkillOut.of(run.against_champion),
        )


class TrainingLog(Schema):
    total: int
    champion: TrainingRunOut | None
    recent: list[TrainingRunOut]


class LotteryOut(Schema):
    slug: str
    name: str
    countries: list[str]
    format: str
    jackpot_odds: int
    status: Status

    @classmethod
    def of(cls, lottery: Lottery) -> Self:
        return cls(
            slug=lottery.slug,
            name=lottery.name,
            countries=list(lottery.countries),
            format=lottery.format,
            jackpot_odds=lottery.jackpot_odds,
            status=lottery.status,
        )


class LuckyNumberQuestion(Schema):
    kind: Literal[OracleKind.LUCKY_NUMBER]
    number: Annotated[int, Field(ge=0, le=999_999)]


class BirthdayQuestion(Schema):
    kind: Literal[OracleKind.BIRTHDAY]
    born_on: Annotated[date, Field(ge=date(1900, 1, 1))]


class DreamQuestion(Schema):
    kind: Literal[OracleKind.DREAM]
    symbols: Annotated[list[str], Field(min_length=1, max_length=3)]


class ChanceQuestion(Schema):
    kind: Literal[OracleKind.TAROT, OracleKind.DICE, OracleKind.SIAM_SI]


type OracleQuestion = Annotated[
    LuckyNumberQuestion | BirthdayQuestion | DreamQuestion | ChanceQuestion,
    Field(discriminator="kind"),
]


class StepOut(Schema):
    symbol: str
    digits: list[int]
    detail: str


class ReadingOut(Schema):
    kind: OracleKind
    target_date: date
    steps: list[StepOut]
    number: str

    @classmethod
    def of(cls, reading: Reading, target_date: date) -> Self:
        return cls(
            kind=reading.kind,
            target_date=target_date,
            steps=[
                StepOut(symbol=step.symbol, digits=list(step.digits), detail=step.detail)
                for step in reading.steps
            ],
            number=reading.number,
        )


class DreamSymbol(Schema):
    symbol: str
    digits: list[int]


class PlayerOut(Schema):
    id: UUID
    handle: str
    kind: PlayerKind

    @classmethod
    def of(cls, player: Player) -> Self:
        return cls(id=player.id, handle=player.handle, kind=player.kind)


class JoinIn(Schema):
    """Both have to be true: without them no profile is created."""

    is_adult: Literal[True]
    accepts_terms: Literal[True]


class NewPlayer(Schema):
    player: PlayerOut
    token: str


class EntryIn(Schema):
    number: SixDigits
    origin: Literal["manual", "consensus"] | OracleKind = "manual"


class EntryOut(Schema):
    target_date: date
    number: str
    origin: str
    points: int | None
    prizes: list[Prize]

    @classmethod
    def of(cls, entry: Entry) -> Self:
        return cls(
            target_date=entry.target_date,
            number=entry.number,
            origin=entry.origin,
            points=entry.points,
            prizes=list(entry.prizes),
        )


class ProfileOut(Schema):
    player: PlayerOut
    entries: list[EntryOut]
    xp: int
    level: int
    next_level_xp: int
    achievements: list[Achievement]

    @classmethod
    def of(cls, profile: Profile) -> Self:
        progress = profile.progress
        return cls(
            player=PlayerOut.of(profile.player),
            entries=[EntryOut.of(entry) for entry in profile.entries],
            xp=progress.xp,
            level=progress.level,
            next_level_xp=progress.next_level_xp,
            achievements=list(progress.achievements),
        )


class StandingOut(Schema):
    player: PlayerOut
    points: int
    entries: int

    @classmethod
    def of(cls, standing: Standing) -> Self:
        return cls(
            player=PlayerOut.of(standing.player), points=standing.points, entries=standing.entries
        )
