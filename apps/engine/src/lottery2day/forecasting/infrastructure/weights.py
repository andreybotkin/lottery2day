"""Network weights as bytes, and the pretrained networks that ship with the engine."""

from io import BytesIO
from pathlib import Path

import numpy as np

from lottery2day.forecasting.domain.methods import CURRENT, Method
from lottery2day.forecasting.domain.neural.network import DigitNet

_NETWORKS = Path(__file__).with_name("networks")


def to_bytes(net: DigitNet) -> bytes:
    buffer = BytesIO()
    np.savez(buffer, allow_pickle=False, **net.parameters)
    return buffer.getvalue()


def from_bytes(stored: bytes) -> DigitNet:
    with np.load(BytesIO(stored), allow_pickle=False) as arrays:
        return DigitNet(dict(arrays))


def load_foundation(method: Method = CURRENT) -> DigitNet:
    """The network that a method started with."""
    return from_bytes(_file(method).read_bytes())


def save_foundation(network: DigitNet) -> None:
    """Replace the network of the current method. Those of earlier methods never change."""
    _file(CURRENT).write_bytes(to_bytes(network))


def _file(method: Method) -> Path:
    return _NETWORKS / f"{method}.npz"
