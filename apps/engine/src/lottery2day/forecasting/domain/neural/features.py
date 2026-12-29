"""What the neural expert sees: the recent past, digit by digit."""

import math
from collections import deque
from datetime import date

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.experts.base import digit_counts
from lottery2day.forecasting.domain.neural.network import Array
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions

_LAGS = 3
_HALF_LIVES = (8.0, 48.0)
_WEEKDAYS = 7
_MONTHS = 12

OUTPUT_POSITIONS = sum(positions(target) for target in TARGETS)
FEATURES = OUTPUT_POSITIONS * DIGITS * (_LAGS + len(_HALF_LIVES) + 1) + _WEEKDAYS + 4


def position_slices() -> dict[Prize, slice]:
    """Where each target sits among the network's output positions."""
    slices, start = {}, 0
    for target in TARGETS:
        slices[target] = slice(start, start + positions(target))
        start += positions(target)
    return slices


def digit_shares(draw: Draw) -> tuple[Array, Array]:
    """Per output position, the share of each digit, and a mask of the prizes awarded."""
    shares, mask = [], []
    for target in TARGETS:
        counts = digit_counts(draw.sheet[target], positions(target))
        totals = counts.sum(axis=1, keepdims=True)
        shares.append(counts / np.maximum(totals, 1.0))
        mask.append((totals[:, 0] > 0).astype(np.float64))
    return np.concatenate(shares), np.concatenate(mask)


class FeatureState:
    """Summaries of past draws, updated in constant time per draw. All inputs are centred."""

    def __init__(self) -> None:
        shape = (OUTPUT_POSITIONS, DIGITS)
        self._recent: deque[Array] = deque((np.zeros(shape) for _ in range(_LAGS)), maxlen=_LAGS)
        self._averages = [np.zeros(shape) for _ in _HALF_LIVES]
        self._gaps = np.zeros(shape)

    def vector(self, on: date) -> Array:
        year_angle = 2 * math.pi * (on.month - 1) / _MONTHS
        month_angle = 2 * math.pi * (on.day - 1) / 31
        weekday = np.zeros(_WEEKDAYS)
        weekday[on.weekday()] = 1.0
        calendar = [
            math.sin(year_angle),
            math.cos(year_angle),
            math.sin(month_angle),
            math.cos(month_angle),
        ]
        gaps = np.tanh(self._gaps / DIGITS - 1.0)
        parts = [*self._recent, *self._averages, gaps]
        return np.concatenate([*(part.ravel() for part in parts), weekday, calendar])

    def update(self, shares: Array, mask: Array) -> None:
        awarded = mask[:, None]
        centred = (shares - 1.0 / DIGITS) * awarded
        self._recent.append(centred)
        self._averages = [
            average + (1.0 - 0.5 ** (1.0 / half_life)) * awarded * (centred - average)
            for average, half_life in zip(self._averages, _HALF_LIVES, strict=True)
        ]
        self._gaps = np.where(awarded * shares > 0, 0.0, self._gaps + awarded)
