import itertools
import math

import numpy as np
import pytest

from lottery2day.forecasting.domain.distribution import CHANCE_BITS, DigitDistribution


def random_distribution(positions: int, seed: int = 0) -> DigitDistribution:
    return DigitDistribution.from_scores(np.random.default_rng(seed).random((positions, 10)) + 0.1)


def test_uniform_scores_exactly_chance() -> None:
    uniform = DigitDistribution.uniform(3)
    assert uniform.bits_per_digit(["042", "999"]) == pytest.approx(CHANCE_BITS)
    assert uniform.probability("042") == pytest.approx(1e-3)


def test_top_matches_exhaustive_search() -> None:
    distribution = random_distribution(3)
    numbers = ("".join(digits) for digits in itertools.product("0123456789", repeat=3))
    best = sorted(numbers, key=distribution.probability, reverse=True)[:7]
    assert [number for number, _ in distribution.top(7, seed=1)] == best


def test_ties_depend_on_the_seed_only() -> None:
    uniform = DigitDistribution.uniform(6)
    assert uniform.top(5, seed=1) == uniform.top(5, seed=1)
    assert uniform.top(5, seed=1) != uniform.top(5, seed=2)


def test_mixture_is_a_weighted_average() -> None:
    a, b = random_distribution(2, 1), random_distribution(2, 2)
    mixed = DigitDistribution.mixture([a, b], [0.25, 0.75])
    expected = 0.25 * a.probabilities + 0.75 * b.probabilities
    assert np.allclose(mixed.probabilities, expected)


def test_tilting_multiplies_the_odds() -> None:
    tilted = DigitDistribution.uniform(1).tilted({7: 1.0})
    assert tilted.probability("7") / tilted.probability("3") == pytest.approx(math.e)


@pytest.mark.parametrize("matrix", [np.zeros((2, 10)), np.ones((2, 10)), np.full((2, 5), 0.2)])
def test_invalid_matrices_are_rejected(matrix: np.ndarray) -> None:
    with pytest.raises(ValueError, match=r"Expected|Every row"):
        DigitDistribution(matrix)
