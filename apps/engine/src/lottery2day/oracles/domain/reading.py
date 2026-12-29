"""A reading: how an oracle got from the visitor's input to a six-digit number."""

import hashlib
import math
from collections import Counter
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date
from enum import StrEnum

import numpy as np

from lottery2day.forecasting.domain.distribution import DigitDistribution


class OracleKind(StrEnum):
    LUCKY_NUMBER = "lucky_number"
    BIRTHDAY = "birthday"
    TAROT = "tarot"
    DICE = "dice"
    SIAM_SI = "siam_si"
    DREAM = "dream"


@dataclass(frozen=True, slots=True)
class Step:
    """One visible step. ``symbol`` names what was used and ``digits`` what it stands for."""

    symbol: str
    digits: tuple[int, ...]
    detail: str = ""


@dataclass(frozen=True, slots=True)
class Reading:
    kind: OracleKind
    steps: tuple[Step, ...]
    number: str


_PULL = 1.1
"""How strongly the first mention of a digit pulls the number towards it. Repeats add less and less,
so that three signs with the same digit do not lead to six equal ones."""


def read_signs(
    kind: OracleKind,
    steps: Iterable[Step],
    consensus: DigitDistribution,
    rng: np.random.Generator,
) -> Reading:
    """Blend the digits of the signs with the consensus forecast and draw a number."""
    signs = tuple(steps)
    mentions = Counter(digit for sign in signs for digit in sign.digits)
    affinity = {digit: _PULL * math.sqrt(count) for digit, count in mentions.items()}
    return Reading(kind, signs, consensus.tilted(affinity).sample(rng))


def seeded(kind: OracleKind, answers: Mapping[str, str], target_date: date) -> np.random.Generator:
    """Same answers, same draw, same number."""
    text = "|".join(
        [kind, target_date.isoformat(), *(f"{k}={answers[k]}" for k in sorted(answers))]
    )
    return np.random.default_rng(int.from_bytes(hashlib.sha256(text.encode()).digest()[:8]))


def digits_of(value: int) -> tuple[int, ...]:
    return tuple(int(character) for character in str(value))


def digital_root(value: int) -> int:
    return 1 + (value - 1) % 9 if value else 0
