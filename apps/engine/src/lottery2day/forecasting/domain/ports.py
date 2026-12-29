"""What the forecasting context needs to remember."""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol

from lottery2day.forecasting.domain.evaluation import Skill
from lottery2day.forecasting.domain.forecast import Forecast
from lottery2day.forecasting.domain.neural.expert import NeuralConfig
from lottery2day.forecasting.domain.tuning import Verdict


@dataclass(frozen=True, slots=True)
class TrainingRun:
    """One background experiment with the neural expert."""

    finished_at: datetime
    history_end: date
    config: NeuralConfig
    verdict: Verdict
    against_chance: Skill
    against_champion: Skill


class ForecastRepository(Protocol):
    """An append-only log of forecasts."""

    def all(self) -> Sequence[Forecast]:
        """Every forecast, oldest target first."""
        ...

    def get(self, target_date: date) -> Forecast | None: ...

    def add(self, forecasts: Iterable[Forecast]) -> None:
        """Append forecasts. A draw that already has one keeps it."""
        ...


class TrainingRunRepository(Protocol):
    def champion(self) -> TrainingRun | None: ...

    def recent(self, limit: int) -> Sequence[TrainingRun]: ...

    def count(self) -> int: ...

    def add(self, run: TrainingRun) -> None: ...
