"""Prequential evaluation: forecast a draw, score the forecast, and only then learn from it."""

import math
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from datetime import date

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.aggregation import HedgePool
from lottery2day.forecasting.domain.distribution import CHANCE_BITS, DigitDistribution
from lottery2day.forecasting.domain.experts.base import Expert, ExpertName
from lottery2day.forecasting.domain.experts.statistical import (
    CalendarExpert,
    FrequencyExpert,
    HotExpert,
    MarkovExpert,
    OverdueExpert,
    UniformExpert,
)
from lottery2day.forecasting.domain.neural.expert import NeuralExpert
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.targets import TARGETS, positions

_BITS_TO_NATS = math.log(2)
_SHARE = 0.01
"""How much weight is spread evenly after every draw."""


@dataclass(frozen=True, slots=True)
class Round:
    """One draw as the consensus lived through it. Losses are in bits per digit."""

    held_on: date
    weights: dict[ExpertName, float]
    expert_bits: dict[ExpertName, float]
    consensus_bits: float


@dataclass(slots=True)
class TargetTrack:
    pool: HedgePool
    rounds: list[Round] = field(default_factory=list)


@dataclass(frozen=True, slots=True)
class Outlook:
    """What everyone thinks about one prize of the next draw."""

    consensus: DigitDistribution
    experts: dict[ExpertName, DigitDistribution]
    weights: dict[ExpertName, float]


def build_experts(net: DigitNet) -> tuple[Expert, ...]:
    return (
        UniformExpert(),
        FrequencyExpert(),
        HotExpert(),
        OverdueExpert(),
        MarkovExpert(),
        CalendarExpert(),
        NeuralExpert(net),
    )


class Ensemble:
    """The experts and, for every target, the pool that weighs them."""

    def __init__(self, experts: Sequence[Expert]) -> None:
        self._experts = tuple(experts)
        even = np.ones(len(experts))
        self.tracks = {target: TargetTrack(HedgePool(even, _SHARE)) for target in TARGETS}

    def outlook(self, target: Prize, on: date) -> Outlook:
        weights = self.tracks[target].pool.weights.tolist()
        forecasts = {expert.name: expert.predict(target, on) for expert in self._experts}
        return Outlook(
            consensus=DigitDistribution.mixture(list(forecasts.values()), weights),
            experts=forecasts,
            weights=dict(zip(forecasts, weights, strict=True)),
        )

    def live_through(self, draws: Iterable[Draw]) -> None:
        """Forecast, score and learn from each draw in order."""
        for draw in draws:
            for target in TARGETS:
                self._score(target, draw)
            for expert in self._experts:
                expert.observe(draw)

    def _score(self, target: Prize, draw: Draw) -> None:
        numbers = draw.sheet[target]
        if not numbers:
            return
        outlook = self.outlook(target, draw.held_on)
        bits = {name: dist.bits_per_digit(numbers) for name, dist in outlook.experts.items()}
        track = self.tracks[target]
        track.rounds.append(
            Round(draw.held_on, outlook.weights, bits, outlook.consensus.bits_per_digit(numbers))
        )
        digits = len(numbers) * positions(target)
        track.pool.update(np.array(list(bits.values())) * digits * _BITS_TO_NATS)


@dataclass(frozen=True, slots=True)
class Skill:
    """Advantage over chance in bits per digit, with the standard error of that estimate."""

    advantage: float
    standard_error: float

    @property
    def is_significant(self) -> bool:
        """Whether the advantage exceeds what luck explains, at roughly the 5% level."""
        return self.advantage > 2 * self.standard_error


def skill(losses: Sequence[float], reference: Sequence[float] | None = None) -> Skill:
    """How much lower the losses are than the reference, which defaults to chance."""
    baseline = np.full(len(losses), CHANCE_BITS) if reference is None else np.asarray(reference)
    gains = baseline - np.asarray(losses)
    if len(gains) < 2:  # noqa: PLR2004
        return Skill(float(gains.sum()), math.inf)
    return Skill(float(gains.mean()), float(gains.std(ddof=1) / math.sqrt(len(gains))))


def replay(expert: Expert, history: Sequence[Draw]) -> list[float]:
    """Bits per digit of one expert for every draw, always scored before learning from it."""
    losses = []
    for draw in history:
        total = digits = 0.0
        for target in TARGETS:
            if numbers := draw.sheet[target]:
                size = len(numbers) * positions(target)
                total += expert.predict(target, draw.held_on).bits_per_digit(numbers) * size
                digits += size
        losses.append(total / digits)
        expert.observe(draw)
    return losses
