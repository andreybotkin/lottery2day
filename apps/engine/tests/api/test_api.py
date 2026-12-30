"""The API and the worker against a real PostgreSQL database."""

import hashlib
import json
from collections.abc import Iterator
from dataclasses import replace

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
from lottery2day.forecasting.infrastructure.weights import load_foundation
from lottery2day.journal.domain.model import Locale
from lottery2day.journal.infrastructure import files
from lottery2day.platform.settings import Settings

pytestmark = pytest.mark.database


@pytest.fixture(scope="module")
def container(database: Engine) -> Iterator[Container]:
    url = database.url.render_as_string(hide_password=False)
    container = Container(Settings(database_url=url), clock=lambda: NOW)  # type: ignore[arg-type]
    container.draws.save(dataset.read(DATASET)[-60:])
    container.enrol_editions.execute()
    while container.publish_forecasts.execute():
        pass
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
    [
        "UPDATE forecasts SET seal = 'x'",
        "DELETE FROM forecasts",
        "TRUNCATE forecasts",
        "UPDATE edition_forecasts SET seal = 'x'",
        "UPDATE editions SET method = 'x'",
    ],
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


def test_every_edition_keeps_a_record_of_its_own(api: TestClient) -> None:
    newest, oldest = api.get("/api/v1/editions").json()
    assert (newest["number"], newest["method"], newest["status"]) == (2, "sum", "in_service")
    assert (oldest["number"], oldest["method"], oldest["status"]) == (1, "vote", "archived")
    assert (newest["published"], oldest["published"]) == (["2027-01-02"], [])
    assert oldest["results"]["last2"]["simulated"]["draws"] == 36
    assert api.get("/api/v1/editions/1").json() == oldest
    assert api.get("/api/v1/editions/3").status_code == 404


def test_the_site_speaks_for_the_edition_in_service(api: TestClient) -> None:
    def ask(path: str, edition: int | None = None) -> dict[str, object]:
        found = api.get(f"/api/v1/{path}", params={"edition": edition} if edition else {})
        assert found.status_code == 200
        body: dict[str, object] = found.json()
        return body

    assert ask("forecasts/current")["edition"] == 2
    for path in ("models/consensus/history/last2", "models/last2", "edge", "forecasts/2027-01-02"):
        assert ask(path) == ask(path, 2)
        assert ask(path) != ask(path, 1)
    assert api.get("/api/v1/edge", params={"edition": 9}).status_code == 404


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


def test_requests_of_assistants_are_logged(container: Container, api: TestClient) -> None:
    fortune = {
        "method": "tools/call",
        "tool": "read_tarot",
        "arguments": {"language": "ru"},
        "outcome": "ok",
        "duration_ms": 12,
        "agent": "openai-mcp/1.0.0",
    }
    greeting = {
        "method": "initialize",
        "outcome": "ok",
        "duration_ms": 3,
        "client": "claude-ai/0.1.0",
    }
    report = {"requests": [fortune, greeting]}
    assert api.post("/internal/assistant-requests", json=report).status_code == 204
    with container.engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM assistant_requests ORDER BY id")).all()
    assert [(row.tool, row.arguments) for row in rows] == [
        ("read_tarot", {"language": "ru"}),
        (None, {}),
    ]
    assert rows[1].client == "claude-ai/0.1.0"
    assert rows[0].requested_at is not None


def test_the_public_api_does_not_mention_the_log(api: TestClient) -> None:
    assert "assistant-requests" not in api.get("/api/openapi.json").text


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


def test_a_promoted_network_becomes_an_edition_without_touching_the_forecast(
    container: Container,
) -> None:
    published = container.forecasts.all()
    champion = container.training_runs.champion()
    assert champion is not None
    promoted = load_foundation()
    promoted.parameters["O"] *= 0.5
    container.training_runs.add(replace(champion, verdict=Verdict.PROMOTED), promoted)
    for _ in range(2):
        container.enrol_editions.execute()
        container.publish_forecasts.execute()
    assert container.editions.progress() == {1: 37, 2: 37, 3: 37}
    assert container.editions.authors() == {published[-1].target_date: 2}
    assert [it.seal for it in container.forecasts.all()] == [it.seal for it in published]
    newest, before, _ = TestClient(create_app(container)).get("/api/v1/editions").json()
    assert (newest["status"], newest["refines"]) == ("next", 2)
    assert before["status"] == "in_service"


def test_health(api: TestClient) -> None:
    assert api.get("/health/ready").json() == {"status": "ok"}
