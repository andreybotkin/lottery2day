"""What every forecasting expert can do."""

from abc import ABC, abstractmethod
from datetime import date
from enum import StrEnum
from typing import override

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.aggregation import HedgePool
from lottery2day.forecasting.domain.distribution import DigitDistribution, Matrix
from lottery2day.forecasting.domain.evidence import ROWS, support_counts, target_counts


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


class TunedExpert(Expert):
    """One idea, held with several strengths at once.

    A popular idea never says how strongly to believe in it. So every expert keeps a range of
    versions, from very cautious to bold, and listens more to those that forecast better. If the
    idea is worthless, the cautious versions win and the forecast stays close to chance.
    """

    _SHARE = 0.002

    def __init__(self, versions: int) -> None:
        self._pool = HedgePool(np.ones(versions), self._SHARE)
        self._cached: tuple[date, Matrix] | None = None

    @abstractmethod
    def _versions(self, on: date) -> Matrix:
        """The forecast of every version, shaped (versions, rows, 10)."""

    @abstractmethod
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        """Take in the digit counts of a draw."""

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        blended = np.tensordot(self._pool.weights, self._forecasts(on), axes=1)
        return DigitDistribution.from_scores(blended[ROWS[target]])

    @override
    def observe(self, draw: Draw) -> None:
        targets = target_counts(draw)
        losses = -(targets * np.log(self._forecasts(draw.held_on))).sum(axis=(1, 2))
        self._pool.update(losses)
        self._learn(targets, support_counts(draw), draw.held_on)
        self._cached = None

    def _forecasts(self, on: date) -> Matrix:
        if self._cached is None or self._cached[0] != on:
            self._cached = (on, self._versions(on))
        return self._cached[1]
