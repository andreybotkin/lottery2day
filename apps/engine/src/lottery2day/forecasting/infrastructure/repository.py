"""Forecasts, editions and training runs in PostgreSQL."""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import asdict
from datetime import date, datetime
from typing import Any

import numpy as np
from sqlalchemy import ColumnElement, Engine, Row, Select, func, literal, select, true
from sqlalchemy.dialects.postgresql import insert

from lottery2day.draws.domain.model import Prize
from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.forecasting.domain.editions import Edition
from lottery2day.forecasting.domain.evaluation import Skill
from lottery2day.forecasting.domain.forecast import Forecast, Origin
from lottery2day.forecasting.domain.methods import Method
from lottery2day.forecasting.domain.neural.features import FEATURES
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.neural.school import Lesson, Verdict
from lottery2day.forecasting.domain.ports import TrainingRun
from lottery2day.forecasting.infrastructure import weights
from lottery2day.platform.database import edition_forecasts, editions, forecasts, training_runs


class SqlForecastRepository:
    """What the site published or, given an edition, what that edition forecast."""

    def __init__(self, engine: Engine, edition: int | None = None) -> None:
        self._engine = engine
        self._table = forecasts if edition is None else edition_forecasts
        self._owner = {} if edition is None else {"edition": edition}
        self._owned = true() if edition is None else edition_forecasts.c.edition == edition

    def all(self) -> Sequence[Forecast]:
        table = self._table
        statement = select(table).where(self._owned).order_by(table.c.target_date)
        with self._engine.connect() as connection:
            return [_to_forecast(row) for row in connection.execute(statement)]

    def is_empty(self) -> bool:
        statement = select(literal(1)).select_from(self._table).where(self._owned).limit(1)
        with self._engine.connect() as connection:
            return connection.scalar(statement) is None

    def get(self, target_date: date) -> Forecast | None:
        table = self._table
        statement = select(table).where(self._owned, table.c.target_date == target_date)
        with self._engine.connect() as connection:
            row = connection.execute(statement).one_or_none()
            return _to_forecast(row) if row else None

    def add(self, new: Iterable[Forecast]) -> None:
        rows = [
            {
                **self._owner,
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
                connection.execute(insert(self._table).on_conflict_do_nothing(), rows)


class SqlEditionRepository:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def all(self) -> Sequence[Edition]:
        with self._engine.connect() as connection:
            rows = connection.execute(select(editions).order_by(editions.c.number))
            return [
                Edition(
                    row.number, Method(row.method), weights.from_bytes(row.network), row.released_at
                )
                for row in rows
            ]

    def add(self, method: Method, network: DigitNet, released_at: datetime) -> None:
        following = select(func.coalesce(func.max(editions.c.number), 0) + 1).scalar_subquery()
        with self._engine.begin() as connection:
            connection.execute(
                insert(editions).values(
                    number=following,
                    method=method.value,
                    network=weights.to_bytes(network),
                    released_at=released_at,
                )
            )

    def record(self, number: int) -> SqlForecastRepository:
        return SqlForecastRepository(self._engine, number)

    def progress(self) -> Mapping[int, int]:
        edition = edition_forecasts.c.edition
        statement = select(edition, func.count().label("made")).group_by(edition).order_by(edition)
        with self._engine.connect() as connection:
            return {row.edition: row.made for row in connection.execute(statement)}

    def authors(self) -> Mapping[date, int]:
        """An edition is the author of a forecast if its own forecast carries the same seal."""
        same = (edition_forecasts.c.target_date == forecasts.c.target_date) & (
            edition_forecasts.c.seal == forecasts.c.seal
        )
        statement = (
            select(forecasts.c.target_date, func.min(edition_forecasts.c.edition).label("author"))
            .join(edition_forecasts, same)
            .where(forecasts.c.origin == Origin.LIVE.value)
            .group_by(forecasts.c.target_date)
        )
        with self._engine.connect() as connection:
            return {row.target_date: row.author for row in connection.execute(statement)}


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
