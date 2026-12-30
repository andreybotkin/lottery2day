from dataclasses import replace
from datetime import date

import numpy as np
import pytest

from conftest import make_draw, random_history
from lottery2day.draws.domain.model import Draw, Prize, PrizeSheet
from lottery2day.forecasting.domain.aggregation import HedgePool, TrustPool
from lottery2day.forecasting.domain.distribution import DigitDistribution, Matrix
from lottery2day.forecasting.domain.evaluation import (
    Ensemble,
    build_experts,
    replay,
    skill,
)
from lottery2day.forecasting.domain.experts.base import Expert, ExpertName
from lottery2day.forecasting.domain.experts.statistical import MarkovExpert, OverdueExpert
from lottery2day.forecasting.domain.randomness import Check, audit
from lottery2day.forecasting.infrastructure.weights import load_foundation

TARGET_DATE = date(2027, 1, 2)
FOUNDATION = load_foundation()


def test_weights_move_to_the_better_forecaster_and_always_sum_to_one() -> None:
    pool = HedgePool(np.ones(2), share=0.01)
    for _ in range(50):
        pool.update(np.array([1.0, 1.5]))
    assert pool.weights[0] > 0.95
    assert pool.weights.sum() == pytest.approx(1.0)


def test_a_failed_forecaster_can_come_back() -> None:
    pool = HedgePool(np.ones(2), share=0.01)
    for _ in range(500):
        pool.update(np.array([0.0, 5.0]))
    for _ in range(10):
        pool.update(np.array([2.0, 0.0]))
    assert pool.weights[1] > 0.9


def tilted(digit: int, strength: float) -> Matrix:
    """A forecast for two rows that favours one digit in both."""
    odds = np.ones((2, 10))
    odds[:, digit] = np.exp(strength)
    result: Matrix = odds / odds.sum(axis=1, keepdims=True)
    return result


BOTH_ROWS = [slice(0, 1), slice(1, 2)]
CHANCE = np.full((2, 10), 0.1)


def test_trust_starts_at_zero_and_so_the_forecast_at_chance() -> None:
    pool = TrustPool(2, BOTH_ROWS)
    assert np.allclose(pool.combine(np.stack([tilted(3, 1.0), tilted(7, 1.0)])), CHANCE)


def test_forecasters_who_know_different_things_add_up() -> None:
    experts = np.stack([tilted(3, 0.7), tilted(7, 0.7)])
    truth = np.exp(np.log(experts).sum(axis=0))
    truth /= truth.sum(axis=1, keepdims=True)
    pool = TrustPool(2, BOTH_ROWS)
    for _ in range(2000):
        pool.update(experts, truth)
    assert np.allclose(pool.trust, 1.0, atol=0.1)
    assert np.allclose(pool.combine(experts), truth, atol=0.005)


def test_who_is_wrong_is_ignored_and_not_contradicted() -> None:
    pool = TrustPool(2, BOTH_ROWS)
    for _ in range(500):
        pool.update(np.stack([tilted(3, 0.7), CHANCE]), tilted(7, 0.7))
    assert not pool.trust.any()


def test_trust_earned_with_one_prize_helps_with_the_others() -> None:
    expert = tilted(3, 0.7)[None]
    only_first_row = expert[0] * [[1.0], [0.0]]
    pool = TrustPool(1, BOTH_ROWS)
    for _ in range(300):
        pool.update(expert, only_first_row)
    ((first, second),) = pool.trust
    assert first > second > 0.3


def test_forecasts_do_not_see_the_draw_they_are_scored_on() -> None:
    """Changing the last draw must not change what was forecast for it."""
    history = random_history(40)

    def losses(draws: list[Draw]) -> dict[ExpertName, DigitDistribution]:
        ensemble = Ensemble(build_experts(FOUNDATION))
        ensemble.live_through(draws[:-1])
        return ensemble.outlooks(draws[-1].held_on)[Prize.FIRST].experts

    changed = [*history[:-1], make_draw(history[-1].held_on, first="000000")]
    for name, forecast in losses(history).items():
        assert np.array_equal(forecast.probabilities, losses(changed)[name].probabilities)


def test_a_rigged_lottery_is_noticed() -> None:
    rigged = [
        make_draw(draw.held_on, first=draw.first[:5] + "7", last2=draw.last2)
        for draw in random_history(300)
    ]
    ensemble = Ensemble(build_experts(FOUNDATION))
    ensemble.live_through(rigged)
    outlook = ensemble.outlooks(TARGET_DATE)[Prize.FIRST]
    assert outlook.consensus.probabilities[5].argmax() == 7
    assert outlook.weights[ExpertName.UNIFORM] < 0.05
    recent = [entry.consensus_bits for entry in ensemble.rounds[Prize.FIRST][-100:]]
    assert skill(recent).is_significant
    suspicious = [result for result in audit(rigged) if result.suspicious]
    assert (Prize.FIRST, 5, Check.UNIFORMITY) in {
        (result.target, result.position, result.check) for result in suspicious
    }


def test_shares_of_the_final_say_always_sum_to_one() -> None:
    ensemble = Ensemble(build_experts(FOUNDATION))
    ensemble.live_through(random_history(60))
    for outlook in ensemble.outlooks(TARGET_DATE).values():
        assert sum(outlook.weights.values()) == pytest.approx(1.0)
        assert min(outlook.weights.values()) >= 0.0


def test_a_fair_lottery_raises_no_suspicion() -> None:
    assert not any(result.suspicious for result in audit(random_history(700)))


def test_no_expert_loses_much_in_a_fair_lottery() -> None:
    """Seeing patterns in noise is the classic mistake. Cautious versions must win here."""
    history = random_history(500)
    for expert in build_experts(FOUNDATION):
        assert skill(replay(expert, history)[24:]).advantage > -0.003, expert.name


@pytest.mark.parametrize(
    ("build", "step"), [(MarkovExpert, 0), (MarkovExpert, 3), (OverdueExpert, 1)]
)
def test_an_expert_recognises_its_own_pattern(build: type[Expert], step: int) -> None:
    """The last two digits always move on by a fixed step."""
    expert = build()
    history = [
        make_draw(draw.held_on, draw.first, f"{index * step % 10}{(index * step + 4) % 10}")
        for index, draw in enumerate(random_history(200))
    ]
    for draw in history:
        expert.observe(draw)
    forecast = expert.predict(Prize.LAST2, TARGET_DATE)
    expected = f"{200 * step % 10}{(200 * step + 4) % 10}"
    assert forecast.top(1, seed=0)[0][0] == expected


def test_support_prizes_count_as_evidence() -> None:
    """A ball that is worn in every machine shows in the big prizes long before the first one."""
    rng = np.random.default_rng(3)
    odds = [0.4, *[0.6 / 9] * 9]

    def with_worn_fifth_prize(draw: Draw) -> Draw:
        fifth = tuple("".join(map(str, rng.choice(10, 6, p=odds))) for _ in range(100))
        return replace(draw, sheet=PrizeSheet({**draw.sheet.numbers, Prize.FIFTH: fifth}))

    ensemble = Ensemble(build_experts(FOUNDATION))
    ensemble.live_through(with_worn_fifth_prize(draw) for draw in random_history(60))
    neural = ensemble.outlooks(TARGET_DATE)[Prize.FIRST].experts[ExpertName.NEURAL]
    assert (neural.probabilities.argmax(axis=1) == 0).all()
