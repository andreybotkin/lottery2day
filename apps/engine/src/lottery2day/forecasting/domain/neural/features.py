"""What DigitNet sees: for every digit at every position, the evidence that it is favoured.

All arrays may carry one leading batch dimension, so the same code follows the real lottery and
many artificial ones at once.
"""

from typing import override

import numpy as np

from lottery2day.forecasting.domain.evidence import PLACE_OF_ROW, PLACES, TARGET_ROWS
from lottery2day.forecasting.domain.neural.network import Array
from lottery2day.forecasting.domain.targets import DIGITS

MONTHS = 12
_CHANCE = 1.0 / DIGITS
_HALF_LIVES = np.array([6.0, 24.0, 96.0, np.inf], dtype=np.float32)
_DECAY = 0.5 ** (1.0 / _HALF_LIVES)
_LAGS = 3
_LIMIT = 5.0

_CAUTION = np.array([30.0, 300.0], dtype=np.float32)
"""How much evidence it takes to believe in a step between two draws: bold and cautious."""

_ORIGIN = (np.arange(DIGITS)[:, None] - np.arange(DIGITS)) % DIGITS
"""From which digit each step (second axis) leads to each digit (first axis)."""

FEATURES = 2 * 6 * len(_HALF_LIVES) + 2 * len(_HALF_LIVES) + 6 + _LAGS + len(_CAUTION) + 8


class _Counts:
    """Fading digit counts at several half-lives, and the noise to expect in them."""

    def __init__(self, shape: tuple[int, ...]) -> None:
        self._excess = np.zeros((len(_HALF_LIVES), *shape, DIGITS), dtype=np.float32)
        self._seen = np.zeros((len(_HALF_LIVES), *shape, 1), dtype=np.float32)
        self._noise = np.zeros_like(self._seen)

    def add(self, counts: Array) -> None:
        total = counts.sum(axis=-1, keepdims=True)
        decay = _DECAY.reshape(-1, *([1] * counts.ndim))
        self._excess = self._excess * decay + (counts - total * _CHANCE)
        self._seen = self._seen * decay + total
        self._noise = self._noise * decay**2 + total

    def basics(self) -> list[Array]:
        """Surprise, bias, evidence and spread of each position."""
        surprise = _surprise(self._excess, self._noise)
        return [
            *(surprise / 2.0),
            *_bias(self._excess, self._seen),
            *(np.log1p(self._seen) / 5.0),
            *_spread(surprise, axis=(-1,)),
        ]

    def credible(self) -> list[Array]:
        """The part of the bias to believe, judged by each position and by all of them together."""
        tilt = _tilt(self._excess, self._seen)
        spread = _spread(_surprise(self._excess, self._noise), axis=(-1,))
        return [*(tilt * _credible(spread)), *(tilt * _credible(np.stack(self.overall())))]

    def overall(self) -> list[Array]:
        """The spread of all positions together: how biased the lottery is as a whole."""
        spread = _spread(_surprise(self._excess, self._noise), axis=(-1,))
        return list(spread.mean(axis=-2, keepdims=True))

    def lasting(self) -> Array:
        """The share by which each digit has exceeded chance over the whole history."""
        result: Array = self._excess[-1] / np.maximum(self._seen[-1], 1.0)
        return result

    def forget(self, worlds: Array) -> None:
        for array in (self._excess, self._seen, self._noise):
            array[:, worlds] = 0.0


class _MonthlyCounts:
    """Digit counts for each month of the year."""

    def __init__(self, batch: tuple[int, ...], rows: int) -> None:
        self._batched = bool(batch)
        self._everyone = np.arange(batch[0]) if batch else np.arange(1)
        shape = (len(self._everyone), MONTHS, rows)
        self._excess = np.zeros((*shape, DIGITS), dtype=np.float32)
        self._seen = np.zeros((*shape, 1), dtype=np.float32)

    def add(self, counts: Array, month: Array) -> None:
        total = counts.sum(axis=-1, keepdims=True)
        self._excess[self._everyone, month] += counts - total * _CHANCE
        self._seen[self._everyone, month] += total

    def basics(self, month: Array) -> list[Array]:
        """Surprise, bias and spread of one month on its own."""
        excess, seen = self._excess[self._everyone, month], self._seen[self._everyone, month]
        surprise = _surprise(excess, seen)
        return self._unbatched(
            [surprise / 2.0, _bias(excess, seen), _spread(surprise, axis=(-2, -1))]
        )

    def credible(self, month: Array, lasting: Array) -> list[Array]:
        """The habits of one month, apart from those that last all year.

        One month is a short sample, so all twelve decide together whether months matter at all.
        """
        excess = self._excess - self._seen * lasting.reshape(-1, 1, *lasting.shape[-2:])
        surprise = _surprise(excess, self._seen)
        observed = (self._seen > 0).mean(axis=(1, 2, 3), keepdims=True, dtype=np.float32)
        spread = (surprise**2).mean(axis=(1, 2, 3), keepdims=True) / np.maximum(observed, 0.01)
        spread = np.where(observed > 0, spread - 1.0, 0.0)[:, 0]
        now = (self._everyone, month)
        tilt = _tilt(excess[now], self._seen[now])
        return self._unbatched([surprise[now] / 2.0, spread, tilt * _credible(spread)])

    def forget(self, worlds: Array) -> None:
        self._excess[worlds] = 0.0
        self._seen[worlds] = 0.0

    def _unbatched(self, columns: list[Array]) -> list[Array]:
        return columns if self._batched else [column.squeeze(0) for column in columns]


class _Habit:
    """Whether digits marked by a signal come up more often than they should."""

    def __init__(self, batch: tuple[int, ...]) -> None:
        self._gain = np.zeros((*batch, 1, 1), dtype=np.float32)
        self._noise = np.zeros_like(self._gain)

    def add(self, signal: Array, counts: Array) -> None:
        total = counts.sum(axis=-1, keepdims=True)
        centred = signal - signal.mean(axis=-1, keepdims=True)
        self._gain += (centred * counts).sum(axis=(-2, -1), keepdims=True)
        self._noise += (_CHANCE * total * centred**2).sum(axis=(-2, -1), keepdims=True)

    def strength(self) -> Array:
        """Evidence for the habit, in units of two standard deviations."""
        result: Array = 0.5 * self._gain / np.sqrt(self._noise + 1.0)
        return result

    def forget(self, worlds: Array) -> None:
        self._gain[worlds] = 0.0
        self._noise[worlds] = 0.0


class _Steps:
    """Whether digits tend to move on by a fixed step from one draw to the next."""

    def __init__(self, batch: tuple[int, ...]) -> None:
        self._gain = np.zeros((*batch, DIGITS), dtype=np.float32)
        self._noise = np.zeros_like(self._gain)

    def add(self, previous: Array, counts: Array) -> None:
        origins = previous[..., _ORIGIN]
        total = counts.sum(axis=-1)
        self._gain += np.einsum("...rds,...rd->...s", origins, counts)
        self._noise += _CHANCE * np.einsum("...rds,...r->...s", origins**2, total)

    def describe(self, previous: Array) -> list[Array]:
        """The log-odds that the steps so far suggest, and how remarkable the best step is."""
        origins = previous[..., _ORIGIN]
        habits = self._gain[..., None] / (self._noise[..., None] + _CAUTION)
        hints = np.einsum("...rds,...sc->c...rd", origins, habits)
        remarkable = (0.5 * np.abs(self._gain) / np.sqrt(self._noise + 1.0)).max(axis=-1)
        return [*(2.0 * hints), remarkable[..., None, None]]

    def forget(self, worlds: Array) -> None:
        self._gain[worlds] = 0.0
        self._noise[worlds] = 0.0


class Memory:
    """Everything the network remembers about past draws, updated in constant time per draw."""

    def __init__(self, batch: tuple[int, ...] = ()) -> None:
        cells = (*batch, TARGET_ROWS, DIGITS)
        self._cells = cells
        self._own = _Counts(cells[:-1])
        self._support = _Counts((*batch, PLACES))
        self._own_months = _MonthlyCounts(batch, TARGET_ROWS)
        self._repeats, self._overdue = _Habit(batch), _Habit(batch)
        self._steps = _Steps(batch)
        self._lags = np.zeros((_LAGS, *cells), dtype=np.float32)
        self._numbers_since = np.zeros(cells, dtype=np.float32)

    def features(self, month: Array) -> Array:
        """Inputs for the next draw, shaped (..., rows, 10, FEATURES). Months count from 0."""
        columns = [np.broadcast_to(column, self._cells) for column in self._columns(month)]
        result: Array = np.clip(np.stack(columns, axis=-1), -_LIMIT, _LIMIT)
        return result

    def add(self, own: Array, support: Array, month: Array) -> None:
        """Learn a draw from its digit counts per row and per place."""
        self._steps.add(self._lags[-1], own)
        self._repeats.add(self._lags[-1], own)
        self._overdue.add(self._waiting(), own)
        self._own.add(own)
        self._support.add(support)
        self._own_months.add(own, month)
        total = own.sum(axis=-1, keepdims=True)
        lag = np.where(total > 0, own / np.maximum(total, 1.0) - _CHANCE, 0.0)
        self._lags = np.concatenate([self._lags[1:], lag[None]]).astype(np.float32)
        since = np.where(own > 0, 0.0, self._numbers_since + total)
        self._numbers_since = since.astype(np.float32)

    def forget(self, worlds: Array) -> None:
        """Start over in the selected entries of a batch."""
        for part in (
            self._own,
            self._support,
            self._own_months,
            self._steps,
            self._repeats,
            self._overdue,
        ):
            part.forget(worlds)
        self._lags[:, worlds] = 0.0
        self._numbers_since[worlds] = 0.0

    def _columns(self, month: Array) -> list[Array]:
        """Every feature, in the order in which the network learned to read them."""
        return [
            *self._own.basics(),
            *self._own.credible(),
            *self._own_months.basics(month),
            *self._own_months.credible(month, self._own.lasting()),
            *(_per_row(column) for column in self._support.basics()),
            *(_per_row(column) for column in self._support.credible()),
            *self._own.overall(),
            *self._support.overall(),
            *self._lags,
            *self._steps.describe(self._lags[-1]),
            *self._habits(),
        ]

    def _habits(self) -> list[Array]:
        """Whether the last digits tend to repeat, and whether long absent ones come back."""
        repeats, overdue = self._repeats.strength(), self._overdue.strength()
        waiting = self._waiting()
        return [
            repeats,
            np.abs(repeats),
            repeats * self._lags[-1],
            overdue,
            np.abs(overdue),
            overdue * waiting,
            waiting,
        ]

    def _waiting(self) -> Array:
        """Below zero for a digit that has just come up, up to one for a long absent one."""
        result: Array = np.tanh(self._numbers_since * _CHANCE - 1.0)
        return result


class EarlyMemory(Memory):
    """The features that the network of the first method learned to read, for the real lottery only.

    It judged every month by itself, and did not yet know the credible part of a bias, nor steps.
    """

    def __init__(self) -> None:
        super().__init__()
        self._support_months = _MonthlyCounts((), PLACES)

    @override
    def add(self, own: Array, support: Array, month: Array) -> None:
        super().add(own, support, month)
        self._support_months.add(support, month)

    @override
    def _columns(self, month: Array) -> list[Array]:
        by_place = [*self._support.basics(), *self._support_months.basics(month)]
        return [
            *self._own.basics(),
            *self._own_months.basics(month),
            *(_per_row(column) for column in by_place),
            *self._own.overall(),
            *self._support.overall(),
            *self._lags,
            *self._habits(),
        ]


def _surprise(excess: Array, noise: Array) -> Array:
    """How many standard deviations each digit is above chance."""
    result: Array = excess / np.sqrt(_CHANCE * (1.0 - _CHANCE) * noise + 1.0)
    return result


def _bias(excess: Array, seen: Array) -> Array:
    """How much more often than expected each digit came up, cautious while data is scarce."""
    result: Array = 5.0 * excess / (seen + 50.0)
    return result


def _spread(surprise: Array, axis: tuple[int, ...]) -> Array:
    """Near zero if the digits vary as much as chance makes them vary."""
    result: Array = (surprise**2).mean(axis=axis, keepdims=True) - 1.0
    return result


def _tilt(excess: Array, seen: Array) -> Array:
    """The log-odds that would explain the observed shares, taken at face value."""
    result: Array = excess / (_CHANCE * seen + 1.0)
    return result


def _credible(spread: Array) -> Array:
    """The share of the observed spread that chance does not explain (James and Stein, 1961)."""
    result: Array = np.maximum(spread, 0.0) / (1.0 + np.maximum(spread, 0.0))
    return result


def _per_row(column: Array) -> Array:
    """Hand the evidence of a ticket place to every forecast row at that place."""
    return column if column.shape[-2] == 1 else column[..., PLACE_OF_ROW, :]
