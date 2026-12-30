"""The neural expert: a trained DigitNet reading the real history."""

from datetime import date
from typing import override

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution, Matrix
from lottery2day.forecasting.domain.evidence import ROWS, support_counts, target_counts
from lottery2day.forecasting.domain.experts.base import Expert, ExpertName
from lottery2day.forecasting.domain.neural.features import Memory
from lottery2day.forecasting.domain.neural.network import DigitNet


class NeuralExpert(Expert):
    """Its weights come from artificial lotteries and stay fixed while it reads.

    What it learns from real draws is kept in its memory, so it never saw a draw before
    forecasting it, not even during training.
    """

    name = ExpertName.NEURAL

    def __init__(self, net: DigitNet, memory: Memory | None = None) -> None:
        self._net = net
        self._memory = memory or Memory()
        self._cached: tuple[date, Matrix] | None = None

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        if self._cached is None or self._cached[0] != on:
            features = self._memory.features(np.array([on.month - 1]))
            self._cached = (on, self._net.predict(features).astype(np.float64))
        return DigitDistribution.from_scores(self._cached[1][ROWS[target]])

    @override
    def observe(self, draw: Draw) -> None:
        month = np.array([draw.held_on.month - 1])
        self._memory.add(target_counts(draw), support_counts(draw), month)
        self._cached = None
