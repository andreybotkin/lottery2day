"""Experts that turn popular ideas about lottery numbers into testable forecasts."""

from datetime import date
from typing import override

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.experts.base import (
    Expert,
    ExpertName,
    digit_counts,
    zeros_per_target,
)
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions

_MONTHS = 12


class UniformExpert(Expert):
    """Every digit is equally likely. This is the baseline all others must beat."""

    name = ExpertName.UNIFORM

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        return DigitDistribution.uniform(positions(target))

    @override
    def observe(self, draw: Draw) -> None:
        """Nothing to learn."""


class FrequencyExpert(Expert):
    """Digits keep the frequencies they have shown over the whole history.

    A Dirichlet prior worth ``prior_strength`` observations pulls the estimate to uniform.
    """

    name = ExpertName.FREQUENCY

    def __init__(self, prior_strength: float = 200.0) -> None:
        self._prior = prior_strength / DIGITS
        self._counts = zeros_per_target()

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        return DigitDistribution.from_scores(self._counts[target] + self._prior)

    @override
    def observe(self, draw: Draw) -> None:
        for target in TARGETS:
            self._counts[target] += digit_counts(draw.sheet[target], positions(target))


class HotExpert(Expert):
    """Digits that came up recently come up again: exponentially fading counts."""

    name = ExpertName.HOT

    def __init__(self, half_life_draws: float = 24.0, prior_strength: float = 100.0) -> None:
        self._decay = 0.5 ** (1.0 / half_life_draws)
        self._prior = prior_strength / DIGITS
        self._counts = zeros_per_target()

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        return DigitDistribution.from_scores(self._counts[target] + self._prior)

    @override
    def observe(self, draw: Draw) -> None:
        for target in TARGETS:
            self._counts[target] *= self._decay
            self._counts[target] += digit_counts(draw.sheet[target], positions(target))


class OverdueExpert(Expert):
    """Digits that have been absent for long are "due": the gambler's fallacy, made testable."""

    name = ExpertName.OVERDUE

    def __init__(self, strength: float = 0.15) -> None:
        self._strength = strength
        self._draws_since = zeros_per_target()

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        typical_gap = DIGITS
        excess = np.tanh((self._draws_since[target] - typical_gap) / typical_gap)
        return DigitDistribution.from_scores(1.0 + self._strength * excess)

    @override
    def observe(self, draw: Draw) -> None:
        for target in TARGETS:
            counts = digit_counts(draw.sheet[target], positions(target))
            if counts.any():
                self._draws_since[target] += 1
                self._draws_since[target][counts > 0] = 0


class MarkovExpert(Expert):
    """The digit at a position depends on the digit that was there in the previous draw."""

    name = ExpertName.MARKOV

    def __init__(self, prior_strength: float = 100.0) -> None:
        self._prior = prior_strength / DIGITS
        # transitions[target][position, previous digit, next digit]
        self._transitions = {
            target: np.zeros((positions(target), DIGITS, DIGITS)) for target in TARGETS
        }
        self._previous = {
            target: np.full((positions(target), DIGITS), 1.0 / DIGITS) for target in TARGETS
        }

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        expected = np.einsum("pi,pij->pj", self._previous[target], self._transitions[target])
        return DigitDistribution.from_scores(expected + self._prior)

    @override
    def observe(self, draw: Draw) -> None:
        for target in TARGETS:
            counts = digit_counts(draw.sheet[target], positions(target))
            if counts.any():
                pairs = np.einsum("pi,pj->pij", self._previous[target], counts)
                self._transitions[target] += pairs
                self._previous[target] = counts / counts.sum(axis=1, keepdims=True)


class CalendarExpert(Expert):
    """Each month has its own favourite digits."""

    name = ExpertName.CALENDAR

    def __init__(self, prior_strength: float = 100.0) -> None:
        self._prior = prior_strength / DIGITS
        self._counts = zeros_per_target(_MONTHS)

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        return DigitDistribution.from_scores(self._counts[target][on.month - 1] + self._prior)

    @override
    def observe(self, draw: Draw) -> None:
        month = draw.held_on.month - 1
        for target in TARGETS:
            self._counts[target][month] += digit_counts(draw.sheet[target], positions(target))
