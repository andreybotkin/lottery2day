"""The neural expert: DigitNet trained continually on a replay of past draws."""

from dataclasses import dataclass
from datetime import date
from typing import override

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.experts.base import Expert, ExpertName
from lottery2day.forecasting.domain.neural.features import (
    FEATURES,
    OUTPUT_POSITIONS,
    FeatureState,
    digit_shares,
    position_slices,
)
from lottery2day.forecasting.domain.neural.network import AdamW, Array, Batch, DigitNet


@dataclass(frozen=True, slots=True)
class NeuralConfig:
    """Everything that determines a trained network, given the draw history."""

    hidden: int = 32
    learning_rate: float = 3e-5
    weight_decay: float = 0.1
    steps_per_draw: int = 2
    batch_size: int = 32
    label_smoothing: float = 0.6
    seed: int = 1


class NeuralExpert(Expert):
    """After each draw it takes a few gradient steps on that draw and on remembered ones."""

    name = ExpertName.NEURAL

    def __init__(self, config: NeuralConfig) -> None:
        self._config = config
        self._rng = np.random.default_rng(config.seed)
        self._net = DigitNet(FEATURES, config.hidden, OUTPUT_POSITIONS, self._rng)
        self._optimizer = AdamW(self._net.parameters, config.learning_rate, config.weight_decay)
        self._features = FeatureState()
        self._slices = position_slices()
        self._inputs: list[Array] = []
        self._targets: list[Array] = []
        self._masks: list[Array] = []
        self._forecast: tuple[date, Array] | None = None

    @override
    def predict(self, target: Prize, on: date) -> DigitDistribution:
        if self._forecast is None or self._forecast[0] != on:
            self._forecast = (on, self._net.predict(self._features.vector(on)[None, :])[0])
        return DigitDistribution.from_scores(self._forecast[1][self._slices[target]] + 1e-6)

    @override
    def observe(self, draw: Draw) -> None:
        shares, mask = digit_shares(draw)
        smoothing = self._config.label_smoothing
        self._inputs.append(self._features.vector(draw.held_on))
        self._targets.append((1.0 - smoothing) * shares + smoothing / shares.shape[1])
        self._masks.append(mask)
        self._features.update(shares, mask)
        self._forecast = None
        for _ in range(self._config.steps_per_draw):
            _, gradients = self._net.loss_and_gradients(self._replay_batch())
            self._optimizer.step(self._net.parameters, gradients)

    def _replay_batch(self) -> Batch:
        newest = len(self._inputs) - 1
        remembered = self._rng.integers(0, newest + 1, size=self._config.batch_size - 1)
        picked = [newest, *remembered]
        return Batch(
            inputs=np.stack([self._inputs[index] for index in picked]),
            targets=np.stack([self._targets[index] for index in picked]),
            mask=np.stack([self._masks[index] for index in picked]),
        )
