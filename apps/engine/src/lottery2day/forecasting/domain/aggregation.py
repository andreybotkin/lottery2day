"""How much to listen to each of several forecasters, learned draw by draw."""

from collections.abc import Sequence
from typing import Protocol

import numpy as np

from lottery2day.forecasting.domain.distribution import Matrix


class HedgePool:
    """Fixed-share Hedge (Herbster and Warmuth, 1998), for versions that rule each other out.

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


class Pool(Protocol):
    """Turns many forecasts into one. Rows are grouped by the prize they belong to."""

    @property
    def trust(self) -> Matrix:
        """Trust in every forecaster, separately for each row: (forecasters, rows)."""
        ...

    def combine(self, forecasts: Matrix) -> Matrix:
        """One forecast (rows, 10) out of many, shaped (forecasters, rows, 10)."""
        ...

    def update(self, forecasts: Matrix, counts: Matrix) -> None:
        """Compare the forecasts with the digits that were drawn, given as counts (rows, 10)."""
        ...


class VotePool:
    """Averages the forecasts, with weights that Hedge learns for every group of rows on its own.

    An average is never bolder than its boldest voter, so forecasters who know different things
    dilute each other. ``TrustPool`` replaced it for that reason, see ADR 0017.
    """

    _SHARE = 0.01
    """How much weight is spread evenly after every draw."""

    def __init__(self, forecasters: int, groups: Sequence[slice]) -> None:
        self._votes = [(group, HedgePool(np.ones(forecasters), self._SHARE)) for group in groups]

    @property
    def trust(self) -> Matrix:
        rows = [
            np.repeat(pool.weights[:, None], group.stop - group.start, axis=1)
            for group, pool in self._votes
        ]
        return np.concatenate(rows, axis=1)

    def combine(self, forecasts: Matrix) -> Matrix:
        average = np.einsum("fr,frd->rd", self.trust, forecasts)
        result: Matrix = average / average.sum(axis=-1, keepdims=True)
        return result

    def update(self, forecasts: Matrix, counts: Matrix) -> None:
        for group, pool in self._votes:
            if counts[group].any():
                pool.update(-np.einsum("frd,rd->f", np.log(forecasts[:, group]), counts[group]))


class TrustPool:
    """Adds up what the forecasters know, for forecasters that may all be right at once.

    Everyone states log-odds for each digit. The pool multiplies them by its trust in the
    forecaster and adds them up:

        log-odds of a digit = sum of trust * log-odds of the forecaster

    Trust is learned by Bayesian logistic regression, one Newton step per draw. It starts at zero,
    which is a forecast of pure chance, and has two parts: one that all groups of rows share, and
    one of each group's own. So a forecaster that proves itself anywhere is heard everywhere, and
    still more where it proved itself. Trust never drops below zero: whoever is wrong is ignored,
    not contradicted.
    """

    _CAUTION, _OWN_CAUTION = 10.0, 30.0
    """How much information it takes to move the shared trust, and that of a single group."""

    def __init__(self, forecasters: int, groups: Sequence[slice]) -> None:
        rows = max(group.stop for group in groups)
        self._members = np.zeros((1 + len(groups), rows))
        self._members[0] = 1.0
        for index, group in enumerate(groups, start=1):
            self._members[index, group] = 1.0
        self._parts = np.zeros((1 + len(groups), forecasters))
        caution = np.full_like(self._parts, self._OWN_CAUTION)
        caution[0] = self._CAUTION
        self._information: Matrix = np.diag(caution.ravel())

    @property
    def trust(self) -> Matrix:
        result: Matrix = np.maximum(self._parts.T @ self._members, 0.0)
        return result

    def combine(self, forecasts: Matrix) -> Matrix:
        scores = np.einsum("fr,frd->rd", self.trust, _log_odds(forecasts))
        exponentials = np.exp(scores - scores.max(axis=-1, keepdims=True))
        result: Matrix = exponentials / exponentials.sum(axis=-1, keepdims=True)
        return result

    def update(self, forecasts: Matrix, counts: Matrix) -> None:
        log_odds, combined = _log_odds(forecasts), self.combine(forecasts)
        numbers = counts.sum(axis=-1)
        surprise = counts - numbers[:, None] * combined
        slope = np.einsum("frd,rd,gr->gf", log_odds, surprise, self._members)
        centred = log_odds - (log_odds * combined).sum(axis=-1, keepdims=True)
        variance = numbers[:, None] * combined
        shared = np.einsum("frd,hrd,rd->fhr", centred, centred, variance)
        information = np.einsum("fhr,ar,br->afbh", shared, self._members, self._members)
        self._information += information.reshape(self._information.shape)
        step = np.linalg.solve(self._information, slope.ravel())
        self._parts += step.reshape(self._parts.shape)


def _log_odds(forecasts: Matrix) -> Matrix:
    """Logarithms relative to their mean, so that a forecast of pure chance is all zeros."""
    logarithms = np.log(forecasts)
    result: Matrix = logarithms - logarithms.mean(axis=-1, keepdims=True)
    return result
