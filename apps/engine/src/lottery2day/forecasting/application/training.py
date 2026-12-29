"""Background training: the neural network keeps going to school."""

import logging

import numpy as np

from lottery2day.draws.domain.ports import DrawRepository
from lottery2day.forecasting.domain.evaluation import Skill, replay, skill
from lottery2day.forecasting.domain.neural.expert import NeuralExpert
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.neural.school import (
    FOUNDING_COURSE,
    Lesson,
    Verdict,
    compare,
    study,
)
from lottery2day.forecasting.domain.ports import TrainingRun, TrainingRunRepository
from lottery2day.shared.clock import Clock

logger = logging.getLogger(__name__)

_RECENT_DRAWS = 240
"""The last ten years: what "against chance" refers to."""


class TrainChallenger:
    """Give a copy of the champion a lesson and promote it only if it is clearly better.

    A promotion affects the next forecast to be published, never one that already is.
    """

    def __init__(
        self,
        draws: DrawRepository,
        runs: TrainingRunRepository,
        foundation: DigitNet,
        clock: Clock,
        rng: np.random.Generator,
    ) -> None:
        self._draws = draws
        self._runs = runs
        self._foundation = foundation
        self._clock = clock
        self._rng = rng

    def execute(self) -> TrainingRun:
        champion = self._runs.champion_network()
        if champion is None:
            network, lesson, verdict = self._foundation, FOUNDING_COURSE[-1], Verdict.FOUNDING
            progress = Skill(0.0, 0.0)
        else:
            lesson = Lesson.random(self._rng)
            network = study(champion, lesson)
            # A new exam every time: nobody can become champion by knowing the questions.
            progress = compare(network, champion, seed=int(self._rng.integers(2**31)))
            verdict = Verdict.PROMOTED if progress.is_significant else Verdict.REJECTED

        history = self._draws.history()
        run = TrainingRun(
            finished_at=self._clock(),
            history_end=history[-1].held_on,
            lesson=lesson,
            verdict=verdict,
            against_chance=skill(replay(NeuralExpert(network), history)[-_RECENT_DRAWS:]),
            against_champion=progress,
        )
        self._runs.add(run, network)
        logger.info("Training run %s: %s, %s", verdict.value, lesson, progress)
        return run
