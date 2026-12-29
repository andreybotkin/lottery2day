"""Experts that turn popular ideas about lottery numbers into testable forecasts."""

from collections.abc import Sequence
from datetime import date
from itertools import product
from typing import override

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution, Matrix
from lottery2day.forecasting.domain.evidence import PLACE_OF_ROW, PLACES, TARGET_ROWS
from lottery2day.forecasting.domain.experts.base import Expert, ExpertName, TunedExpert
from lottery2day.forecasting.domain.targets import DIGITS, positions

_CHANCE = 1.0 / DIGITS
_MONTHS = 12
_FIRST_HALF_ENDS = 15
_PRIORS = (100.0, 400.0, 1600.0, 6400.0)
"""How many observations it takes to believe a deviation from chance: bold to cautious."""


class UniformExpert(Expert):
    """Every digit is equally likely. This is the baseline all others must beat."""

    name = ExpertName.UNIFORM

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        return DigitDistribution.uniform(positions(target))

    @override
    def observe(self, draw: Draw) -> None:
        """Nothing to learn."""


class FrequencyExpert(TunedExpert):
    """Digits keep the frequencies they have shown over the whole history.

    Versions differ in caution and in how much a number of a support prize counts.
    """

    name = ExpertName.FREQUENCY
    _SUPPORT_VALUES = (0.0, 0.1, 1.0)

    def __init__(self) -> None:
        self._priors, self._support_values = _grid(_PRIORS, self._SUPPORT_VALUES)
        super().__init__(len(self._priors))
        self._targets = np.zeros((TARGET_ROWS, DIGITS))
        self._support = np.zeros((PLACES, DIGITS))

    @override
    def _versions(self, on: date) -> Matrix:
        support = self._support_values * self._support[PLACE_OF_ROW]
        return _posterior(self._targets + support, self._priors)

    @override
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        self._targets += targets
        self._support += support


class HotExpert(TunedExpert):
    """Digits that came up recently come up again: fading counts.

    Versions differ in caution and in how quickly they forget.
    """

    name = ExpertName.HOT
    _HALF_LIVES = (4.0, 12.0, 36.0, 108.0)

    def __init__(self) -> None:
        self._priors, half_lives = _grid(_PRIORS, self._HALF_LIVES)
        super().__init__(len(self._priors))
        self._decay = 0.5 ** (1.0 / half_lives)
        self._counts = np.zeros((len(self._priors), TARGET_ROWS, DIGITS))

    @override
    def _versions(self, on: date) -> Matrix:
        return _posterior(self._counts, self._priors)

    @override
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        self._counts = self._counts * self._decay + targets


class OverdueExpert(TunedExpert):
    """Digits that have been absent for long are "due": the gambler's fallacy, made testable.

    Versions differ in how much more likely an absent digit is supposed to become.
    """

    name = ExpertName.OVERDUE

    def __init__(self) -> None:
        (self._strengths,) = _grid((0.01, 0.03, 0.1, 0.3))
        super().__init__(len(self._strengths))
        self._numbers_since = np.zeros((TARGET_ROWS, DIGITS))

    @override
    def _versions(self, on: date) -> Matrix:
        # On average, a digit returns after ten numbers.
        excess = np.tanh(self._numbers_since / DIGITS - 1.0)
        return _normalised(np.exp(self._strengths * excess))

    @override
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        waited = self._numbers_since + targets.sum(axis=1, keepdims=True)
        self._numbers_since = np.where(targets > 0, 0.0, waited)


class MarkovExpert(TunedExpert):
    """The next digit depends on the digit that was there in the previous draw.

    Some versions learn a table of transitions, such as "after 3 comes 7". The others learn only
    the step between two digits, such as "one higher", which needs far less data: either one habit
    for all positions, or one for each position.
    """

    name = ExpertName.MARKOV

    def __init__(self) -> None:
        (self._priors,) = _grid(_PRIORS)
        super().__init__(3 * len(self._priors))
        # Transitions are counted from the previous digit (second axis) to the next one (third).
        self._transitions = np.zeros((TARGET_ROWS, DIGITS, DIGITS))
        self._previous = np.full((TARGET_ROWS, DIGITS), _CHANCE)
        self._step = (np.arange(DIGITS) - np.arange(DIGITS)[:, None]) % DIGITS

    @override
    def _versions(self, on: date) -> Matrix:
        together = self._transitions.sum(axis=0, keepdims=True)
        habits = (together, self._by_step(together), self._by_step(self._transitions))
        # With several numbers per prize, the previous digit is a mix of digits.
        return np.concatenate(
            [np.einsum("ri,vrij->vrj", self._previous, self._table(counts)) for counts in habits]
        )

    @override
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        self._transitions += self._previous[:, :, None] * targets[:, None, :]
        totals = targets.sum(axis=1, keepdims=True)
        drawn = totals > 0
        self._previous = np.where(drawn, targets / np.maximum(totals, 1.0), self._previous)

    def _table(self, counts: Matrix) -> Matrix:
        """Transition probabilities of every version, for every row."""
        table = _posterior(counts, self._priors[..., None])
        return np.broadcast_to(table, (len(self._priors), TARGET_ROWS, DIGITS, DIGITS))

    def _by_step(self, transitions: Matrix) -> Matrix:
        """Replace the count of every transition by the count of all with the same step."""
        previous = np.arange(DIGITS)
        steps = [
            transitions[:, previous, (previous + step) % DIGITS].sum(axis=1)
            for step in range(DIGITS)
        ]
        return np.stack(steps, axis=1)[:, self._step]


class CalendarExpert(TunedExpert):
    """Each part of the calendar has its own favourite digits.

    Versions look at the month, the season, or the half of the month.
    """

    name = ExpertName.CALENDAR

    def __init__(self) -> None:
        (self._priors,) = _grid(_PRIORS)
        self._groupings = len(self._periods(date.min))
        super().__init__(self._groupings * len(self._priors))
        self._counts = np.zeros((self._groupings, _MONTHS, TARGET_ROWS, DIGITS))

    @override
    def _versions(self, on: date) -> Matrix:
        counts = self._counts[np.arange(self._groupings), self._periods(on)]
        return np.concatenate([_posterior(entry, self._priors) for entry in counts])

    @override
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        self._counts[np.arange(self._groupings), self._periods(on)] += targets

    @staticmethod
    def _periods(on: date) -> tuple[int, int, int]:
        return on.month - 1, (on.month - 1) // 3, int(on.day > _FIRST_HALF_ENDS)


def _grid(*options: Sequence[float]) -> list[Matrix]:
    """Every combination of the options, one array per option, ready to broadcast over cells."""
    return [np.array(column)[:, None, None] for column in zip(*product(*options), strict=True)]


def _posterior(counts: Matrix, priors: Matrix) -> Matrix:
    """Observed shares, pulled towards chance by a Dirichlet prior."""
    return _normalised(counts + priors * _CHANCE)


def _normalised(scores: Matrix) -> Matrix:
    result: Matrix = scores / scores.sum(axis=-1, keepdims=True)
    return result
