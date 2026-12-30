"""Old methods must keep giving the forecasts they once gave, whatever happens around them."""

import json
from datetime import date
from pathlib import Path

import numpy as np
import pytest

from conftest import DATASET, NOW, random_history
from lottery2day.draws.infrastructure import dataset
from lottery2day.forecasting.domain.editions import Edition, record_in_service
from lottery2day.forecasting.domain.forecast import Forecast, Origin, compose_forecast
from lottery2day.forecasting.domain.methods import CURRENT, RELEASED, Method, assemble
from lottery2day.forecasting.infrastructure.weights import load_foundation

GIVEN = json.loads(Path(__file__).with_name("given_forecasts.json").read_text(encoding="utf-8"))
"""What each method said about the draw of 2 January 2027 on its first day."""


@pytest.mark.parametrize("method", Method)
def test_a_method_repeats_the_forecast_it_once_gave(method: Method) -> None:
    """The seal itself depends on the processor in the last decimal, the forecast does not."""
    history = [it for it in dataset.read(DATASET) if it.held_on <= date(2026, 12, 17)]
    ensemble = assemble(method, load_foundation(method))
    ensemble.live_through(history)
    content = compose_forecast(
        ensemble,
        target_date=date(2027, 1, 2),
        based_on=history[-1].held_on,
        origin=Origin.LIVE,
        published_at=NOW,
    ).content()
    given = GIVEN[method]
    assert content["picks"] == given["picks"]
    for prize, rows in given["consensus"].items():
        assert np.allclose(content["consensus"][prize], rows, rtol=0, atol=5e-6)
    for prize, weights in given["weights"].items():
        assert content["weights"][prize] == pytest.approx(weights, abs=5e-6)


def test_the_current_method_is_the_latest_release() -> None:
    assert set(RELEASED) == set(Method)
    assert RELEASED[CURRENT] == max(RELEASED.values())


@pytest.mark.parametrize("method", Method)
def test_shares_of_the_final_say_sum_to_one(method: Method) -> None:
    ensemble = assemble(method, load_foundation(method))
    ensemble.live_through(random_history(30))
    for outlook in ensemble.outlooks(date(2027, 1, 2)).values():
        assert sum(outlook.weights.values()) == pytest.approx(1.0)


def test_live_forecasts_stay_when_another_edition_takes_over() -> None:
    days = [draw.held_on for draw in random_history(6)]

    def forecast(day: date, origin: Origin) -> Forecast:
        return Forecast(day, day, origin, NOW, {}, {}, {})

    published = [forecast(day, Origin.LIVE) for day in days[3:5]]
    simulated = [forecast(day, Origin.SIMULATED) for day in days[:5]]
    record = record_in_service(published, simulated)
    assert [it.target_date for it in record] == days[:5]
    assert [it.origin for it in record] == [*[Origin.SIMULATED] * 3, *[Origin.LIVE] * 2]
    assert record_in_service([], simulated) == simulated


def test_an_edition_starts_without_any_memory() -> None:
    edition = Edition(1, Method.VOTE, load_foundation(Method.VOTE), NOW)
    edition.ensemble().live_through(random_history(5))
    for outlook in edition.ensemble().outlooks(date(2027, 1, 2)).values():
        assert np.allclose(outlook.consensus.probabilities, 0.1, atol=0.01)
