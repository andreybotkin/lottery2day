"""Which digits a draw showed, position by position."""

from collections.abc import Sequence

import numpy as np

from lottery2day.draws.domain.model import NUMBER_LENGTH, Draw, Prize
from lottery2day.forecasting.domain.distribution import Matrix
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions

SUPPORT_PRIZES = (Prize.SECOND, Prize.THIRD, Prize.FOURTH, Prize.FIFTH)
"""Prizes we do not forecast. Their 165 numbers per draw may still reveal a worn machine."""

PLACES = NUMBER_LENGTH[Prize.FIRST]
"""How many digits a ticket has."""

TARGET_ROWS = sum(positions(target) for target in TARGETS)
"""One row for every digit we forecast: the positions of all targets, one after another."""

_FIRST_PLACE = {Prize.FIRST: 0, Prize.FRONT3: 0, Prize.LAST3: 3, Prize.LAST2: 4}

PLACE_OF_ROW = np.concatenate(
    [np.arange(positions(target)) + _FIRST_PLACE[target] for target in TARGETS]
)
"""Where on the ticket each row sits. It links a row to the support prizes."""


def _rows_per_target() -> dict[Prize, slice]:
    rows, start = {}, 0
    for target in TARGETS:
        rows[target] = slice(start, start + positions(target))
        start += positions(target)
    return rows


ROWS = _rows_per_target()
"""The rows of each target."""


def digit_counts(numbers: Sequence[str], length: int) -> Matrix:
    """How often each digit occurs at each position, as a (positions, 10) matrix."""
    counts = np.zeros((length, DIGITS))
    for number in numbers:
        counts[np.arange(length), [int(character) for character in number]] += 1
    return counts


def target_counts(draw: Draw) -> Matrix:
    """The digits of the forecast prizes, as a (rows, 10) matrix."""
    return np.concatenate([digit_counts(draw.sheet[t], positions(t)) for t in TARGETS])


def support_counts(draw: Draw) -> Matrix:
    """The digits of all support prizes together, as a (places, 10) matrix."""
    numbers = [number for prize in SUPPORT_PRIZES for number in draw.sheet[prize]]
    return digit_counts(numbers, PLACES)
