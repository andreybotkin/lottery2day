"""Probability distributions over the digits of a number."""

import heapq
import math
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from operator import itemgetter
from typing import Self

import numpy as np
from numpy.typing import NDArray

from lottery2day.forecasting.domain.targets import DIGITS

type Matrix = NDArray[np.float64]

CHANCE_BITS = math.log2(DIGITS)
"""Log loss per digit of a forecaster that knows nothing."""

_TIE_BREAK = 1e-9


@dataclass(frozen=True, slots=True, eq=False)
class DigitDistribution:
    """One independent distribution over 0-9 for every position of a number.

    ``probabilities[position, digit]`` is strictly positive and each row sums to one.
    """

    probabilities: Matrix

    def __post_init__(self) -> None:
        matrix = self.probabilities
        if matrix.ndim != 2 or matrix.shape[1] != DIGITS:  # noqa: PLR2004
            raise ValueError("Expected a (positions, 10) matrix")
        if not (np.all(matrix > 0) and np.allclose(matrix.sum(axis=1), 1.0)):
            raise ValueError("Every row must be a strictly positive distribution")

    @classmethod
    def uniform(cls, positions: int) -> Self:
        return cls(np.full((positions, DIGITS), 1.0 / DIGITS))

    @classmethod
    def from_scores(cls, scores: Matrix) -> Self:
        """Normalise strictly positive scores into a distribution."""
        return cls(scores / scores.sum(axis=1, keepdims=True))

    @classmethod
    def mixture(cls, parts: Sequence[Self], weights: Sequence[float]) -> Self:
        """The linear pool of several distributions."""
        stacked = np.stack([part.probabilities for part in parts])
        return cls.from_scores(np.tensordot(np.asarray(weights), stacked, axes=1))

    @property
    def positions(self) -> int:
        return int(self.probabilities.shape[0])

    def probability(self, number: str) -> float:
        return float(np.prod(self._digit_probabilities(number)))

    def bits_per_digit(self, numbers: Iterable[str]) -> float:
        """Average log loss of the observed numbers. Lower is better, chance is 3.32."""
        losses = [-np.log2(self._digit_probabilities(number)).mean() for number in numbers]
        return float(np.mean(losses))

    def top(self, count: int, *, seed: int) -> list[tuple[str, float]]:
        """The most probable numbers. Ties are broken by a seeded shuffle, not by digit order."""
        rng = np.random.default_rng(seed)
        jittered = self.probabilities * (1 + _TIE_BREAK * rng.random(self.probabilities.shape))
        # Positions are independent, so the best numbers extend the best prefixes.
        best = [("", 1.0)]
        for row in jittered.tolist():
            extended = (
                (prefix + str(digit), score * probability)
                for prefix, score in best
                for digit, probability in enumerate(row)
            )
            best = heapq.nlargest(count, extended, key=itemgetter(1))
        return [(number, self.probability(number)) for number, _ in best]

    def tilted(self, affinity: Mapping[int, float]) -> Self:
        """Favour some digits: each unit of affinity multiplies their odds by *e*."""
        factors = np.exp([affinity.get(digit, 0.0) for digit in range(DIGITS)])
        return type(self).from_scores(self.probabilities * factors)

    def sample(self, rng: np.random.Generator) -> str:
        return "".join(str(rng.choice(DIGITS, p=row)) for row in self.probabilities)

    def _digit_probabilities(self, number: str) -> Matrix:
        if len(number) != self.positions:
            raise ValueError(f"Expected {self.positions} digits, got {number!r}")
        digits = [int(character) for character in number]
        picked: Matrix = self.probabilities[np.arange(self.positions), digits]
        return picked
