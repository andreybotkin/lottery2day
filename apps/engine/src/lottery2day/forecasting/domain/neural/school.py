"""Where DigitNet studies: lessons and exams in artificial lotteries.

Neither ever touches a real draw. That keeps the real history an honest test for every network,
no matter how many of them were trained.
"""

import math
from dataclasses import dataclass
from enum import StrEnum
from typing import Self

import numpy as np

from lottery2day.forecasting.domain.evaluation import Skill, skill
from lottery2day.forecasting.domain.neural.features import FEATURES
from lottery2day.forecasting.domain.neural.network import AdamW, DigitNet
from lottery2day.forecasting.domain.neural.worlds import LIFETIME, Worlds

REFRESHER_STEPS = 3000
_WARM_UP_SHARE = 0.02
_FINAL_RATE = 0.02
_DRAWS_BETWEEN_LOOKS = 4
_ROWS_PER_WORLD = 2
"""A network learns more from a glance at many lotteries than from a long look at a few. So it sees
only some rows of each, and several draws pass before it sees the same lottery again."""

_EXAM_EVERY = 9
"""Neighbouring draws look alike, so an exam asks about every ninth one."""


@dataclass(frozen=True, slots=True)
class Lesson:
    """One course of training. With the same network it always has the same result.

    Classes of artificial lotteries take turns. With only one, the network would adapt to the few
    lotteries it is looking at and forget the rest.
    """

    steps: int
    learning_rate: float
    seed: int
    classes: int = 24
    worlds: int = 112

    @classmethod
    def random(cls, rng: np.random.Generator) -> Self:
        """A short refresher. How hard to push is itself an experiment."""
        rate = math.exp(rng.uniform(math.log(5e-5), math.log(1e-3)))
        return cls(steps=REFRESHER_STEPS, learning_rate=rate, seed=int(rng.integers(2**31)))


@dataclass(frozen=True, slots=True)
class Architecture:
    hidden: int
    blocks: int


FOUNDATION = Architecture(hidden=64, blocks=2)
"""Larger networks did not do better in exams, see ADR 0010 and 0018."""

FOUNDING_COURSE = (Lesson(steps=60_000, learning_rate=0.002, seed=1000),)
"""How the network that ships with the engine was made."""


def found() -> DigitNet:
    net = newborn(FOUNDATION, seed=1)
    for lesson in FOUNDING_COURSE:
        net = study(net, lesson)
    return net


def newborn(architecture: Architecture, seed: int) -> DigitNet:
    rng = np.random.default_rng(seed)
    return DigitNet.untrained(FEATURES, architecture.hidden, architecture.blocks, rng)


def study(net: DigitNet, lesson: Lesson) -> DigitNet:
    """Return a copy of the network that has practised on fresh artificial lotteries.

    The network is graded against the true probabilities rather than against single results.
    It therefore learns from every draw as if it had been repeated endlessly.
    """
    student = DigitNet(net.parameters)
    optimizer = AdamW(student.parameters)
    rng = np.random.default_rng(lesson.seed)
    classes = [Worlds(lesson.worlds, rng).settle() for _ in range(lesson.classes)]
    everyone = np.arange(lesson.worlds)[:, None]
    for step in range(lesson.steps):
        worlds = classes[step % lesson.classes]
        moment = worlds.look()
        for _ in range(_DRAWS_BETWEEN_LOOKS):
            worlds.advance()
        order = rng.random(moment.truth.shape[:2]).argsort(axis=1)
        glance = (everyone, order[:, :_ROWS_PER_WORLD])
        features, truth = moment.features[glance], moment.truth[glance].astype(np.float32)
        _, gradients = student.loss_and_gradients(features, truth)
        rate = lesson.learning_rate * _schedule(step / lesson.steps)
        optimizer.step(student.parameters, gradients, rate)
    return student


def sit_exam(net: DigitNet, seed: int, worlds: int) -> tuple[float, ...]:
    """Bits per digit lost for not knowing the truth, for each lottery of an exam.

    Zero is perfect knowledge. Equal seeds set equal exams, so two networks can be compared
    lottery by lottery.
    """
    lotteries = Worlds(worlds, np.random.default_rng(seed))
    marks = []
    for draw in range(LIFETIME):
        if draw % _EXAM_EVERY == 0:
            moment = lotteries.look()
            forecast = net.predict(moment.features)
            lost = (moment.truth * np.log2(moment.truth / forecast)).sum(axis=-1)
            marks.append(lost.mean(axis=-1))
        lotteries.advance()
    return tuple(np.mean(marks, axis=0).tolist())


class Verdict(StrEnum):
    FOUNDING = "founding"
    PROMOTED = "promoted"
    REJECTED = "rejected"


def compare(challenger: DigitNet, champion: DigitNet, seed: int, worlds: int = 128) -> Skill:
    """How many bits per digit the challenger gains on the champion in the same exam."""
    marks, reference = (sit_exam(net, seed, worlds) for net in (challenger, champion))
    return skill(marks, reference)


def _schedule(progress: float) -> float:
    """A short warm-up, then a cosine decay."""
    if progress < _WARM_UP_SHARE:
        return progress / _WARM_UP_SHARE
    return max(0.5 * (1.0 + math.cos(math.pi * progress)), _FINAL_RATE)
