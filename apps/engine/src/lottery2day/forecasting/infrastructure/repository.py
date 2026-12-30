"""Forecasts and training runs in PostgreSQL."""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import asdict
from datetime import date
from typing import Any

import numpy as np
from sqlalchemy import ColumnElement, Engine, Row, Select, func, select
from sqlalchemy.dialects.postgresql import insert

from lottery2day.draws.domain.model import Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.evaluation import Skill
from lottery2day.forecasting.domain.forecast import Forecast, Origin
from lottery2day.forecasting.domain.neural.features import FEATURES
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.neural.school import Lesson, Verdict
from lottery2day.forecasting.domain.ports import TrainingRun
from lottery2day.forecasting.infrastructure import weights
from lottery2day.platform.database import forecasts, training_runs


class SqlForecastRepository:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def all(self) -> Sequence[Forecast]:
        with self._engine.connect() as connection:
            rows = connection.execute(select(forecasts).order_by(forecasts.c.target_date))
            return [_to_forecast(row) for row in rows]

    def get(self, target_date: date) -> Forecast | None:
        statement = select(forecasts).where(forecasts.c.target_date == target_date)
        with self._engine.connect() as connection:
            row = connection.execute(statement).one_or_none()
            return _to_forecast(row) if row else None

    def add(self, new: Iterable[Forecast]) -> None:
        rows = [
            {
                "target_date": forecast.target_date,
                "origin": forecast.origin.value,
                "published_at": forecast.published_at,
                "seal": forecast.seal,
                "content": forecast.content(),
            }
            for forecast in new
        ]
        if rows:
            with self._engine.begin() as connection:
                connection.execute(insert(forecasts).on_conflict_do_nothing(), rows)


class SqlTrainingRunRepository:
    _SUMMARY: tuple[ColumnElement[Any], ...] = (
        training_runs.c.finished_at,
        training_runs.c.verdict,
        training_runs.c.content,
    )

    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def champion(self) -> TrainingRun | None:
        with self._engine.connect() as connection:
            row = connection.execute(_of_champion(*self._SUMMARY)).one_or_none()
            return _to_run(row) if row else None

    def champion_network(self) -> DigitNet | None:
        with self._engine.connect() as connection:
            stored = connection.scalar(_of_champion(training_runs.c.network))
        network = weights.from_bytes(stored) if stored else None
        return network if network and network.features == FEATURES else None

    def recent(self, limit: int) -> Sequence[TrainingRun]:
        statement = select(*self._SUMMARY).order_by(training_runs.c.id.desc()).limit(limit)
        with self._engine.connect() as connection:
            return [_to_run(row) for row in connection.execute(statement)]

    def count(self) -> int:
        with self._engine.connect() as connection:
            return connection.scalar(select(func.count()).select_from(training_runs)) or 0

    def add(self, run: TrainingRun, network: DigitNet) -> None:
        content = {
            "history_end": run.history_end.isoformat(),
            "lesson": asdict(run.lesson),
            "against_chance": asdict(run.against_chance),
            "against_champion": asdict(run.against_champion),
        }
        is_champion = run.verdict is not Verdict.REJECTED
        with self._engine.begin() as connection:
            connection.execute(
                insert(training_runs).values(
                    finished_at=run.finished_at,
                    verdict=run.verdict.value,
                    content=content,
                    network=weights.to_bytes(network) if is_champion else None,
                )
            )


def _of_champion(*columns: ColumnElement[Any]) -> Select[Any]:
    return (
        select(*columns)
        .where(training_runs.c.verdict != Verdict.REJECTED.value)
        .order_by(training_runs.c.id.desc())
        .limit(1)
    )


def _to_forecast(row: Row[Any]) -> Forecast:
    content: Mapping[str, Any] = row.content
    return Forecast(
        target_date=row.target_date,
        based_on=date.fromisoformat(content["based_on"]),
        origin=Origin(row.origin),
        published_at=row.published_at,
        picks={
            model: {Prize(prize): tuple(numbers) for prize, numbers in prizes.items()}
            for model, prizes in content["picks"].items()
        },
        weights={Prize(prize): weights for prize, weights in content["weights"].items()},
        consensus={
            Prize(prize): DigitDistribution(np.asarray(rows))
            for prize, rows in content["consensus"].items()
        },
    )


def _to_run(row: Row[Any]) -> TrainingRun:
    return TrainingRun(
        finished_at=row.finished_at,
        history_end=date.fromisoformat(row.content["history_end"]),
        lesson=Lesson(**row.content["lesson"]),
        verdict=Verdict(row.verdict),
        against_chance=Skill(**row.content["against_chance"]),
        against_champion=Skill(**row.content["against_champion"]),
    )
