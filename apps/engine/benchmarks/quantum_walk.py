"""Does a quantum model add anything? A quantum walk joins the experts and faces the same tests.

    uv run python benchmarks/quantum_walk.py

A walker with a quantum coin moves around a ring of the ten digits. It starts in a superposition of
the digits of the latest draws, so its paths interfere, which no random walk can do. Measuring its
position gives a probability for each digit. The state has only twenty amplitudes, so a laptop
computes it exactly and a quantum computer would return the same numbers.

Its rival is a classical random walk with the same steps, coins and memory, whose paths do not
interfere. Whatever both of them achieve is not owed to quantum mechanics.

The table shows the advantage over chance in thousandths of a bit per digit: of either walk alone,
then of the main forecast without a walk and with either of them.
"""

from concurrent.futures import ProcessPoolExecutor
from datetime import date
from typing import override

import numpy as np

from lottery2day.draws.infrastructure import dataset
from lottery2day.forecasting.domain.distribution import CHANCE_BITS, Matrix
from lottery2day.forecasting.domain.evaluation import Ensemble, build_experts
from lottery2day.forecasting.domain.evidence import TARGET_ROWS
from lottery2day.forecasting.domain.experts.base import TunedExpert
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions
from lottery2day.forecasting.infrastructure.weights import load_foundation
from lottery2day.platform.settings import Settings
from planted_patterns import REPETITIONS, SCENARIOS, WARM_UP, WORKERS, rewrite

STEPS = (0, 1, 2, 3)
COINS = (np.pi / 8, np.pi / 4, 3 * np.pi / 8)
MEMORIES = (1, 2)
STRENGTHS = (0.03, 0.1, 0.3)


def walk(steps: int, coin: float) -> np.ndarray:
    """The unitary evolution of the walker: (direction, digit) by (direction, digit)."""
    turn = np.array([[np.cos(coin), 1j * np.sin(coin)], [1j * np.sin(coin), np.cos(coin)]])
    forwards = np.roll(np.eye(DIGITS), 1, axis=0)
    move = np.zeros((2 * DIGITS, 2 * DIGITS), dtype=complex)
    move[:DIGITS, :DIGITS], move[DIGITS:, DIGITS:] = forwards, forwards.T
    one_step = move @ np.kron(turn, np.eye(DIGITS))
    return np.linalg.matrix_power(one_step, steps)


class WalkExpert(TunedExpert):
    """Versions differ in steps, coin, how many draws they start from, and trust in the walk."""

    name = "walk"  # type: ignore[assignment]

    def __init__(self, *, quantum: bool) -> None:
        self._quantum = quantum
        grid = [(steps, coin) for steps in STEPS for coin in COINS]
        if quantum:
            self._walks = np.stack([walk(steps, coin) for steps, coin in grid])
        else:
            # Measuring after every step destroys the interference. What is left is a random walk.
            odds = [(np.abs(walk(1, coin)) ** 2, steps) for steps, coin in grid]
            self._walks = np.stack([np.linalg.matrix_power(*entry) for entry in odds])
        super().__init__(len(self._walks) * len(MEMORIES) * len(STRENGTHS))
        self._recent = np.zeros((max(MEMORIES), TARGET_ROWS, DIGITS))

    @override
    def _versions(self, on: date) -> Matrix:
        chance = 1.0 / DIGITS
        forecasts = []
        for memory in MEMORIES:
            measured = self._measure(self._recent[:memory])
            forecasts += [(1 - trust) * chance + trust * measured for trust in STRENGTHS]
        return np.concatenate(forecasts)

    def _measure(self, recent: Matrix) -> Matrix:
        """Where every walk is found, shaped (walks, rows, 10)."""
        start = (np.sqrt(recent) if self._quantum else recent).sum(axis=0)
        # Both directions at once. The coin treats them alike, so no side is preferred.
        state = np.concatenate([start, start], axis=1)
        arrived = np.einsum("wij,rj->wri", self._walks, state)
        both = np.abs(arrived) ** 2 if self._quantum else arrived
        found = both[..., :DIGITS] + both[..., DIGITS:]
        total = found.sum(axis=-1, keepdims=True)
        return np.where(total > 0, found / np.maximum(total, 1e-12), 1.0 / DIGITS)

    @override
    def _learn(self, targets: Matrix, support: Matrix, on: date) -> None:
        shares = targets / np.maximum(targets.sum(axis=1, keepdims=True), 1.0)
        self._recent = np.concatenate([shares[None], self._recent[:-1]])


def advantages(task: tuple[int | None, int]) -> Matrix:
    """One row of the table for one invented history, or for the real one without a scenario."""
    scenario, repetition = task
    history = dataset.read(Settings().dataset_path)
    if scenario is not None:
        rng = np.random.default_rng([scenario, repetition])
        history = rewrite(history, SCENARIOS[scenario](rng), rng)
    line_ups = [[], [WalkExpert(quantum=True)], [WalkExpert(quantum=False)]]
    ensembles = [Ensemble([*build_experts(load_foundation()), *extra]) for extra in line_ups]
    for ensemble in ensembles:
        ensemble.live_through(history)
    gains, digits = np.zeros(5), 0
    for target in TARGETS:
        sizes = {draw.held_on: len(draw.sheet[target]) * positions(target) for draw in history}
        for rounds in zip(*(ensemble.rounds[target] for ensemble in ensembles), strict=True):
            if rounds[0].held_on >= history[WARM_UP].held_on:
                alone = [entry.expert_bits["walk"] for entry in rounds[1:]]
                main = [entry.consensus_bits for entry in rounds]
                gains += (CHANCE_BITS - np.array([*alone, *main])) * sizes[rounds[0].held_on]
                digits += sizes[rounds[0].held_on]
    return 1000 * gains / digits


def main() -> None:
    tasks = [(s, r) for s in range(len(SCENARIOS)) for r in range(REPETITIONS)]
    with ProcessPoolExecutor(WORKERS) as pool:
        *results, real = pool.map(advantages, [*tasks, (None, 0)])
    columns = ("quantum", "classical", "main", "+quantum", "+classical")
    print(" " * 21 + "".join(f"{name:>12}" for name in columns))
    for index, scenario in enumerate(SCENARIOS):
        rows = results[index * REPETITIONS : (index + 1) * REPETITIONS]
        print(f"{scenario.__name__:21}" + "".join(f"{x:12.1f}" for x in np.mean(rows, axis=0)))
    print(f"{'real draws':21}" + "".join(f"{x:12.2f}" for x in real))


if __name__ == "__main__":
    main()
