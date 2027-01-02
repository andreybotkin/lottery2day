"""The order of work in one cycle of the worker."""

from datetime import date, datetime, timedelta
from types import SimpleNamespace
from typing import Any, cast

import pytest

from conftest import NOW, make_draw
from lottery2day.draws.domain.model import Draw
from lottery2day.entrypoints.container import Container
from lottery2day.entrypoints.worker import Worker
from lottery2day.shared.clock import BANGKOK


def test_the_newest_model_is_enrolled_between_the_result_and_the_forecast() -> None:
    done: list[str] = []

    def step(name: str) -> Any:
        return SimpleNamespace(execute=lambda: done.append(name))

    container = SimpleNamespace(
        clock=lambda: NOW,
        sync_draws=step("sync"),
        enrol_editions=step("enrol"),
        publish_forecasts=step("publish"),
        train_challenger=step("train"),
        training_runs=SimpleNamespace(recent=lambda _limit: []),
        settings=SimpleNamespace(training_interval_hours=6),
    )
    Worker(cast(Container, container)).tick()
    assert done == ["sync", "enrol", "publish", "train"]


DRAW_AFTERNOON = datetime(2027, 1, 2, 15, 0, tzinfo=BANGKOK)


def work(start: datetime, minutes: int, latest: Draw) -> list[str]:
    """What the worker does in some minutes when the sources have nothing new."""
    done: list[str] = []
    now = start

    def step(name: str) -> Any:
        return SimpleNamespace(execute=lambda: done.append(name))

    container = SimpleNamespace(
        clock=lambda: now,
        draws=SimpleNamespace(latest=lambda: latest),
        sync_draws=step("sync"),
        enrol_editions=SimpleNamespace(execute=lambda: None),
        publish_forecasts=SimpleNamespace(execute=lambda: None),
        train_challenger=step("train"),
        training_runs=SimpleNamespace(recent=lambda _limit: []),
        settings=SimpleNamespace(training_interval_hours=6),
    )
    worker = Worker(cast(Container, container))
    for _ in range(minutes):
        worker.tick()
        now += timedelta(minutes=1)
    return done


@pytest.mark.parametrize(
    ("start", "looks"),
    [(DRAW_AFTERNOON, 20), (DRAW_AFTERNOON.replace(hour=19), 2)],
)
def test_the_worker_looks_often_and_does_not_train_while_people_wait(
    start: datetime, looks: int
) -> None:
    assert work(start, 20, make_draw(date(2026, 12, 17))) == ["sync"] * looks


def test_a_result_without_all_prizes_is_still_awaited() -> None:
    assert work(DRAW_AFTERNOON, 20, make_draw(date(2027, 1, 2))) == ["sync"] * 20


def test_other_days_are_quiet() -> None:
    done = work(DRAW_AFTERNOON - timedelta(days=1), 20, make_draw(date(2026, 12, 17)))
    assert done.count("sync") == 1
    assert "train" in done
