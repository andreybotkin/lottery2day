"""DigitNet: one residual network shared by all digits and positions, with its own backpropagation.

Every digit at every position is a cell with its own features. The same weights score each cell:

    h  = gelu(x W + b)
    h += gelu(h A + mean(h) C + b)      repeated; the mean runs over the ten digits
    score = h O                         a softmax over the ten digits follows

So no digit is special to the network: renaming the digits renames its forecast. The output
layer starts at zero, so an untrained network forecasts exactly chance.
"""

import hashlib
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Self

import numpy as np
from numpy.typing import NDArray

from lottery2day.forecasting.domain.targets import DIGITS

type Array = NDArray[Any]
type Parameters = dict[str, Array]


@dataclass(frozen=True, slots=True)
class _Layer:
    """What a layer saw in the forward pass."""

    inputs: Array
    context: Array
    slope: Array


class DigitNet:
    """Inputs are shaped (..., 10, features) and forecasts (..., 10)."""

    def __init__(self, parameters: Mapping[str, Array]) -> None:
        self.parameters: Parameters = {name: value.copy() for name, value in parameters.items()}
        self._blocks = sum(name.startswith("A") for name in parameters)

    @classmethod
    def untrained(cls, features: int, hidden: int, blocks: int, rng: np.random.Generator) -> Self:
        def weights(inputs: int, gain: float) -> Array:
            return rng.normal(0.0, gain / np.sqrt(inputs), (inputs, hidden)).astype(np.float32)

        parameters: Parameters = {
            "W": weights(features, 1.4),
            "b": np.zeros(hidden, dtype=np.float32),
            "O": np.zeros((hidden, 1), dtype=np.float32),
        }
        for block in range(blocks):
            parameters[f"A{block}"] = weights(hidden, 0.7)
            parameters[f"C{block}"] = weights(hidden, 0.7)
            parameters[f"b{block}"] = np.zeros(hidden, dtype=np.float32)
        return cls(parameters)

    @property
    def features(self) -> int:
        """How many features of a digit the network reads."""
        return int(self.parameters["W"].shape[0])

    @property
    def fingerprint(self) -> str:
        """SHA-256 of everything it has learned. Equal networks have equal fingerprints."""
        digest = hashlib.sha256()
        for name, value in sorted(self.parameters.items()):
            digest.update(f"{name} {value.dtype.str} {value.shape}".encode())
            digest.update(value.tobytes())
        return digest.hexdigest()

    @property
    def size(self) -> int:
        """How many numbers the network has learned."""
        return sum(value.size for value in self.parameters.values())

    def predict(self, inputs: Array) -> Array:
        probabilities = self._forward(_as_rows(inputs))[0]
        return probabilities.reshape(inputs.shape[:-1])

    def loss_and_gradients(self, inputs: Array, targets: Array) -> tuple[float, Parameters]:
        """Mean cross-entropy per position, in nats, and its exact gradients."""
        p, truth = self.parameters, targets.reshape(-1, DIGITS)
        cells = _as_rows(inputs)
        probabilities, layers, last = self._forward(cells)
        loss = float(-(truth * np.log(probabilities)).sum() / len(truth))

        slope = ((probabilities - truth) / len(truth)).reshape(-1, 1)
        gradients: Parameters = {"O": last.T @ slope}
        back = slope @ p["O"].T
        for block in reversed(range(self._blocks)):
            layer = layers[block + 1]
            inner = back * layer.slope
            pooled = _per_position(inner).sum(axis=1)
            gradients[f"A{block}"] = layer.inputs.T @ inner
            gradients[f"C{block}"] = layer.context.T @ pooled
            gradients[f"b{block}"] = pooled.sum(axis=0)
            shared = pooled @ p[f"C{block}"].T / DIGITS
            back = back + inner @ p[f"A{block}"].T + shared.repeat(DIGITS, axis=0)
        first = back * layers[0].slope
        gradients["W"], gradients["b"] = cells.T @ first, first.sum(axis=0)
        return loss, gradients

    def _forward(self, cells: Array) -> tuple[Array, list[_Layer], Array]:
        """Probabilities, what backpropagation needs from every layer, and the last state."""
        p = self.parameters
        state, slope = _gelu(cells @ p["W"] + p["b"])
        layers = [_Layer(cells, cells, slope)]
        for block in range(self._blocks):
            context = _per_position(state).mean(axis=1)
            shared = context @ p[f"C{block}"] + p[f"b{block}"]
            change, slope = _gelu(state @ p[f"A{block}"] + shared.repeat(DIGITS, axis=0))
            layers.append(_Layer(state, context, slope))
            state = state + change
        scores = (state @ p["O"]).reshape(-1, DIGITS)
        exponentials = np.exp(scores - scores.max(axis=1, keepdims=True))
        return exponentials / exponentials.sum(axis=1, keepdims=True), layers, state


class AdamW:
    """Adam with decoupled weight decay. Biases are not decayed."""

    _BETA1, _BETA2, _EPSILON = 0.9, 0.999, 1e-8

    def __init__(self, parameters: Mapping[str, Array], weight_decay: float = 0.01) -> None:
        self._weight_decay = weight_decay
        self._mean = {name: np.zeros_like(value) for name, value in parameters.items()}
        self._variance = {name: np.zeros_like(value) for name, value in parameters.items()}
        self._steps = 0

    def step(self, parameters: Parameters, gradients: Parameters, learning_rate: float) -> None:
        self._steps += 1
        mean_scale = 1.0 - self._BETA1**self._steps
        variance_scale = 1.0 - self._BETA2**self._steps
        for name, gradient in gradients.items():
            mean, variance = self._mean[name], self._variance[name]
            mean += (1.0 - self._BETA1) * (gradient - mean)
            variance += (1.0 - self._BETA2) * (gradient**2 - variance)
            update = (mean / mean_scale) / (np.sqrt(variance / variance_scale) + self._EPSILON)
            if not name.startswith("b"):
                update += self._weight_decay * parameters[name]
            parameters[name] -= learning_rate * update


_GELU_SCALE = 1.702


def _gelu(x: Array) -> tuple[Array, Array]:
    """The sigmoid approximation of GELU, whose derivative is cheap and exact, and that slope."""
    gate = 1.0 / (1.0 + np.exp(-np.clip(_GELU_SCALE * x, -60.0, 60.0)))
    value = x * gate
    return value, gate + _GELU_SCALE * value * (1.0 - gate)


def _as_rows(inputs: Array) -> Array:
    """One row per cell. Large flat matrices multiply much faster than many small ones."""
    return inputs.reshape(-1, inputs.shape[-1])


def _per_position(cells: Array) -> Array:
    return cells.reshape(-1, DIGITS, cells.shape[-1])
