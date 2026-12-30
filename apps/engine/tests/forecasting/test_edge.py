import math
from collections.abc import Sequence

import numpy as np
import pytest

from conftest import NOW, make_draw, random_history
from lottery2day.draws.domain.model import Draw
from lottery2day.forecasting.domain.distribution import DigitDistribution, Matrix
from lottery2day.forecasting.domain.edge import PROOF_BITS, edge_over_chance
from lottery2day.forecasting.domain.forecast import Forecast, Origin
from lottery2day.forecasting.domain.targets import TARGETS, positions

HISTORY = random_history(300)
BY_DAY = {draw.held_on: draw for draw in HISTORY}


def believing(odds: Matrix, history: Sequence[Draw] = HISTORY) -> list[Forecast]:
    """Forecasts for every draw that hold the same odds at every position."""
    return [
        Forecast(
            target_date=draw.held_on,
            based_on=draw.held_on,
            origin=Origin.LIVE,
            published_at=NOW,
            picks={},
            weights={},
            consensus={
                target: DigitDistribution.from_scores(np.tile(odds, (positions(target), 1)))
                for target in TARGETS
            },
        )
        for draw in history
    ]


def test_a_forecast_of_chance_neither_wins_nor_loses() -> None:
    points = edge_over_chance(believing(np.ones(10)), BY_DAY)
    assert len(points) == len(HISTORY)
    assert [point.bits for point in points] == pytest.approx([0.0] * len(points))


def test_one_bit_is_one_doubling_of_the_stake() -> None:
    """Every digit drawn is a 1, to which the forecast gives twice the probability of chance."""
    ones = make_draw(HISTORY[0].held_on, "111111", "11", last3=("111",), front3=("111",))
    odds = np.array([0.8 / 9, 0.2, *[0.8 / 9] * 8])
    (point,) = edge_over_chance(believing(odds, [ones]), {ones.held_on: ones})
    assert point.bits == pytest.approx(6 + 2 + 3 + 3)


def test_guessing_in_a_fair_lottery_rarely_looks_like_proof() -> None:
    """Even if we may stop at the best moment, luck reaches the line at most once in twenty.

    Every guess gets a lottery of its own, because guesses about the same draws win together.
    """
    lotteries, rng = 200, np.random.default_rng(0)
    proofs = 0
    for seed in range(lotteries):
        history = random_history(60, seed)
        guess = believing(np.exp(rng.normal(0, 0.15, 10)), history)
        points = edge_over_chance(guess, {draw.held_on: draw for draw in history})
        proofs += max(point.bits for point in points) >= PROOF_BITS
    sampling_error = math.sqrt(0.05 * 0.95 / lotteries)
    assert 0 < proofs / lotteries < 0.05 + 2 * sampling_error


def test_a_draw_without_a_result_does_not_count() -> None:
    assert edge_over_chance(believing(np.ones(10)), {}) == []
