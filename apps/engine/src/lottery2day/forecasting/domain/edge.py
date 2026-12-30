"""Does the main forecast know more than chance? A test that may be read after every draw.

A forecast is treated as a bet on every digit against fair odds. The stake doubles whenever the
digits that came up had twice the probability that chance gives them, and one bit of evidence is one
doubling. In a fair lottery such a bet cannot be expected to grow, whatever the forecast is. By
Ville's inequality the chance that it ever reaches twenty times the stake is at most one in twenty.

A classical p-value would lose its meaning if we looked at it twice a month. This one does not, so
the site can show it all the time (Ramdas et al., *Game-theoretic statistics and safe anytime-valid
inference*, 2023).
"""

import math
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date

from lottery2day.draws.domain.model import Draw
from lottery2day.forecasting.domain.distribution import CHANCE_BITS
from lottery2day.forecasting.domain.forecast import Forecast, settling_draw
from lottery2day.forecasting.domain.targets import TARGETS, positions

PROOF_BITS = math.log2(20)
"""Evidence that a fair lottery reaches at most once in twenty tries, however long we wait."""


@dataclass(frozen=True, slots=True)
class EdgePoint:
    held_on: date
    bits: float
    """Evidence against chance collected up to and including this draw."""


def edge_over_chance(forecasts: Iterable[Forecast], draws: Mapping[date, Draw]) -> list[EdgePoint]:
    """How the evidence for the main forecast grew or shrank with every draw, oldest first."""
    points, bits = [], 0.0
    for forecast in forecasts:
        if draw := settling_draw(forecast.target_date, draws):
            bits += _gain(forecast, draw)
            points.append(EdgePoint(draw.held_on, bits))
    return points


def _gain(forecast: Forecast, draw: Draw) -> float:
    """Bits won or lost on all digits of one draw."""
    return math.fsum(
        (CHANCE_BITS - forecast.consensus[target].bits_per_digit(numbers))
        * len(numbers)
        * positions(target)
        for target in TARGETS
        if (numbers := draw.sheet[target])
    )
