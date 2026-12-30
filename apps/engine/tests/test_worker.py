"""The order of work in one cycle of the worker."""

from types import SimpleNamespace
from typing import Any, cast

from conftest import NOW
from lottery2day.entrypoints.container import Container
from lottery2day.entrypoints.worker import Worker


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
