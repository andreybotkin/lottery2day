"""What every forecasting expert can do."""

from abc import ABC, abstractmethod
from datetime import date
from enum import StrEnum

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution, Matrix
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions


class ExpertName(StrEnum):
    UNIFORM = "uniform"
    FREQUENCY = "frequency"
    HOT = "hot"
    OVERDUE = "overdue"
    MARKOV = "markov"
    CALENDAR = "calendar"
    NEURAL = "neural"


class Expert(ABC):
    """Learns from draws one by one and forecasts the next one.

    ``predict`` must depend only on draws already passed to ``observe``. Evaluation relies
    on this: it is what makes every score an out-of-sample score.
    """

    name: ExpertName

    @abstractmethod
    def predict(self, target: Prize, on: date) -> DigitDistribution: ...

    @abstractmethod
    def observe(self, draw: Draw) -> None: ...


def digit_counts(numbers: tuple[str, ...], length: int) -> Matrix:
    """How often each digit occurs at each position, as a (positions, 10) matrix."""
    counts = np.zeros((length, DIGITS))
    for number in numbers:
        counts[np.arange(length), [int(character) for character in number]] += 1
    return counts


def zeros_per_target(*leading: int) -> dict[Prize, Matrix]:
    return {target: np.zeros((*leading, positions(target), DIGITS)) for target in TARGETS}
