"""Players, their entries and how entries score."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from enum import StrEnum
from types import MappingProxyType
from uuid import UUID

import numpy as np

from lottery2day.draws.domain.model import Draw, Prize, prizes_won
from lottery2day.shared.errors import DomainError

MAX_ENTRIES_PER_DRAW = 5
POINTS_PER_DIGIT_IN_PLACE = 10

KEPT_WITHOUT_NEW_ENTRIES = timedelta(days=365)
"""How long a person's profile stays after the last entry. The privacy policy promises it."""

PRIZE_POINTS: Mapping[Prize, int] = MappingProxyType(
    {
        Prize.FIRST: 10_000,
        Prize.NEAR_FIRST: 3_000,
        Prize.SECOND: 3_000,
        Prize.THIRD: 2_000,
        Prize.FOURTH: 1_000,
        Prize.FIFTH: 500,
        Prize.FRONT3: 400,
        Prize.LAST3: 400,
        Prize.LAST2: 200,
    }
)

_MOODS = (
    "Lucky",
    "Golden",
    "Sleepy",
    "Brave",
    "Jolly",
    "Quiet",
    "Swift",
    "Curious",
    "Sunny",
    "Bold",
)
_ANIMALS = (
    "Gecko",
    "Elephant",
    "Tiger",
    "Hornbill",
    "Naga",
    "Otter",
    "Gibbon",
    "Turtle",
    "Myna",
    "Tapir",
)


class PlayerKind(StrEnum):
    HUMAN = "human"
    MACHINE = "machine"


@dataclass(frozen=True, slots=True)
class Player:
    """Someone who takes part. The handle is random, but the profile still belongs to one person."""

    id: UUID
    handle: str
    kind: PlayerKind


@dataclass(frozen=True, slots=True)
class Entry:
    """A six-digit number entered for one draw. ``points`` stay unknown until the draw."""

    player_id: UUID
    target_date: date
    number: str
    origin: str
    entered_at: datetime
    points: int | None = None
    prizes: tuple[Prize, ...] = ()

    def __post_init__(self) -> None:
        if len(self.number) != 6 or not (self.number.isascii() and self.number.isdigit()):  # noqa: PLR2004
            raise DomainError("A number has exactly six digits")


def random_handle(rng: np.random.Generator) -> str:
    """A friendly name. Players never type one, so there is nothing to moderate."""
    return f"{rng.choice(_MOODS)} {rng.choice(_ANIMALS)} {rng.integers(1000, 10_000)}"


def score(number: str, draw: Draw) -> tuple[int, tuple[Prize, ...]]:
    """Points for every prize won and for every digit of the first prize in its place."""
    prizes = prizes_won(number, draw.sheet)
    in_place = sum(a == b for a, b in zip(number, draw.first, strict=True))
    points = sum(PRIZE_POINTS[prize] for prize in prizes) + POINTS_PER_DIGIT_IN_PLACE * in_place
    return points, prizes
