"""Network weights as bytes, and the pretrained network that ships with the engine."""

from io import BytesIO
from pathlib import Path

import numpy as np

from lottery2day.forecasting.domain.neural.network import DigitNet

FOUNDATION_FILE = Path(__file__).with_name("foundation.npz")
"""Rebuild it with ``make network``."""


def to_bytes(net: DigitNet) -> bytes:
    buffer = BytesIO()
    np.savez(buffer, allow_pickle=False, **net.parameters)
    return buffer.getvalue()


def from_bytes(stored: bytes) -> DigitNet:
    with np.load(BytesIO(stored), allow_pickle=False) as arrays:
        return DigitNet(dict(arrays))


def load_foundation() -> DigitNet:
    return from_bytes(FOUNDATION_FILE.read_bytes())
