"""The lotteries this site covers or plans to cover, with odds derived from their rules."""

from dataclasses import dataclass
from enum import StrEnum
from math import comb


class Status(StrEnum):
    LIVE = "live"
    IN_DEVELOPMENT = "in_development"


@dataclass(frozen=True, slots=True)
class Pick:
    """Choose ``count`` different numbers out of ``pool``."""

    count: int
    pool: int

    @property
    def combinations(self) -> int:
        return comb(self.pool, self.count)

    def __str__(self) -> str:
        return f"{self.count}/{self.pool}"


@dataclass(frozen=True, slots=True)
class Digits:
    """A printed number with ``outcomes`` equally likely values."""

    outcomes: int

    @property
    def combinations(self) -> int:
        return self.outcomes

    def __str__(self) -> str:
        return f"{self.outcomes:,} numbers"


@dataclass(frozen=True, slots=True)
class Lottery:
    slug: str
    name: str
    countries: tuple[str, ...]
    rules: tuple[Pick | Digits, ...]
    status: Status = Status.IN_DEVELOPMENT

    @property
    def jackpot_odds(self) -> int:
        """One ticket in this many wins the top prize."""
        odds = 1
        for rule in self.rules:
            odds *= rule.combinations
        return odds

    @property
    def format(self) -> str:
        return " + ".join(map(str, self.rules))


THAI_GOVERNMENT = Lottery(
    "thai-government", "Thai Government Lottery", ("TH",), (Digits(1_000_000),), Status.LIVE
)

PLANNED = (
    Lottery("powerball", "Powerball", ("US",), (Pick(5, 69), Pick(1, 26))),
    Lottery("mega-millions", "Mega Millions", ("US",), (Pick(5, 70), Pick(1, 24))),
    Lottery("euromillions", "EuroMillions", ("EU",), (Pick(5, 50), Pick(2, 12))),
    Lottery("eurojackpot", "Eurojackpot", ("EU",), (Pick(5, 50), Pick(2, 12))),
    Lottery("superenalotto", "SuperEnalotto", ("IT",), (Pick(6, 90),)),
    Lottery("uk-lotto", "UK Lotto", ("GB",), (Pick(6, 59),)),
    Lottery("el-gordo", "El Gordo de Navidad", ("ES",), (Digits(100_000),)),
    Lottery("la-primitiva", "La Primitiva", ("ES",), (Pick(6, 49), Digits(10))),
    Lottery("lotto-6aus49", "Lotto 6aus49", ("DE",), (Pick(6, 49), Digits(10))),
    Lottery("loto-france", "Loto", ("FR",), (Pick(5, 49), Pick(1, 10))),
    Lottery("mega-sena", "Mega-Sena", ("BR",), (Pick(6, 60),)),
    Lottery("double-color-ball", "Double Color Ball", ("CN",), (Pick(6, 33), Pick(1, 16))),
    Lottery("super-lotto", "Super Lotto", ("CN",), (Pick(5, 35), Pick(2, 12))),
    Lottery("loto-7", "Loto 7", ("JP",), (Pick(7, 37),)),
    Lottery("lotto-645", "Lotto 6/45", ("KR",), (Pick(6, 45),)),
    Lottery("vietlott-655", "Vietlott Power 6/55", ("VN",), (Pick(6, 55),)),
    Lottery("ultra-lotto-658", "Ultra Lotto 6/58", ("PH",), (Pick(6, 58),)),
    Lottery("powerball-australia", "Powerball Australia", ("AU",), (Pick(7, 35), Pick(1, 20))),
    Lottery("lotto-649", "Lotto 6/49", ("CA",), (Pick(6, 49),)),
    Lottery(
        "powerball-south-africa", "PowerBall South Africa", ("ZA",), (Pick(5, 50), Pick(1, 16))
    ),
)

LOTTERIES = (THAI_GOVERNMENT, *PLANNED)
