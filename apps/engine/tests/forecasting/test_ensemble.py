from dataclasses import replace
from datetime import date

import numpy as np
import pytest

from conftest import make_draw, random_history
from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.aggregation import HedgePool
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.evaluation import Ensemble, build_experts, skill
from lottery2day.forecasting.domain.experts.base import ExpertName
from lottery2day.forecasting.domain.neural.expert import NeuralConfig
from lottery2day.forecasting.domain.randomness import Check, audit
from lottery2day.forecasting.domain.tuning import Trial, Verdict, judge, mutate

TARGET_DATE = date(2027, 1, 2)


def test_weights_move_to_the_better_expert_and_always_sum_to_one() -> None:
    pool = HedgePool([ExpertName.UNIFORM, ExpertName.HOT])
    for _ in range(50):
        pool.update({ExpertName.UNIFORM: 1.0, ExpertName.HOT: 1.5})
    assert pool.weights[ExpertName.UNIFORM] > 0.95
    assert sum(pool.weights.values()) == pytest.approx(1.0)


def test_a_failed_expert_can_come_back() -> None:
    pool = HedgePool([ExpertName.UNIFORM, ExpertName.HOT])
    for _ in range(500):
        pool.update({ExpertName.UNIFORM: 0.0, ExpertName.HOT: 5.0})
    for _ in range(10):
        pool.update({ExpertName.UNIFORM: 2.0, ExpertName.HOT: 0.0})
    assert pool.weights[ExpertName.HOT] > 0.9


def test_forecasts_do_not_see_the_draw_they_are_scored_on() -> None:
    """Changing the last draw must not change what was forecast for it."""
    history = random_history(40)

    def losses(draws: list[Draw]) -> dict[ExpertName, DigitDistribution]:
        ensemble = Ensemble(build_experts(NeuralConfig()))
        ensemble.live_through(draws[:-1])
        return ensemble.outlook(Prize.FIRST, draws[-1].held_on).experts

    changed = [*history[:-1], make_draw(history[-1].held_on, first="000000")]
    for name, forecast in losses(history).items():
        assert np.array_equal(forecast.probabilities, losses(changed)[name].probabilities)


def test_a_rigged_lottery_is_noticed() -> None:
    rigged = [
        make_draw(draw.held_on, first=draw.first[:5] + "7", last2=draw.last2)
        for draw in random_history(300)
    ]
    ensemble = Ensemble(build_experts(NeuralConfig()))
    ensemble.live_through(rigged)
    outlook = ensemble.outlook(Prize.FIRST, TARGET_DATE)
    assert outlook.consensus.probabilities[5].argmax() == 7
    assert outlook.weights[ExpertName.UNIFORM] < 0.05
    recent = [entry.consensus_bits for entry in ensemble.tracks[Prize.FIRST].rounds[-100:]]
    assert skill(recent).is_significant
    suspicious = [result for result in audit(rigged) if result.suspicious]
    assert (Prize.FIRST, 5, Check.UNIFORMITY) in {
        (result.target, result.position, result.check) for result in suspicious
    }


def test_a_fair_lottery_raises_no_suspicion() -> None:
    assert not any(result.suspicious for result in audit(random_history(700)))


def test_only_a_significant_improvement_is_promoted() -> None:
    noise = np.random.default_rng(0).normal(0, 0.05, 240)
    champion = Trial(NeuralConfig(), tuple(3.32 + noise))
    lucky = Trial(NeuralConfig(), tuple(3.32 + noise[::-1]))
    better = Trial(NeuralConfig(), tuple(3.30 + noise))
    assert judge(lucky, champion) is Verdict.REJECTED
    assert judge(better, champion) is Verdict.PROMOTED


def test_mutation_stays_within_bounds() -> None:
    rng, config = np.random.default_rng(0), NeuralConfig()
    for _ in range(200):
        config = mutate(config, rng)
        assert 3e-6 <= config.learning_rate <= 1e-3
        assert 0.0 <= config.label_smoothing <= 0.9
    assert replace(config, seed=1) != NeuralConfig()
