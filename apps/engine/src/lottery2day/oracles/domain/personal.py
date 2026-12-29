"""Oracles that answer to something personal: a favourite number, a birthday, a dream."""

from collections.abc import Mapping, Sequence
from datetime import date
from types import MappingProxyType

from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.oracles.domain.reading import (
    OracleKind,
    Reading,
    Step,
    digital_root,
    digits_of,
    read_signs,
    seeded,
)
from lottery2day.shared.age import ADULT_AGE, is_adult
from lottery2day.shared.errors import DomainError

MAX_LUCKY_NUMBER = 999_999
MAX_DREAM_SYMBOLS = 3

# In Thai astrology every weekday belongs to a planet with a number of its own.
_PLANETS = ("moon", "mars", "mercury", "jupiter", "venus", "saturn", "sun")
_PLANET_NUMBERS = (2, 3, 4, 5, 6, 7, 1)

# Folk associations in the spirit of Thai dream books. Printed books differ from each other.
DREAM_BOOK: Mapping[str, tuple[int, int]] = MappingProxyType(
    {
        "snake": (5, 6),
        "elephant": (9, 1),
        "monk": (8, 9),
        "gold": (8, 2),
        "water": (2, 7),
        "fire": (3, 7),
        "fish": (8, 7),
        "tiger": (3, 4),
        "baby": (1, 3),
        "wedding": (2, 5),
        "ghost": (0, 4),
        "temple": (9, 8),
        "boat": (1, 6),
        "flying": (7, 9),
        "teeth": (0, 6),
        "rain": (3, 2),
        "dog": (1, 1),
        "cat": (4, 2),
        "turtle": (6, 9),
        "flowers": (4, 6),
        "money": (2, 8),
        "tree": (4, 1),
        "moon": (1, 5),
    }
)


def consult_lucky_number(number: int, consensus: DigitDistribution, target_date: date) -> Reading:
    if not 0 <= number <= MAX_LUCKY_NUMBER:
        raise DomainError(f"A lucky number is between 0 and {MAX_LUCKY_NUMBER}")
    kind = OracleKind.LUCKY_NUMBER
    steps = [
        Step("number", digits_of(number), str(number)),
        Step("root", (digital_root(number),), str(number)),
    ]
    return read_signs(kind, steps, consensus, seeded(kind, {"number": str(number)}, target_date))


def consult_birthday(born_on: date, consensus: DigitDistribution, target_date: date) -> Reading:
    if not is_adult(born_on, target_date):
        raise DomainError(f"The game is for people aged {ADULT_AGE} and over")
    kind = OracleKind.BIRTHDAY
    weekday = born_on.weekday()
    life_path = digital_root(sum(digits_of(int(f"{born_on:%Y%m%d}"))))
    steps = [
        Step("day", digits_of(born_on.day), str(born_on.day)),
        Step(_PLANETS[weekday], (_PLANET_NUMBERS[weekday],), f"{born_on:%A}".lower()),
        Step("life_path", (life_path,), born_on.isoformat()),
    ]
    return read_signs(kind, steps, consensus, seeded(kind, {"born_on": str(born_on)}, target_date))


def consult_dream(
    symbols: Sequence[str], consensus: DigitDistribution, target_date: date
) -> Reading:
    chosen = sorted(set(symbols))
    if not 1 <= len(chosen) <= MAX_DREAM_SYMBOLS or any(s not in DREAM_BOOK for s in chosen):
        raise DomainError(f"Choose one to {MAX_DREAM_SYMBOLS} symbols from the dream book")
    kind = OracleKind.DREAM
    steps = [Step(symbol, DREAM_BOOK[symbol]) for symbol in chosen]
    return read_signs(
        kind, steps, consensus, seeded(kind, {"dream": ",".join(chosen)}, target_date)
    )
