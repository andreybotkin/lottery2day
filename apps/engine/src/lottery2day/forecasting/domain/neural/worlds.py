"""Artificial lotteries whose true digit probabilities are known.

The real history is one short sample: too little to teach a network what a bias looks like, and
too precious to train and test on at once. So the network learns here. Half of the worlds are
fair. The others have worn balls, machines that are replaced, digits that repeat, move on by a step
or wait, or favourite months.
"""

from dataclasses import dataclass
from typing import Self

import numpy as np

from lottery2day.draws.domain.model import Prize
from lottery2day.forecasting.domain.evidence import PLACE_OF_ROW, PLACES, ROWS, TARGET_ROWS
from lottery2day.forecasting.domain.neural.features import MONTHS, Memory
from lottery2day.forecasting.domain.neural.network import Array
from lottery2day.forecasting.domain.targets import DIGITS

LIFETIME = 900
"""Draws before a world ends. The real history had 764 at the end of 2026."""

_DRAWS_PER_MONTH = 2
_SUPPORT_NUMBERS = 165
_WEAR = {"shared": PLACES, "own": TARGET_ROWS, "support": PLACES}
"""Biases that all prizes share, that only one prize has, and that only support prizes have."""


@dataclass(frozen=True, slots=True)
class Moment:
    """One draw in many worlds: what could be known before it, and the truth."""

    features: Array  # (worlds, rows, 10, FEATURES)
    truth: Array  # (worlds, rows, 10)


class Worlds:
    """Many independent lotteries that move forward together."""

    def __init__(self, count: int, rng: np.random.Generator, *, fair_share: float = 0.5) -> None:
        self._count, self._rng, self._fair_share = count, rng, fair_share
        self._memory = Memory((count,))
        self._age = np.zeros(count, dtype=np.int64)
        self._end = np.full(count, LIFETIME)
        self._previous = np.zeros((count, TARGET_ROWS, DIGITS))
        self._numbers_since = np.zeros_like(self._previous)
        self._traits = self._characters(count)

    def settle(self) -> Self:
        """Let a generation pass, so that worlds of every age live side by side."""
        self._end = self._rng.integers(1, LIFETIME + 1, self._count)
        for _ in range(LIFETIME):
            self.advance()
        return self

    def look(self) -> Moment:
        """What a forecaster can see before the next draw, and the truth about it."""
        month = self._month()
        return Moment(self._memory.features(month), self._truth(month))

    def advance(self) -> None:
        """Hold the next draw in every world."""
        month = self._month()
        own = self._draw(self._truth(month), self._numbers_per_row())
        wear = self._traits["shared"] + self._traits["support"]
        support = self._draw(_softmax(wear), self._numbers_per_place())
        self._memory.add(own, support, month)
        self._remember(own)
        self._age_machines()
        self._replace_ended_worlds()

    def _month(self) -> Array:
        return (self._age // _DRAWS_PER_MONTH) % MONTHS

    def _truth(self, month: Array) -> Array:
        traits = self._traits
        return _softmax(
            traits["shared"][:, PLACE_OF_ROW]
            + traits["own"]
            + traits["months"][np.arange(self._count), month]
            + traits["step_size"] * np.take_along_axis(self._previous, traits["origin"], axis=-1)
            + traits["overdue"] * np.tanh(self._numbers_since / DIGITS - 1.0)
        )

    def _characters(self, count: int) -> dict[str, Array]:
        """Random properties for new worlds."""
        rng = self._rng
        each = (count, 1, 1)
        biased = rng.random(each) >= self._fair_share

        def size(chance: float, low: float, high: float) -> Array:
            """A strength that only some of the biased worlds have. It acts on log-odds."""
            present = biased & (rng.random(each) < chance)
            strength = np.exp(rng.uniform(np.log(low), np.log(high), each))
            return np.where(present, strength, 0.0)

        def either_way() -> Array:
            return rng.choice([-1.0, 1.0], each)

        half_life = np.exp(rng.uniform(np.log(10), np.log(300), each))
        traits = {
            "shared_size": size(0.5, 0.01, 0.5),
            "own_size": size(0.5, 0.03, 0.8),
            "support_size": size(0.3, 0.01, 0.3),
            # In half of the worlds wear is permanent. In the others it drifts.
            "keep": np.where(rng.random(each) < 0.5, 1.0, 0.5 ** (1.0 / half_life)),  # noqa: PLR2004
            "replacement": rng.choice([0.0, 1.0 / 200.0], each, p=[0.7, 0.3]),
            "months": size(0.25, 0.1, 0.8)[..., None] * self._wear((count, MONTHS, TARGET_ROWS)),
            "step_size": size(0.35, 0.1, 2.0) * either_way(),
            "origin": self._origins(count),
            "overdue": size(0.25, 0.05, 1.0) * either_way(),
            # The real lottery published more prizes over time. Here the reforms move.
            "support_from": rng.integers(0, 500, count),
            "front3_from": rng.integers(0, 700, count),
        }
        for name, rows in _WEAR.items():
            traits[name] = traits[f"{name}_size"] * self._wear((count, rows))
        return traits

    def _origins(self, count: int) -> Array:
        """Which previous digit speaks for each digit: itself in half of the worlds."""
        rng = self._rng
        step = rng.integers(DIGITS, size=(count, 1, 1)) * rng.integers(2, size=(count, 1, 1))
        origins: Array = ((np.arange(DIGITS) - step) % DIGITS).repeat(TARGET_ROWS, axis=1)
        return origins

    def _wear(self, shape: tuple[int, ...]) -> Array:
        """Random deviations: of every ball, or of only a few balls or positions."""
        rng, each = self._rng, (shape[0], *([1] * len(shape)))
        rows = rng.random((*shape, 1)) < rng.choice([0.2, 1.0], each)
        balls = rng.random((*shape, DIGITS)) < rng.choice([0.15, 1.0], each)
        result: Array = rng.normal(size=(*shape, DIGITS)) * rows * balls
        return result

    def _remember(self, own: Array) -> None:
        total = own.sum(axis=-1, keepdims=True)
        self._previous = np.where(total > 0, own / np.maximum(total, 1.0) - 1.0 / DIGITS, 0.0)
        self._numbers_since = np.where(own > 0, 0.0, self._numbers_since + total)

    def _age_machines(self) -> None:
        traits, rng = self._traits, self._rng
        keep = traits["keep"]
        replaced = rng.random(keep.shape) < traits["replacement"]
        for name in _WEAR:
            fresh = traits[f"{name}_size"] * rng.normal(size=traits[name].shape)
            drifted = keep * traits[name] + np.sqrt(1.0 - keep**2) * fresh
            traits[name] = np.where(replaced, fresh, drifted)

    def _replace_ended_worlds(self) -> None:
        self._age += 1
        ended = self._age >= self._end
        if not ended.any():
            return
        for name, values in self._characters(int(ended.sum())).items():
            self._traits[name][ended] = values
        self._age[ended] = 0
        self._end[ended] = LIFETIME
        self._previous[ended] = 0.0
        self._numbers_since[ended] = 0.0
        self._memory.forget(ended)

    def _numbers_per_row(self) -> Array:
        """How many numbers each prize has, before and after its reform."""
        numbers = np.ones((self._count, TARGET_ROWS), dtype=np.int64)
        reformed = self._age >= self._traits["front3_from"]
        numbers[:, ROWS[Prize.FRONT3]] = np.where(reformed, 2, 0)[:, None]
        numbers[:, ROWS[Prize.LAST3]] = np.where(reformed, 2, 4)[:, None]
        return numbers

    def _numbers_per_place(self) -> Array:
        published = self._age >= self._traits["support_from"]
        return np.where(published, _SUPPORT_NUMBERS, 0)[:, None].repeat(PLACES, axis=1)

    def _draw(self, probabilities: Array, numbers: Array) -> Array:
        return self._rng.multinomial(numbers, probabilities).astype(np.float32)


def _softmax(logits: Array) -> Array:
    exponentials = np.exp(logits)
    result: Array = exponentials / exponentials.sum(axis=-1, keepdims=True)
    return result
