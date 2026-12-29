"""Adaptive weights: how much the consensus listens to each expert."""

from collections.abc import Mapping, Sequence

import numpy as np

from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.experts.base import ExpertName


class HedgePool:
    """Fixed-share Hedge (Herbster and Warmuth, 1998).

    After every draw a weight is multiplied by ``exp(-learning_rate * loss)``. Then a small
    share of all weight is spread evenly, so an expert that failed for years can come back.
    """

    def __init__(
        self, experts: Sequence[ExpertName], learning_rate: float = 1.0, share: float = 0.01
    ) -> None:
        self._experts = tuple(experts)
        self._learning_rate = learning_rate
        self._share = share
        self._weights = np.full(len(experts), 1.0 / len(experts))

    @property
    def weights(self) -> dict[ExpertName, float]:
        return dict(zip(self._experts, self._weights.tolist(), strict=True))

    def combine(self, forecasts: Mapping[ExpertName, DigitDistribution]) -> DigitDistribution:
        parts = [forecasts[name] for name in self._experts]
        return DigitDistribution.mixture(parts, self._weights.tolist())

    def update(self, losses: Mapping[ExpertName, float]) -> None:
        """Move weight towards the experts with a lower loss, given in nats per draw."""
        loss = np.array([losses[name] for name in self._experts])
        scaled = self._weights * np.exp(-self._learning_rate * (loss - loss.min()))
        self._weights = (1.0 - self._share) * scaled / scaled.sum() + self._share / len(scaled)
