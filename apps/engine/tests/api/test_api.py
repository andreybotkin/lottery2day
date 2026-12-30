"""The API and the worker against a real PostgreSQL database."""

import hashlib
import json
from collections.abc import Iterator

import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from conftest import DATASET, ENGINE_ROOT, NOW
from lottery2day.draws.infrastructure import dataset
from lottery2day.entrypoints.api.app import create_app
from lottery2day.entrypoints.container import Container
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.neural.school import Verdict
from lottery2day.journal.domain.model import Locale
from lottery2day.journal.infrastructure import files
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


def test_draw_dates_start_with_the_latest(api: TestClient) -> None:
    dates = api.get("/api/v1/draw-dates").json()
    assert len(dates) == 60
    assert dates[0] == "2026-12-17"
    assert dates == sorted(dates, reverse=True)


def test_winning_numbers_cover_the_whole_history(api: TestClient) -> None:
    draws = api.get("/api/v1/winning-numbers").json()
    assert len(draws) == 60
    assert draws[0]["held_on"] == "2026-12-17"
    assert draws[0]["prizes"]["first"] == ["605203"]


def test_model_history_and_comparison(api: TestClient) -> None:
    history = api.get("/api/v1/models/hot/history/last2").json()
    assert history["simulated"]["draws"] == len(history["entries"]) == 36
    assert history["live"]["draws"] == 0
    assert history["simulated"]["expected_hits"] == 1.8
    board = api.get("/api/v1/models/last2").json()
    assert len(board["models"]) == 8
    assert len(board["weights"]) == 37
    assert api.get("/api/v1/models/psychic/history/last2").status_code == 422


def test_edge_keeps_live_and_simulated_forecasts_apart(api: TestClient) -> None:
    edge = api.get("/api/v1/edge").json()
    assert len(edge["simulated"]) == 36
    assert edge["simulated"][-1]["held_on"] == "2026-12-17"
    assert edge["live"] == []


def test_articles_are_published_and_replaced(container: Container, api: TestClient) -> None:
    folder = ENGINE_ROOT.parents[1] / "data" / "journal"
    article = files.read_all(folder)[0]
    container.publish_articles.execute([article, article])
    (listed,) = api.get("/api/v1/articles", params={"locale": "th"}).json()
    assert listed["title"] == article.texts[Locale.THAI].title
    assert "body" not in listed
    found = api.get(f"/api/v1/articles/{article.slug}").json()
    assert found["body"] == article.texts[Locale.ENGLISH].body
    assert api.get("/api/v1/articles/unknown").status_code == 404


def test_statistics_and_training(api: TestClient) -> None:
    statistics = api.get("/api/v1/statistics").json()
    assert sum(statistics["frequencies"]["last2"][0]) == 60
    assert len(statistics["audit"]) == 28
    assert api.get("/api/v1/training").json()["champion"]["verdict"] == "founding"


def test_a_champion_that_reads_other_features_is_retired(container: Container) -> None:
    runs = container.training_runs
    champion = runs.champion()
    assert champion is not None
    outdated = DigitNet.untrained(features=3, hidden=4, blocks=1, rng=np.random.default_rng(0))
    runs.add(champion, outdated)
    assert runs.champion_network() is None
    assert container.train_challenger.execute().verdict is Verdict.FOUNDING
    assert runs.champion_network() is not None


def test_health(api: TestClient) -> None:
    assert api.get("/health/ready").json() == {"status": "ok"}
