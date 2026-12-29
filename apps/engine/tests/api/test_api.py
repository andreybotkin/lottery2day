"""The API and the worker against a real PostgreSQL database."""

import hashlib
import json
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from conftest import DATASET, NOW
from lottery2day.draws.infrastructure import dataset
from lottery2day.entrypoints.api.app import create_app
from lottery2day.entrypoints.container import Container
from lottery2day.platform.settings import Settings

pytestmark = pytest.mark.database


@pytest.fixture(scope="module")
def container(database: Engine) -> Iterator[Container]:
    url = database.url.render_as_string(hide_password=False)
    container = Container(Settings(database_url=url), clock=lambda: NOW)  # type: ignore[arg-type]
    container.draws.save(dataset.read(DATASET)[-60:])
    container.simulate_blindly.execute()
    assert container.publish_forecast.execute() is not None
    container.train_challenger.execute()
    yield container
    container.engine.dispose()


@pytest.fixture(scope="module")
def api(container: Container) -> TestClient:
    return TestClient(create_app(container))


def test_current_forecast_is_sealed(api: TestClient) -> None:
    forecast = api.get("/api/v1/forecasts/current").json()
    assert forecast["target_date"] == "2027-01-02"
    sealed = {
        key: forecast[key] for key in ("target_date", "based_on", "picks", "weights", "consensus")
    }
    canonical = json.dumps(sealed, sort_keys=True, separators=(",", ":"))
    assert hashlib.sha256(canonical.encode()).hexdigest() == forecast["seal"]


@pytest.mark.parametrize(
    "statement",
    ["UPDATE forecasts SET seal = 'x'", "DELETE FROM forecasts", "TRUNCATE forecasts"],
)
def test_the_database_refuses_to_change_forecasts(container: Container, statement: str) -> None:
    with (
        pytest.raises(DBAPIError, match="sealed"),
        container.engine.begin() as connection,
    ):
        connection.execute(text(statement))


def test_draws(api: TestClient) -> None:
    page = api.get("/api/v1/draws", params={"limit": 2}).json()
    assert page["total"] == 60
    assert page["items"][0]["prizes"]["first"] == ["605203"]
    assert api.get("/api/v1/draws/2026-12-17").json() == page["items"][0]
    assert api.get("/api/v1/draws/2026-12-18").status_code == 404


def test_number_checker(api: TestClient) -> None:
    result = api.get("/api/v1/numbers/605203/wins").json()
    assert "first" in result["wins"][0]["prizes"]
    assert api.get("/api/v1/numbers/12/wins").status_code == 422


def test_model_history_and_comparison(api: TestClient) -> None:
    history = api.get("/api/v1/models/hot/history/last2").json()
    assert history["simulated"]["draws"] == len(history["entries"]) == 36
    assert history["live"]["draws"] == 0
    assert history["simulated"]["expected_hits"] == pytest.approx(1.8)
    board = api.get("/api/v1/models/last2").json()
    assert len(board["models"]) == 8
    assert len(board["weights"]) == 37
    assert api.get("/api/v1/models/psychic/history/last2").status_code == 422


def test_statistics_and_training(api: TestClient) -> None:
    statistics = api.get("/api/v1/statistics").json()
    assert sum(statistics["frequencies"]["last2"][0]) == 60
    assert len(statistics["audit"]) == 28
    assert api.get("/api/v1/training").json()["champion"]["verdict"] == "founding"


@pytest.mark.parametrize(
    "question",
    [
        {"kind": "lucky_number", "number": 9},
        {"kind": "birthday", "born_on": "1990-12-05"},
        {"kind": "dream", "symbols": ["snake", "gold"]},
        {"kind": "tarot"},
        {"kind": "dice"},
        {"kind": "siam_si"},
    ],
)
def test_every_oracle_gives_a_number(api: TestClient, question: dict[str, object]) -> None:
    reading = api.post("/api/v1/oracles", json=question).json()
    assert len(reading["number"]) == 6
    assert reading["steps"]


def test_health(api: TestClient) -> None:
    assert api.get("/health/ready").json() == {"status": "ok"}
