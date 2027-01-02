"""Draws of the Thai government lottery and the prizes announced in them."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from types import MappingProxyType

from lottery2day.shared.errors import DomainError

type Numbers = tuple[str, ...]


class Prize(StrEnum):
    FIRST = "first"
    FRONT3 = "front3"
    LAST3 = "last3"
    LAST2 = "last2"
    NEAR_FIRST = "near_first"
    SECOND = "second"
    THIRD = "third"
    FOURTH = "fourth"
    FIFTH = "fifth"


NUMBER_LENGTH: Mapping[Prize, int] = MappingProxyType(
    dict.fromkeys(Prize, 6) | {Prize.FRONT3: 3, Prize.LAST3: 3, Prize.LAST2: 2}
)

HEADLINE_PRIZES = (Prize.FIRST, Prize.FRONT3, Prize.LAST3, Prize.LAST2)

# From this draw on, two of the four "last three digits" prizes became "first three digits".
FRONT3_INTRODUCED = date(2015, 9, 1)


class InvalidDrawError(DomainError):
    """The numbers cannot be a result of this lottery."""


def expected_count(prize: Prize, on: date) -> int:
    """How many numbers a prize has under the rules in force on the given day."""
    before_front3 = on < FRONT3_INTRODUCED
    return {
        Prize.FIRST: 1,
        Prize.FRONT3: 0 if before_front3 else 2,
        Prize.LAST3: 4 if before_front3 else 2,
        Prize.LAST2: 1,
        Prize.NEAR_FIRST: 2,
        Prize.SECOND: 5,
        Prize.THIRD: 10,
        Prize.FOURTH: 50,
        Prize.FIFTH: 100,
    }[prize]


@dataclass(frozen=True, slots=True)
class PrizeSheet:
    """Winning numbers per prize. Numbers are sorted: their order carries no meaning."""

    numbers: Mapping[Prize, Numbers]

    def __post_init__(self) -> None:
        for prize, values in self.numbers.items():
            for value in values:
                if len(value) != NUMBER_LENGTH[prize] or not (value.isascii() and value.isdigit()):
                    raise InvalidDrawError(f"{value!r} is not a valid {prize} number")
        ordered = {prize: tuple(sorted(values)) for prize, values in self.numbers.items() if values}
        object.__setattr__(self, "numbers", MappingProxyType(ordered))

    def __getitem__(self, prize: Prize) -> Numbers:
        return self.numbers.get(prize, ())

    def complete_for(self, prize: Prize, on: date) -> bool:
        return len(self[prize]) == expected_count(prize, on)

    def has_headline(self, on: date) -> bool:
        """Whether everything is out that people wait for and that forecasts are about."""
        return all(self.complete_for(prize, on) for prize in HEADLINE_PRIZES)


class Verification(StrEnum):
    """How well a draw is backed by independent sources."""

    CONFIRMED = "confirmed"
    SINGLE_SOURCE = "single_source"
    DISPUTED = "disputed"


@dataclass(frozen=True, slots=True)
class Draw:
    """The accepted result of one draw, with the evidence behind it."""

    held_on: date
    sheet: PrizeSheet
    verification: Verification
    sources: tuple[str, ...]
    dissent: Mapping[str, Mapping[Prize, Numbers]]

    def __post_init__(self) -> None:
        if not self.sheet[Prize.FIRST] or not self.sheet[Prize.LAST2]:
            raise InvalidDrawError(f"The draw of {self.held_on} lacks its first or two-digit prize")

    @property
    def is_settled(self) -> bool:
        """Whether nothing is left to ask: every prize is known, and no source objects.

        News sites mistype a small prize now and then. The official source is often the last to
        answer, and only it can settle such a quarrel.
        """
        return (
            self.verification is Verification.CONFIRMED
            and not self.dissent
            and all(self.sheet.complete_for(prize, self.held_on) for prize in Prize)
        )

    @property
    def first(self) -> str:
        return self.sheet[Prize.FIRST][0]

    @property
    def last2(self) -> str:
        return self.sheet[Prize.LAST2][0]
