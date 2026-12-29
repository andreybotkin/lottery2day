from datetime import date

import numpy as np
import pytest

from conftest import random_history
from lottery2day.draws.domain.model import Prize
from lottery2day.forecasting.domain.neural.expert import NeuralConfig, NeuralExpert
from lottery2day.forecasting.domain.neural.features import (
    FEATURES,
    OUTPUT_POSITIONS,
    FeatureState,
)
from lottery2day.forecasting.domain.neural.network import AdamW, Batch, DigitNet


def small_problem() -> tuple[DigitNet, Batch]:
    rng = np.random.default_rng(0)
    net = DigitNet(features=5, hidden=4, positions=3, rng=rng)
    net.parameters["W2"] = rng.normal(size=net.parameters["W2"].shape)
    batch = Batch(
        inputs=rng.normal(size=(6, 5)),
        targets=rng.dirichlet(np.ones(10), size=(6, 3)),
        mask=rng.integers(2, size=(6, 3)).astype(float),
    )
    return net, batch


@pytest.mark.parametrize("name", ["W0", "b0", "W1", "b1", "W2", "b2"])
def test_backpropagation_matches_numerical_gradients(name: str) -> None:
    net, batch = small_problem()
    _, gradients = net.loss_and_gradients(batch)
    parameter, step = net.parameters[name], 1e-6
    for index in list(np.ndindex(parameter.shape))[:12]:
        original = parameter[index]
        parameter[index] = original + step
        above, _ = net.loss_and_gradients(batch)
        parameter[index] = original - step
        below, _ = net.loss_and_gradients(batch)
        parameter[index] = original
        assert gradients[name][index] == pytest.approx((above - below) / (2 * step), abs=1e-6)


def test_training_reduces_the_loss() -> None:
    net, batch = small_problem()
    optimizer = AdamW(net.parameters, learning_rate=0.01, weight_decay=0.0)
    before, _ = net.loss_and_gradients(batch)
    for _ in range(200):
        optimizer.step(net.parameters, net.loss_and_gradients(batch)[1])
    after, _ = net.loss_and_gradients(batch)
    assert after < before


def test_an_untrained_network_forecasts_chance() -> None:
    forecast = NeuralExpert(NeuralConfig()).predict(Prize.LAST2, date(2027, 1, 2))
    assert np.allclose(forecast.probabilities, 0.1)


def test_training_is_reproducible() -> None:
    def trained() -> np.ndarray:
        expert = NeuralExpert(NeuralConfig(seed=5))
        for draw in random_history(10):
            expert.observe(draw)
        return expert.predict(Prize.FIRST, date(2027, 1, 2)).probabilities

    assert np.array_equal(trained(), trained())


def test_feature_vector_has_the_declared_size() -> None:
    assert FeatureState().vector(date(2027, 1, 2)).shape == (FEATURES,)
    assert OUTPUT_POSITIONS == 14
