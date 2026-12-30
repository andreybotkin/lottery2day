"""Prequential evaluation: forecast a draw, score the forecast, and only then learn from it."""

import math
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from datetime import date

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.aggregation import Pool, TrustPool
from lottery2day.forecasting.domain.distribution import CHANCE_BITS, DigitDistribution, Matrix
from lottery2day.forecasting.domain.evidence import ROWS, target_counts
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
from lottery2day.forecasting.domain.neural.features import Memory
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.targets import TARGETS, positions


@dataclass(frozen=True, slots=True)
class Round:
    """One draw as the consensus lived through it. Losses are in bits per digit."""

    held_on: date
    weights: dict[ExpertName, float]
    expert_bits: dict[ExpertName, float]
    consensus_bits: float


@dataclass(frozen=True, slots=True)
class Outlook:
    """What everyone thinks about one prize of the next draw."""

    consensus: DigitDistribution
    experts: dict[ExpertName, DigitDistribution]
    weights: dict[ExpertName, float]
    """The say of every expert. They sum to one; blind luck holds what nobody else has earned."""


def build_experts(net: DigitNet, memory: Memory | None = None) -> tuple[Expert, ...]:
    return (
        UniformExpert(),
        FrequencyExpert(),
        HotExpert(),
        OverdueExpert(),
        MarkovExpert(),
        CalendarExpert(),
        NeuralExpert(net, memory),
    )


class Ensemble:
    """The experts and the pool that decides how far to trust them."""

    def __init__(
        self,
        experts: Sequence[Expert],
        pool: Callable[[int, Sequence[slice]], Pool] = TrustPool,
    ) -> None:
        self._experts = tuple(experts)
        self._names = [expert.name for expert in experts]
        self._pool = pool(len(experts), [ROWS[target] for target in TARGETS])
        self.rounds: dict[Prize, list[Round]] = {target: [] for target in TARGETS}

    def outlooks(self, on: date) -> dict[Prize, Outlook]:
        """What everyone thinks about every prize of the draw on a day."""
        return self._outlooks(self._forecasts(on))

    def live_through(self, draws: Iterable[Draw]) -> None:
        """Forecast, score and learn from each draw in order."""
        for draw in draws:
            forecasts = self._forecasts(draw.held_on)
            for target, outlook in self._outlooks(forecasts).items():
                self._score(target, outlook, draw)
            self._pool.update(forecasts, target_counts(draw))
            for expert in self._experts:
                expert.observe(draw)

    def _forecasts(self, on: date) -> Matrix:
        """The forecasts of all experts for all prizes, shaped (experts, rows, 10)."""
        return np.stack(
            [
                np.concatenate([expert.predict(target, on).probabilities for target in TARGETS])
                for expert in self._experts
            ]
        )

    def _outlooks(self, forecasts: Matrix) -> dict[Prize, Outlook]:
        combined, trust = self._pool.combine(forecasts), self._pool.trust
        return {
            target: Outlook(
                consensus=DigitDistribution(combined[rows]),
                experts={
                    name: DigitDistribution(forecast[rows])
                    for name, forecast in zip(self._names, forecasts, strict=True)
                },
                weights=self._shares(trust[:, rows.start]),
            )
            for target, rows in ROWS.items()
        }

    def _shares(self, trust: Matrix) -> dict[ExpertName, float]:
        """Trust as shares of the final say.

        What the others have not earned leaves the forecast at chance, so that remainder is what
        blind luck has to say.
        """
        total = max(1.0, float(trust.sum()))
        shares = dict(zip(self._names, (trust / total).tolist(), strict=True))
        if ExpertName.UNIFORM in shares:
            earned = sum(share for name, share in shares.items() if name != ExpertName.UNIFORM)
            shares[ExpertName.UNIFORM] = max(0.0, 1.0 - earned)
        return shares

    def _score(self, target: Prize, outlook: Outlook, draw: Draw) -> None:
        if numbers := draw.sheet[target]:
            bits = {name: dist.bits_per_digit(numbers) for name, dist in outlook.experts.items()}
            consensus_bits = outlook.consensus.bits_per_digit(numbers)
            self.rounds[target].append(Round(draw.held_on, outlook.weights, bits, consensus_bits))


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
