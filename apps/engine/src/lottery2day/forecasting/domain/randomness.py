"""Is the lottery fair? Classical tests on every digit position."""

from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum

import numpy as np
from scipy.stats import chi2

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.distribution import Matrix
from lottery2day.forecasting.domain.experts.base import digit_counts
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions

SIGNIFICANCE = 0.05


class Check(StrEnum):
    UNIFORMITY = "uniformity"
    INDEPENDENCE = "independence"


@dataclass(frozen=True, slots=True)
class CheckResult:
    check: Check
    target: Prize
    position: int
    statistic: float
    p_value: float
    suspicious: bool
    """Whether the deviation stays significant after correcting for the number of tests."""


def digit_frequencies(history: Sequence[Draw], target: Prize) -> Matrix:
    """Counts of each digit per position over the given draws."""
    counts = [digit_counts(draw.sheet[target], positions(target)) for draw in history]
    return np.sum(counts, axis=0) if counts else np.zeros((positions(target), DIGITS))


def audit(history: Sequence[Draw]) -> list[CheckResult]:
    """Test uniformity and draw-to-draw independence with Holm's correction."""
    raw = [
        (check, target, position, *test)
        for target in TARGETS
        for check, tests in (
            (Check.UNIFORMITY, _uniformity(history, target)),
            (Check.INDEPENDENCE, _independence(history, target)),
        )
        for position, test in enumerate(tests)
    ]
    rejected = _holm([p_value for *_, p_value in raw])
    return [CheckResult(*row, suspicious) for row, suspicious in zip(raw, rejected, strict=True)]


def _uniformity(history: Sequence[Draw], target: Prize) -> list[tuple[float, float]]:
    counts = digit_frequencies(history, target)
    expected = counts.sum(axis=1, keepdims=True) / DIGITS
    statistics = ((counts - expected) ** 2 / expected).sum(axis=1)
    return [(float(s), float(chi2.sf(s, DIGITS - 1))) for s in statistics]


def _independence(history: Sequence[Draw], target: Prize) -> list[tuple[float, float]]:
    """Whether a digit depends on the digit at the same position of the previous draw.

    One number per draw is used, so that all observed pairs are independent of each other.
    """
    numbers = [draw.sheet[target][0] for draw in history if draw.sheet[target]]
    results = []
    for position in range(positions(target)):
        table = np.zeros((DIGITS, DIGITS))
        digits = [int(number[position]) for number in numbers]
        np.add.at(table, (digits[:-1], digits[1:]), 1)
        expected = table.sum(axis=1, keepdims=True) * table.sum(axis=0, keepdims=True) / table.sum()
        # Digits that never occurred leave empty rows, which carry no evidence.
        observed = expected > 0
        deviation = (table - expected)[observed] ** 2 / expected[observed]
        statistic = float(deviation.sum())
        results.append((statistic, float(chi2.sf(statistic, (DIGITS - 1) ** 2))))
    return results


def _holm(p_values: Sequence[float]) -> list[bool]:
    order = sorted(range(len(p_values)), key=p_values.__getitem__)
    rejected = [False] * len(p_values)
    for rank, index in enumerate(order):
        if p_values[index] > SIGNIFICANCE / (len(p_values) - rank):
            break
        rejected[index] = True
    return rejected
