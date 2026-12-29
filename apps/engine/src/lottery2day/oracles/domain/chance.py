"""Oracles that leave it to chance: tarot, dice and Siam Si fortune sticks."""

import numpy as np

from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.oracles.domain.reading import OracleKind, Reading, Step, digits_of, read_signs

MAJOR_ARCANA = (
    "fool",
    "magician",
    "high_priestess",
    "empress",
    "emperor",
    "hierophant",
    "lovers",
    "chariot",
    "strength",
    "hermit",
    "wheel_of_fortune",
    "justice",
    "hanged_man",
    "death",
    "temperance",
    "devil",
    "tower",
    "star",
    "moon",
    "sun",
    "judgement",
    "world",
)
SPREAD = 3
SIAM_SI_STICKS = 28
TICKET_DIGITS = 6

_FACES = 6
_FAIR_PAIRS = 30
"""Of the 36 results of two dice, the first 30 cover each digit three times. Others reroll."""


def consult_tarot(consensus: DigitDistribution, rng: np.random.Generator) -> Reading:
    """Draw three cards. A reversed card stands for the digits that complete its own to nine."""
    steps = []
    for number in rng.choice(len(MAJOR_ARCANA), size=SPREAD, replace=False).tolist():
        is_reversed = bool(rng.integers(2))
        digits = digits_of(number)
        steps.append(
            Step(
                symbol=MAJOR_ARCANA[number],
                digits=tuple(9 - digit for digit in digits) if is_reversed else digits,
                detail="reversed" if is_reversed else "upright",
            )
        )
    return read_signs(OracleKind.TAROT, steps, consensus, rng)


def consult_siam_si(consensus: DigitDistribution, rng: np.random.Generator) -> Reading:
    """Shake the cup until one numbered stick falls out."""
    stick = int(rng.integers(1, SIAM_SI_STICKS + 1))
    steps = [Step("stick", digits_of(stick), str(stick))]
    return read_signs(OracleKind.SIAM_SI, steps, consensus, rng)


def roll_dice(rng: np.random.Generator) -> Reading:
    """Two dice per digit and nothing else: every ticket is exactly equally likely."""
    steps: list[Step] = []
    while len(steps) < TICKET_DIGITS:
        first, second = rng.integers(_FACES, size=2).tolist()
        value = first * _FACES + second
        if value < _FAIR_PAIRS:
            steps.append(Step("dice", (value % 10,), f"{first + 1},{second + 1}"))
    ticket = "".join(str(step.digits[0]) for step in steps)
    return Reading(OracleKind.DICE, tuple(steps), ticket)
