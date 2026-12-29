"""A published forecast. Once sealed it never changes; results are only compared with it."""

import hashlib
import json
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from enum import StrEnum
from fractions import Fraction
from typing import Any

from lottery2day.draws.domain.model import Draw, Prize
from lottery2day.draws.domain.schedule import SETTLEMENT_TOLERANCE_DAYS
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.evaluation import Ensemble, Outlook
from lottery2day.forecasting.domain.experts.base import ExpertName
from lottery2day.forecasting.domain.targets import DIGITS, TARGETS, positions

CONSENSUS = "consensus"
MODELS: tuple[str, ...] = (CONSENSUS, *ExpertName)
"""The main forecast first, then the experts it is made of."""

PICKS_PER_PRIZE = 5
_STORED_DECIMALS = 6
_CLOSE_FIRST_PRIZE_DIGITS = 3

type Picks = Mapping[str, Mapping[Prize, tuple[str, ...]]]


class Origin(StrEnum):
    LIVE = "live"
    """Published before the draw took place."""

    SIMULATED = "simulated"
    """Computed later by the blind simulation, from data older than the draw."""


@dataclass(frozen=True, slots=True)
class Forecast:
    """The numbers every model picked for one draw, the main forecast included."""

    target_date: date
    based_on: date
    origin: Origin
    published_at: datetime
    picks: Picks
    weights: Mapping[Prize, Mapping[str, float]]
    consensus: Mapping[Prize, DigitDistribution]

    @property
    def seal(self) -> str:
        """SHA-256 of the canonical content. Anyone can recompute it from the public API."""
        canonical = json.dumps(self.content(), sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(canonical.encode()).hexdigest()

    def content(self) -> dict[str, Any]:
        """The sealed part of the forecast in its stable JSON shape."""
        return {
            "target_date": self.target_date.isoformat(),
            "based_on": self.based_on.isoformat(),
            "picks": {
                model: {prize.value: list(numbers) for prize, numbers in prizes.items()}
                for model, prizes in self.picks.items()
            },
            "weights": {
                prize.value: {
                    str(name): round(weight, _STORED_DECIMALS) for name, weight in weights.items()
                }
                for prize, weights in self.weights.items()
            },
            "consensus": {
                prize.value: distribution.probabilities.round(_STORED_DECIMALS).tolist()
                for prize, distribution in self.consensus.items()
            },
        }


def compose_forecast(
    ensemble: Ensemble, *, target_date: date, based_on: date, origin: Origin, published_at: datetime
) -> Forecast:
    """Ask the ensemble about every prize of the next draw."""
    outlooks = {target: ensemble.outlook(target, target_date) for target in TARGETS}
    return Forecast(
        target_date=target_date,
        based_on=based_on,
        origin=origin,
        published_at=published_at,
        picks={
            model: {
                target: _pick(outlook, model, target, target_date)
                for target, outlook in outlooks.items()
            }
            for model in MODELS
        },
        weights={
            target: {str(name): weight for name, weight in outlook.weights.items()}
            for target, outlook in outlooks.items()
        },
        consensus={target: outlook.consensus for target, outlook in outlooks.items()},
    )


def _pick(outlook: Outlook, model: str, target: Prize, on: date) -> tuple[str, ...]:
    chosen = outlook.consensus if model == CONSENSUS else outlook.experts[ExpertName(model)]
    # The seed only orders numbers that a model finds equally likely.
    seed = on.toordinal() * len(TARGETS) + TARGETS.index(target)
    return tuple(number for number, _ in chosen.top(PICKS_PER_PRIZE, seed=seed))


class Outcome(StrEnum):
    HIT = "hit"
    CLOSE = "close"
    MISS = "miss"


def outcome(target: Prize, picks: Sequence[str], winners: Sequence[str]) -> Outcome:
    """Compare picks with the winning numbers.

    A close call has the right digits in another order. For the first prize it means at
    least three digits in place.
    """
    if set(picks) & set(winners):
        return Outcome.HIT
    pairs = [(pick, winner) for pick in picks for winner in winners]
    if target is Prize.FIRST:
        close = any(digits_in_place(*pair) >= _CLOSE_FIRST_PRIZE_DIGITS for pair in pairs)
    else:
        close = any(Counter(pick) == Counter(winner) for pick, winner in pairs)
    return Outcome.CLOSE if close else Outcome.MISS


def digits_in_place(pick: str, winner: str) -> int:
    return sum(a == b for a, b in zip(pick, winner, strict=True))


def chance_of_hit(target: Prize, picks: int, winners: int) -> float:
    """Probability that blind guessing with as many different picks hits at least once."""
    miss = 1 - Fraction(picks, DIGITS ** positions(target))
    return float(1 - miss**winners)


@dataclass(frozen=True, slots=True)
class HistoryEntry:
    """One draw on the timeline of a model."""

    held_on: date
    origin: Origin
    picks: tuple[str, ...]
    winners: tuple[str, ...]
    outcome: Outcome
    chance: float


def settling_draw(target_date: date, draws: Mapping[date, Draw]) -> Draw | None:
    """The draw a forecast was made for, even if it was moved by a few days at short notice."""
    shifts = range(SETTLEMENT_TOLERANCE_DAYS + 1)
    days = (target_date + timedelta(days=shift) for shift in shifts)
    return next((draws[day] for day in days if day in draws), None)


def track_record(
    forecasts: Sequence[Forecast], draws: Mapping[date, Draw], model: str, target: Prize
) -> list[HistoryEntry]:
    """How a model did on every draw it had a forecast for, oldest first."""
    entries = []
    for forecast in forecasts:
        draw = settling_draw(forecast.target_date, draws)
        if draw is None or not (winners := draw.sheet[target]):
            continue
        picks = forecast.picks[model][target]
        entries.append(
            HistoryEntry(
                held_on=draw.held_on,
                origin=forecast.origin,
                picks=picks,
                winners=winners,
                outcome=outcome(target, picks, winners),
                chance=chance_of_hit(target, len(picks), len(winners)),
            )
        )
    return entries
