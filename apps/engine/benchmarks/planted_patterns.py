"""Which experts notice which flaws? Every scenario hides one pattern in thousands of numbers.

    uv run python benchmarks/planted_patterns.py

The dates and the number of prizes are those of the real history; only the digits are invented.
The table shows the advantage over chance in thousandths of a bit per digit: about zero is right for
the fair scenario, and more is better everywhere else. The scenarios are not the artificial
lotteries in which the neural network studied.
"""

import os
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from datetime import date

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize, PrizeSheet
from lottery2day.draws.infrastructure import dataset
from lottery2day.forecasting.domain.distribution import CHANCE_BITS, Matrix
from lottery2day.forecasting.domain.evaluation import Ensemble, build_experts
from lottery2day.forecasting.domain.evidence import (
    PLACE_OF_ROW,
    PLACES,
    ROWS,
    SUPPORT_PRIZES,
    TARGET_ROWS,
    digit_counts,
)
from lottery2day.forecasting.domain.forecast import CONSENSUS
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions
from lottery2day.forecasting.infrastructure.weights import load_foundation
from lottery2day.platform.settings import Settings

REPETITIONS = 4
WORKERS = min(10, os.process_cpu_count() or 1)
WARM_UP = 24
NEW_MACHINE = 2010
FAIR = np.zeros((TARGET_ROWS, DIGITS))


@dataclass
class Past:
    """What a pattern may depend on."""

    previous: Matrix
    numbers_since: Matrix


type Pattern = Callable[[date, Past], Matrix]
"""Log-odds of every digit at every forecast position."""


@dataclass(frozen=True)
class Flaw:
    pattern: Pattern
    support: Matrix


def fair(_: np.random.Generator) -> Flaw:
    return Flaw(lambda on, past: FAIR, np.zeros((PLACES, DIGITS)))


def every_machine_worn(rng: np.random.Generator) -> Flaw:
    wear = rng.normal(0, 0.12, (PLACES, DIGITS))
    return Flaw(lambda on, past: wear[PLACE_OF_ROW], wear)


def first_prize_worn(rng: np.random.Generator) -> Flaw:
    wear = FAIR.copy()
    wear[ROWS[Prize.FIRST]] = rng.normal(0, 0.3, (PLACES, DIGITS))
    return only(lambda on, past: wear)


def one_heavy_ball(rng: np.random.Generator) -> Flaw:
    wear = FAIR.copy()
    wear[np.arange(TARGET_ROWS), rng.integers(DIGITS, size=TARGET_ROWS)] = 0.6
    return only(lambda on, past: wear)


def streaks(rng: np.random.Generator) -> Flaw:
    keep, size = 0.5 ** (1 / 30), 0.35
    wear = rng.normal(0, size, FAIR.shape)

    def pattern(on: date, past: Past) -> Matrix:
        wear[:] = keep * wear + np.sqrt(1 - keep**2) * rng.normal(0, size, wear.shape)
        return wear

    return only(pattern)


def digits_repeat(_: np.random.Generator) -> Flaw:
    return only(lambda on, past: 0.5 * past.previous)


def digits_step_up(_: np.random.Generator) -> Flaw:
    return only(lambda on, past: 0.5 * np.roll(past.previous, 1, axis=1))


def absent_digits_return(_: np.random.Generator) -> Flaw:
    return only(lambda on, past: 0.3 * np.tanh(past.numbers_since / DIGITS - 1))


def favourite_months(rng: np.random.Generator) -> Flaw:
    months = rng.normal(0, 0.4, (12, *FAIR.shape))
    return only(lambda on, past: months[on.month - 1])


def two_flaws_at_once(rng: np.random.Generator) -> Flaw:
    worn, repeating = first_prize_worn(rng).pattern, digits_repeat(rng).pattern
    return only(lambda on, past: worn(on, past) + repeating(on, past))


def machine_replaced(rng: np.random.Generator) -> Flaw:
    """The heavy balls change in 2010, and what was learned about the old ones misleads."""
    old, new = one_heavy_ball(rng).pattern, one_heavy_ball(rng).pattern
    return only(lambda on, past: (old if on.year < NEW_MACHINE else new)(on, past))


def only(pattern: Pattern) -> Flaw:
    """A flaw that spares the support prizes."""
    return Flaw(pattern, np.zeros((PLACES, DIGITS)))


SCENARIOS = (
    fair,
    every_machine_worn,
    first_prize_worn,
    one_heavy_ball,
    streaks,
    digits_repeat,
    digits_step_up,
    absent_digits_return,
    favourite_months,
    two_flaws_at_once,
    machine_replaced,
)


def rewrite(history: list[Draw], flaw: Flaw, rng: np.random.Generator) -> list[Draw]:
    """The same draws with invented digits."""
    past, rewritten = Past(FAIR.copy(), FAIR.copy()), []
    for draw in history:
        log_odds, sheet = flaw.pattern(draw.held_on, past), {}
        for target in TARGETS:
            count, rows = len(draw.sheet[target]), ROWS[target]
            if count:
                sheet[target] = invent(count, log_odds[rows], rng)
                counts = digit_counts(sheet[target], positions(target))
                past.previous[rows] = counts / counts.max(axis=1, keepdims=True)
                waited = past.numbers_since[rows] + count
                past.numbers_since[rows] = np.where(counts > 0, 0, waited)
        for prize in SUPPORT_PRIZES:
            sheet[prize] = invent(len(draw.sheet[prize]), flaw.support, rng)
        rewritten.append(Draw(draw.held_on, PrizeSheet(sheet), draw.verification, (), {}))
    return rewritten


def invent(count: int, log_odds: Matrix, rng: np.random.Generator) -> tuple[str, ...]:
    odds = np.exp(log_odds)
    columns = [rng.choice(DIGITS, count, p=row / row.sum()) for row in odds]
    return tuple("".join(map(str, digits)) for digits in zip(*columns, strict=True))


def advantage(task: tuple[int, int]) -> dict[str, float]:
    """Thousandths of a bit per digit gained by every expert in one repetition of a scenario."""
    scenario, repetition = task
    rng = np.random.default_rng([scenario, repetition])
    real = dataset.read(Settings().dataset_path)
    history = rewrite(real, SCENARIOS[scenario](rng), rng)
    ensemble = Ensemble(build_experts(load_foundation()))
    ensemble.live_through(history)
    gains: dict[str, float] = {}
    digits = 0
    for target in TARGETS:
        sizes = {draw.held_on: len(draw.sheet[target]) * positions(target) for draw in history}
        for entry in ensemble.rounds[target]:
            if entry.held_on < history[WARM_UP].held_on:
                continue
            digits += sizes[entry.held_on]
            for name, bits in {**entry.expert_bits, CONSENSUS: entry.consensus_bits}.items():
                gain = (CHANCE_BITS - bits) * sizes[entry.held_on]
                gains[str(name)] = gains.get(str(name), 0.0) + gain
    return {name: 1000 * gain / digits for name, gain in gains.items()}


def main() -> None:
    tasks = [(s, r) for s in range(len(SCENARIOS)) for r in range(REPETITIONS)]
    with ProcessPoolExecutor(WORKERS) as pool:
        results = list(pool.map(advantage, tasks))
    names = list(results[0])
    print(" " * 21 + "".join(f"{name:>11}" for name in names))
    for index, scenario in enumerate(SCENARIOS):
        rows = results[index * REPETITIONS : (index + 1) * REPETITIONS]
        means = (float(np.mean([row[name] for row in rows])) for name in names)
        print(f"{scenario.__name__:21}" + "".join(f"{mean:11.1f}" for mean in means))


if __name__ == "__main__":
    main()
