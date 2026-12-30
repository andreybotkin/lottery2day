"""What the forecasting context needs to remember."""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol

from lottery2day.forecasting.domain.editions import Edition
from lottery2day.forecasting.domain.evaluation import Skill
from lottery2day.forecasting.domain.forecast import Forecast
from lottery2day.forecasting.domain.methods import Method
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.neural.school import Lesson, Verdict


@dataclass(frozen=True, slots=True)
class TrainingRun:
    """One lesson of the neural network and how it was judged."""

    finished_at: datetime
    history_end: date
    lesson: Lesson
    verdict: Verdict
    against_chance: Skill
    """On recent real draws. It is reported and never used to choose a network."""

    against_champion: Skill
    """In an exam of artificial lotteries. This decides."""


class ForecastRepository(Protocol):
    """An append-only log of forecasts."""

    def all(self) -> Sequence[Forecast]:
        """Every forecast, oldest target first."""
        ...

    def get(self, target_date: date) -> Forecast | None: ...

    def is_empty(self) -> bool: ...

    def add(self, forecasts: Iterable[Forecast]) -> None:
        """Append forecasts. A draw that already has one keeps it."""
        ...


class EditionRepository(Protocol):
    """The archive of models. Editions are added and never changed or removed."""

    def all(self) -> Sequence[Edition]:
        """Every edition, oldest first."""
        ...

    def add(self, method: Method, network: DigitNet, released_at: datetime) -> None:
        """Give the next number to a model."""
        ...

    def record(self, number: int) -> ForecastRepository:
        """What one edition forecast, whether the site published it or not."""
        ...

    def progress(self) -> Mapping[int, int]:
        """How many forecasts each edition has made. Editions without any are left out."""
        ...

    def authors(self) -> Mapping[date, int]:
        """Which edition made each forecast that the site published live, by target date."""
        ...


class TrainingRunRepository(Protocol):
    def champion(self) -> TrainingRun | None: ...

    def champion_network(self) -> DigitNet | None:
        """The network that forecasts.

        There is none before the first training run, nor if the last champion was taught to read
        other features than the ones we compute today.
        """
        ...

    def recent(self, limit: int) -> Sequence[TrainingRun]: ...

    def count(self) -> int: ...

    def add(self, run: TrainingRun, network: DigitNet) -> None:
        """Record a run. The network is kept only if it became the champion."""
        ...
