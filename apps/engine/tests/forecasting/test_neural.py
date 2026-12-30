import numpy as np
import pytest

from conftest import random_history
from lottery2day.draws.domain.model import Prize
from lottery2day.forecasting.domain.evidence import PLACES, TARGET_ROWS
from lottery2day.forecasting.domain.neural.expert import NeuralExpert
from lottery2day.forecasting.domain.neural.features import FEATURES, Memory, _Steps
from lottery2day.forecasting.domain.neural.network import Array, DigitNet
from lottery2day.forecasting.domain.neural.school import (
    Architecture,
    Lesson,
    compare,
    newborn,
    sit_exam,
    study,
)
from lottery2day.forecasting.domain.neural.worlds import LIFETIME, Worlds
from lottery2day.forecasting.infrastructure import weights

SMALL = Architecture(hidden=8, blocks=2)
TARGET_DATE = random_history(1)[0].held_on


def small_problem() -> tuple[DigitNet, Array, Array]:
    rng = np.random.default_rng(0)
    net = DigitNet.untrained(features=5, hidden=4, blocks=2, rng=rng)
    net = DigitNet({name: value.astype(np.float64) for name, value in net.parameters.items()})
    net.parameters["O"] = rng.normal(size=net.parameters["O"].shape)
    return net, rng.normal(size=(6, 3, 10, 5)), rng.dirichlet(np.ones(10), size=(6, 3))


@pytest.mark.parametrize("name", ["W", "b", "A0", "C0", "b0", "A1", "C1", "b1", "O"])
def test_backpropagation_matches_numerical_gradients(name: str) -> None:
    net, inputs, targets = small_problem()
    _, gradients = net.loss_and_gradients(inputs, targets)
    parameter, step = net.parameters[name], 1e-6
    for index in list(np.ndindex(parameter.shape))[:12]:
        original = parameter[index]
        parameter[index] = original + step
        above, _ = net.loss_and_gradients(inputs, targets)
        parameter[index] = original - step
        below, _ = net.loss_and_gradients(inputs, targets)
        parameter[index] = original
        assert gradients[name][index] == pytest.approx((above - below) / (2 * step), abs=1e-6)


def test_no_digit_is_special_to_the_network() -> None:
    net, inputs, _ = small_problem()
    renamed = np.random.default_rng(1).permutation(10)
    assert np.allclose(net.predict(inputs[:, :, renamed]), net.predict(inputs)[:, :, renamed])


def test_an_untrained_network_forecasts_chance() -> None:
    forecast = NeuralExpert(newborn(SMALL, seed=1)).predict(Prize.LAST2, TARGET_DATE)
    assert np.allclose(forecast.probabilities, 0.1)


def test_a_lesson_helps_and_is_reproducible() -> None:
    beginner = newborn(SMALL, seed=1)
    lesson = Lesson(steps=150, learning_rate=0.01, seed=2, classes=3, worlds=16)
    student, twin = study(beginner, lesson), study(beginner, lesson)
    assert all(np.array_equal(student.parameters[n], twin.parameters[n]) for n in twin.parameters)
    assert compare(student, beginner, seed=3, worlds=32).advantage > 0.003
    assert not beginner.parameters["O"].any(), "a lesson must not change the teacher's copy"


def test_an_exam_is_the_same_for_everyone() -> None:
    net = newborn(SMALL, seed=1)
    assert sit_exam(net, seed=5, worlds=8) == sit_exam(net, seed=5, worlds=8)
    assert sit_exam(net, seed=5, worlds=8) != sit_exam(net, seed=6, worlds=8)


def test_fair_worlds_are_fair_and_biased_ones_are_not() -> None:
    rng = np.random.default_rng(0)
    assert np.allclose(Worlds(20, rng, fair_share=1.0).look().truth, 0.1)
    truth = Worlds(20, rng, fair_share=0.0).look().truth
    assert np.allclose(truth.sum(axis=-1), 1.0)
    assert np.abs(truth - 0.1).max() > 0.05


def test_worlds_outlive_their_first_generation() -> None:
    worlds = Worlds(3, np.random.default_rng(0), fair_share=0.0)
    before = worlds.look().truth
    for _ in range(LIFETIME):
        worlds.advance()
    newborn_worlds = worlds.look()
    assert not np.allclose(newborn_worlds.truth, before)
    assert np.allclose(newborn_worlds.features, 0.0, atol=2.0)


def test_following_one_lottery_equals_following_it_in_a_batch() -> None:
    rng = np.random.default_rng(0)
    alone, together = Memory(), Memory((3,))
    for draw in range(30):
        own = rng.integers(0, 3, (3, TARGET_ROWS, 10)).astype(np.float32)
        support = rng.integers(0, 9, (3, PLACES, 10)).astype(np.float32)
        months = np.array([draw % 12, (draw + 1) % 12, (draw + 5) % 12])
        together.add(own, support, months)
        alone.add(own[1], support[1], months[1:2])
    features = alone.features(np.array([4]))
    assert features.shape == (TARGET_ROWS, 10, FEATURES)
    assert np.allclose(features, together.features(np.array([4, 4, 4]))[1], atol=1e-4)


@pytest.mark.parametrize("step", [0, 1, 7])
def test_memory_notices_digits_that_move_on_by_a_step(step: int) -> None:
    """The most favoured digit must be the one that the step leads to."""
    memory, drawn = _Steps(()), np.eye(10, dtype=np.float32)
    digits = np.arange(TARGET_ROWS) % 10
    for _ in range(100):
        previous, digits = digits, (digits + step) % 10
        memory.add(drawn[previous] - 0.1, drawn[digits])
    bold, cautious, _ = memory.describe(drawn[digits] - 0.1)
    assert (bold.argmax(axis=1) == (digits + step) % 10).all()
    assert (cautious.argmax(axis=1) == (digits + step) % 10).all()


def test_weights_survive_storage() -> None:
    net = newborn(SMALL, seed=1)
    restored = weights.from_bytes(weights.to_bytes(net))
    assert restored.parameters.keys() == net.parameters.keys()
    assert np.array_equal(restored.parameters["A1"], net.parameters["A1"])


def test_the_shipped_network_knows_more_than_a_beginner() -> None:
    foundation = weights.load_foundation()
    assert compare(foundation, newborn(SMALL, seed=1), seed=11, worlds=32).advantage > 0.003
