"""DigitNet: a small residual network with hand-written backpropagation.

    h0 = gelu(x W0 + b0)
    h1 = h0 + gelu(h0 W1 + b1)
    logits = h1 W2 + b2           one softmax over ten digits per output position

The output layer starts at zero, so an untrained network forecasts exactly chance.
"""

from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from lottery2day.forecasting.domain.targets import DIGITS

type Array = NDArray[np.float64]
type Parameters = dict[str, Array]


@dataclass(frozen=True, slots=True)
class Batch:
    """Inputs and, per position, how the observed digits were distributed.

    ``mask`` is zero for positions whose prize did not exist yet.
    """

    inputs: Array  # (batch, features)
    targets: Array  # (batch, positions, 10)
    mask: Array  # (batch, positions)


class DigitNet:
    def __init__(
        self, features: int, hidden: int, positions: int, rng: np.random.Generator
    ) -> None:
        self._positions = positions
        self.parameters: Parameters = {
            "W0": rng.normal(0.0, np.sqrt(2.0 / features), (features, hidden)),
            "b0": np.zeros(hidden),
            "W1": rng.normal(0.0, np.sqrt(2.0 / hidden), (hidden, hidden)),
            "b1": np.zeros(hidden),
            "W2": np.zeros((hidden, positions * DIGITS)),
            "b2": np.zeros(positions * DIGITS),
        }

    def predict(self, inputs: Array) -> Array:
        """Digit probabilities with shape (batch, positions, 10)."""
        p = self.parameters
        h0 = _gelu(inputs @ p["W0"] + p["b0"])
        h1 = h0 + _gelu(h0 @ p["W1"] + p["b1"])
        probabilities: Array = np.exp(self._log_softmax(h1 @ p["W2"] + p["b2"]))
        return probabilities

    def loss_and_gradients(self, batch: Batch) -> tuple[float, Parameters]:
        """Mean cross-entropy per observed position, in nats, and its exact gradients."""
        p = self.parameters
        z0 = batch.inputs @ p["W0"] + p["b0"]
        h0 = _gelu(z0)
        z1 = h0 @ p["W1"] + p["b1"]
        h1 = h0 + _gelu(z1)
        log_probabilities = self._log_softmax(h1 @ p["W2"] + p["b2"])
        probabilities = np.exp(log_probabilities)

        observed = max(float(batch.mask.sum()), 1.0)
        entropy = -(batch.targets * log_probabilities).sum(axis=2)
        loss = float((entropy * batch.mask).sum() / observed)

        d_logits = (probabilities - batch.targets) * batch.mask[:, :, None] / observed
        d_logits = d_logits.reshape(len(batch.inputs), -1)
        d_h1 = d_logits @ p["W2"].T
        d_z1 = d_h1 * _gelu_slope(z1)
        d_h0 = d_h1 + d_z1 @ p["W1"].T
        d_z0 = d_h0 * _gelu_slope(z0)
        return loss, {
            "W0": batch.inputs.T @ d_z0,
            "b0": d_z0.sum(axis=0),
            "W1": h0.T @ d_z1,
            "b1": d_z1.sum(axis=0),
            "W2": h1.T @ d_logits,
            "b2": d_logits.sum(axis=0),
        }

    def _log_softmax(self, logits: Array) -> Array:
        shaped = logits.reshape(-1, self._positions, DIGITS)
        shifted = shaped - shaped.max(axis=2, keepdims=True)
        normalised: Array = shifted - np.log(np.exp(shifted).sum(axis=2, keepdims=True))
        return normalised


class AdamW:
    """Adam with decoupled weight decay. Biases are not decayed."""

    _BETA1, _BETA2, _EPSILON = 0.9, 0.999, 1e-8

    def __init__(
        self, parameters: Mapping[str, Array], learning_rate: float, weight_decay: float
    ) -> None:
        self._learning_rate = learning_rate
        self._weight_decay = weight_decay
        self._mean = {name: np.zeros_like(value) for name, value in parameters.items()}
        self._variance = {name: np.zeros_like(value) for name, value in parameters.items()}
        self._steps = 0

    def step(self, parameters: Parameters, gradients: Parameters) -> None:
        self._steps += 1
        mean_scale = 1.0 - self._BETA1**self._steps
        variance_scale = 1.0 - self._BETA2**self._steps
        for name, gradient in gradients.items():
            mean, variance = self._mean[name], self._variance[name]
            mean += (1.0 - self._BETA1) * (gradient - mean)
            variance += (1.0 - self._BETA2) * (gradient**2 - variance)
            update = (mean / mean_scale) / (np.sqrt(variance / variance_scale) + self._EPSILON)
            if name.startswith("W"):
                update += self._weight_decay * parameters[name]
            parameters[name] -= self._learning_rate * update


_GELU_SCALE = 1.702


def _gelu(x: Array) -> Array:
    """The sigmoid approximation of GELU, whose derivative is cheap and exact."""
    result: Array = x * _sigmoid(_GELU_SCALE * x)
    return result


def _gelu_slope(x: Array) -> Array:
    gate = _sigmoid(_GELU_SCALE * x)
    slope: Array = gate + _GELU_SCALE * x * gate * (1.0 - gate)
    return slope


def _sigmoid(x: Array) -> Array:
    result: Array = 1.0 / (1.0 + np.exp(-np.clip(x, -60.0, 60.0)))
    return result
