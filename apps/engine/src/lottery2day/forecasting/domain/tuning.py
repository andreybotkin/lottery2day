"""Evolutionary search for a better neural expert."""

from collections.abc import Sequence
from dataclasses import dataclass, replace
from enum import StrEnum

import numpy as np

from lottery2day.draws.domain.model import Draw
from lottery2day.forecasting.domain.evaluation import skill
from lottery2day.forecasting.domain.neural.expert import NeuralConfig, NeuralExpert
from lottery2day.forecasting.domain.targets import TARGETS, positions

EVALUATION_DRAWS = 240
"""Challengers are compared on the last ten years. Earlier draws only warm them up."""

_HIDDEN = (24, 32, 48, 64, 96)
_STEPS = (2, 4, 6, 8)


class Verdict(StrEnum):
    FOUNDING = "founding"
    PROMOTED = "promoted"
    REJECTED = "rejected"


@dataclass(frozen=True, slots=True)
class Trial:
    """One network replayed over the whole history."""

    config: NeuralConfig
    losses: tuple[float, ...]

    @property
    def recent(self) -> tuple[float, ...]:
        return self.losses[-EVALUATION_DRAWS:]


def replay_neural(config: NeuralConfig, history: Sequence[Draw]) -> Trial:
    """Bits per digit of the network for every draw, always scored before learning from it."""
    expert = NeuralExpert(config)
    losses = []
    for draw in history:
        total = digits = 0.0
        for target in TARGETS:
            if numbers := draw.sheet[target]:
                size = len(numbers) * positions(target)
                forecast = expert.predict(target, draw.held_on)
                total += forecast.bits_per_digit(numbers) * size
                digits += size
        losses.append(total / digits)
        expert.observe(draw)
    return Trial(config, tuple(losses))


def mutate(config: NeuralConfig, rng: np.random.Generator) -> NeuralConfig:
    """A new configuration close to the given one, with a fresh random initialisation."""
    return replace(
        config,
        hidden=int(rng.choice(_HIDDEN)) if rng.random() < 0.3 else config.hidden,  # noqa: PLR2004
        steps_per_draw=int(rng.choice(_STEPS)) if rng.random() < 0.3 else config.steps_per_draw,  # noqa: PLR2004
        learning_rate=_perturb(config.learning_rate, rng, low=3e-6, high=1e-3),
        weight_decay=_perturb(config.weight_decay, rng, low=1e-3, high=0.5),
        label_smoothing=float(np.clip(config.label_smoothing + rng.normal(0, 0.1), 0.0, 0.9)),
        seed=int(rng.integers(1, 2**31)),
    )


def judge(challenger: Trial, champion: Trial) -> Verdict:
    """Promote only an improvement that luck on the same draws does not explain."""
    improvement = skill(challenger.recent, reference=champion.recent)
    return Verdict.PROMOTED if improvement.is_significant else Verdict.REJECTED


def _perturb(value: float, rng: np.random.Generator, *, low: float, high: float) -> float:
    return float(np.clip(value * np.exp(rng.normal(0.0, 0.5)), low, high))
