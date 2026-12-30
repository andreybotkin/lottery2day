"""Response and request bodies of the public API."""

from collections.abc import Mapping, Sequence
from datetime import date, datetime
from enum import StrEnum
from math import fsum
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field

from lottery2day.draws.domain.model import Draw, Prize, Verification
from lottery2day.forecasting.domain.edge import EdgePoint, edge_over_chance
from lottery2day.forecasting.domain.evaluation import Skill
from lottery2day.forecasting.domain.experts.base import ExpertName
from lottery2day.forecasting.domain.forecast import (
    CONSENSUS,
    Forecast,
    HistoryEntry,
    Origin,
    Outcome,
    track_record,
)
from lottery2day.forecasting.domain.methods import Method
from lottery2day.forecasting.domain.neural.school import Verdict
from lottery2day.forecasting.domain.ports import TrainingRun
from lottery2day.forecasting.domain.randomness import Check, CheckResult
from lottery2day.forecasting.domain.targets import TARGETS
from lottery2day.journal.domain.model import Article, Finding, Locale
from lottery2day.usage.domain.model import AssistantRequest
from lottery2day.usage.domain.model import Outcome as RequestOutcome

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


class WinningNumbers(Schema):
    held_on: date
    prizes: dict[Prize, list[str]]

    @classmethod
    def of(cls, draw: Draw) -> Self:
        return cls(
            held_on=draw.held_on,
            prizes={prize: list(numbers) for prize, numbers in draw.sheet.numbers.items()},
        )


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
    edition: int | None
    """The edition that made it. Not part of the sealed content."""

    @classmethod
    def of(cls, forecast: Forecast, edition: int | None) -> Self:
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
            edition=edition,
        )


class Tally(Schema):
    """Hits of a model next to what blind guessing would be expected to score."""

    draws: int
    hits: int
    close: int
    expected_hits: float

    @classmethod
    def of(cls, entries: Sequence[HistoryEntry]) -> Self:
        return cls(
            draws=len(entries),
            hits=sum(entry.outcome is Outcome.HIT for entry in entries),
            close=sum(entry.outcome is Outcome.CLOSE for entry in entries),
            expected_hits=fsum(entry.chance for entry in entries),
        )


class Tallies(Schema):
    simulated: Tally
    live: Tally

    @classmethod
    def of(cls, entries: Sequence[HistoryEntry]) -> Self:
        def tally(origin: Origin) -> Tally:
            return Tally.of([entry for entry in entries if entry.origin is origin])

        return cls(simulated=tally(Origin.SIMULATED), live=tally(Origin.LIVE))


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


class ModelHistory(Tallies):
    model: str
    prize: Prize
    entries: list[HistoryEntryOut]


class ModelStanding(Tallies):
    model: str
    weight: float | None
    """Share in the current consensus, absent for the consensus itself."""


class WeightPoint(Schema):
    target_date: date
    weights: dict[str, float]


class ModelBoard(Schema):
    prize: Prize
    models: list[ModelStanding]
    weights: list[WeightPoint]


class EdgePointOut(Schema):
    held_on: date
    bits: float

    @classmethod
    def of(cls, point: EdgePoint) -> Self:
        return cls(held_on=point.held_on, bits=point.bits)


class Edge(Schema):
    """Evidence that the main forecast knows more than chance, in bits. Zero is blind luck."""

    proof_bits: float
    """Where evidence becomes proof. A fair lottery ever gets there at most once in twenty tries."""
    simulated: list[EdgePointOut]
    live: list[EdgePointOut]


class Status(StrEnum):
    IN_SERVICE = "in_service"
    """It made the current forecast of the site."""

    NEXT = "next"
    """It came out after that forecast was sealed, and will make the next one."""

    ARCHIVED = "archived"
    """Others forecast for the site now, but it still makes forecasts of its own."""


class EditionResults(Schema):
    results: dict[Prize, Tallies]
    """Hits of its main forecast."""
    evidence: dict[Origin, float]
    """Evidence that it knows more than chance, in bits, after all draws so far."""

    @classmethod
    def of(cls, record: Sequence[Forecast], draws: Mapping[date, Draw]) -> Self:
        evidence = {}
        for origin in Origin:
            forecasts = [forecast for forecast in record if forecast.origin is origin]
            if points := edge_over_chance(forecasts, draws):
                evidence[origin] = points[-1].bits
        return cls(
            results={
                target: Tallies.of(track_record(record, draws, CONSENSUS, target))
                for target in TARGETS
            },
            evidence=evidence,
        )


class EditionOut(EditionResults):
    """A model that has made the main forecast, or soon will, with a record of its own."""

    number: int
    method: Method
    refines: int | None
    """The edition before it, if only the network changed."""
    status: Status
    released_at: datetime
    published: list[date]
    """The draws for which the site published its forecast."""
    network_size: int
    """How many numbers its network has learned."""
    fingerprint: str
    """SHA-256 of the network."""


class ArticleSummary(Schema):
    slug: str
    published_on: date
    finding: Finding
    title: str
    summary: str

    @classmethod
    def of(cls, article: Article, locale: Locale) -> Self:
        text = article.texts[locale]
        return cls(
            slug=article.slug,
            published_on=article.published_on,
            finding=article.finding,
            title=text.title,
            summary=text.summary,
        )


class ArticleOut(ArticleSummary):
    body: str
    """Markdown."""

    @classmethod
    def of(cls, article: Article, locale: Locale) -> Self:
        summary = ArticleSummary.of(article, locale)
        return cls(**summary.model_dump(), body=article.texts[locale].body)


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


type Name = Annotated[str, Field(min_length=1, max_length=64)]
type Label = Annotated[str, Field(min_length=1, max_length=100)]


class AssistantRequestIn(Schema):
    method: Name
    tool: Name | None = None
    arguments: Annotated[dict[Name, Name | int], Field(max_length=10)] = {}
    outcome: RequestOutcome
    problem: Annotated[str, Field(max_length=300)] | None = None
    duration_ms: Annotated[int, Field(ge=0, le=3_600_000)]
    client: Label | None = None
    agent: Label | None = None

    def to_domain(self) -> AssistantRequest:
        return AssistantRequest(**self.model_dump())


class AssistantRequests(Schema):
    requests: Annotated[list[AssistantRequestIn], Field(max_length=100)]
