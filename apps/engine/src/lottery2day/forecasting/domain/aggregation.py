"""Adaptive weights: how much to listen to each of several forecasters."""

import numpy as np

from lottery2day.forecasting.domain.distribution import Matrix


class HedgePool:
    """Fixed-share Hedge (Herbster and Warmuth, 1998).

    After every draw a weight is multiplied by ``exp(-loss)``. Then a small share of all weight
    is spread like the prior, so a forecaster that failed for years can come back.
    """

    def __init__(self, prior: Matrix, share: float) -> None:
        self._prior = prior / prior.sum()
        self._share = share
        self.weights: Matrix = self._prior.copy()

    def update(self, losses: Matrix) -> None:
        """Move weight towards the forecasters with a lower loss, given in nats per draw."""
        scaled = self.weights * np.exp(losses.min() - losses)
        self.weights = (1.0 - self._share) * scaled / scaled.sum() + self._share * self._prior
