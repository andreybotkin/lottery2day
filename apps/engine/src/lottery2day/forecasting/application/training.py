"""Background training: keep looking for a better neural expert."""

import logging

import numpy as np

from lottery2day.draws.domain.ports import DrawRepository
from lottery2day.forecasting.domain.evaluation import skill
from lottery2day.forecasting.domain.neural.expert import NeuralConfig
from lottery2day.forecasting.domain.ports import TrainingRun, TrainingRunRepository
from lottery2day.forecasting.domain.tuning import Verdict, judge, mutate, replay_neural
from lottery2day.shared.clock import Clock

logger = logging.getLogger(__name__)


class TrainChallenger:
    """Train a mutated copy of the champion and promote it only if it is clearly better.

    A promotion affects the next forecast to be published, never one that already is.
    """

    def __init__(
        self,
        draws: DrawRepository,
        runs: TrainingRunRepository,
        clock: Clock,
        rng: np.random.Generator,
    ) -> None:
        self._draws = draws
        self._runs = runs
        self._clock = clock
        self._rng = rng

    def execute(self) -> TrainingRun:
        history = self._draws.history()
        reigning = self._runs.champion()
        champion = replay_neural(reigning.config if reigning else NeuralConfig(), history)
        if reigning is None:
            trial, verdict = champion, Verdict.FOUNDING
        else:
            trial = replay_neural(mutate(champion.config, self._rng), history)
            verdict = judge(trial, champion)

        run = TrainingRun(
            finished_at=self._clock(),
            history_end=history[-1].held_on,
            config=trial.config,
            verdict=verdict,
            against_chance=skill(trial.recent),
            against_champion=skill(trial.recent, reference=champion.recent),
        )
        self._runs.add(run)
        logger.info("Training run %s: %s", verdict.value, trial.config)
        return run
