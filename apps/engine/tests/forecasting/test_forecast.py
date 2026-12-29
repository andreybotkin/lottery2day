from collections.abc import Iterable, Sequence
from datetime import UTC, date, datetime

import pytest

from conftest import NOW, make_draw, random_history
from lottery2day.draws.domain.model import Draw, Prize, Verification
from lottery2day.forecasting.application.publishing import (
    WARM_UP_DRAWS,
    PublishForecast,
    SimulateBlindly,
)
from lottery2day.forecasting.domain.forecast import (
    CONSENSUS,
    MODELS,
    Forecast,
    Origin,
    Outcome,
    chance_of_hit,
    outcome,
    settling_draw,
    track_record,
)
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.neural.school import Architecture, newborn
from lottery2day.forecasting.domain.ports import TrainingRun


class Draws:
    def __init__(self, history: Sequence[Draw]) -> None:
        self._history = history

    def history(self) -> Sequence[Draw]:
        return self._history

    def latest(self) -> Draw | None:
        return self._history[-1]

    def get(self, held_on: date) -> Draw | None:
        raise NotImplementedError

    def page(self, *, limit: int, offset: int) -> tuple[Sequence[Draw], int]:
        raise NotImplementedError

    def save(self, draws: Sequence[Draw]) -> None:
        raise NotImplementedError


class Forecasts:
    def __init__(self) -> None:
        self._forecasts: dict[date, Forecast] = {}

    def all(self) -> Sequence[Forecast]:
        return list(self._forecasts.values())

    def get(self, target_date: date) -> Forecast | None:
        return self._forecasts.get(target_date)

    def add(self, forecasts: Iterable[Forecast]) -> None:
        for forecast in forecasts:
            self._forecasts.setdefault(forecast.target_date, forecast)


class NoRuns:
    def champion(self) -> TrainingRun | None:
        return None

    def champion_network(self) -> DigitNet | None:
        return None

    def recent(self, limit: int) -> Sequence[TrainingRun]:
        return []

    def count(self) -> int:
        return 0

    def add(self, run: TrainingRun, network: DigitNet) -> None:
        raise NotImplementedError


HISTORY = random_history(40)
NET = newborn(Architecture(hidden=8, blocks=1), seed=1)


def test_a_forecast_is_published_once() -> None:
    forecasts = Forecasts()
    publish = PublishForecast(Draws(HISTORY), forecasts, NoRuns(), NET, lambda: NOW)
    published = publish.execute()
    assert published is not None
    assert published.target_date == date(2027, 1, 2)
    assert published.based_on == date(2026, 12, 17)
    assert set(published.picks) == set(MODELS)
    assert publish.execute() is None
    assert forecasts.all() == [published]


def test_the_next_forecast_waits_for_the_result() -> None:
    after_sales_close = datetime(2027, 1, 2, 7, 30, tzinfo=UTC)
    publish = PublishForecast(Draws(HISTORY), Forecasts(), NoRuns(), NET, lambda: after_sales_close)
    assert publish.execute() is None


@pytest.mark.parametrize(
    ("verification", "is_published"),
    [(Verification.CONFIRMED, True), (Verification.SINGLE_SOURCE, False)],
)
def test_on_the_draw_day_the_result_must_be_confirmed(
    verification: Verification, is_published: bool
) -> None:
    result = make_draw(date(2027, 1, 2), verification=verification)
    evening = datetime(2027, 1, 2, 9, 0, tzinfo=UTC)
    publish = PublishForecast(
        Draws([*HISTORY, result]), Forecasts(), NoRuns(), NET, lambda: evening
    )
    assert (publish.execute() is not None) is is_published


def test_the_seal_covers_the_content() -> None:
    forecasts = Forecasts()
    SimulateBlindly(Draws(HISTORY), forecasts, NET, lambda: NOW).execute()
    seals = {forecast.seal for forecast in forecasts.all()}
    assert len(seals) == len(HISTORY) - WARM_UP_DRAWS


def test_the_simulation_is_blind() -> None:
    """A forecast is the same whatever happened in and after its draw."""

    def simulated(history: Sequence[Draw]) -> Sequence[Forecast]:
        forecasts = Forecasts()
        SimulateBlindly(Draws(history), forecasts, NET, lambda: NOW).execute()
        return forecasts.all()

    changed = [*HISTORY[:30], *(make_draw(draw.held_on) for draw in HISTORY[30:])]
    original, altered = simulated(HISTORY), simulated(changed)
    index = 30 - WARM_UP_DRAWS
    assert all(forecast.origin is Origin.SIMULATED for forecast in original)
    assert original[index].seal == altered[index].seal
    assert original[index + 1].seal != altered[index + 1].seal


@pytest.mark.parametrize(
    ("target", "picks", "winners", "expected"),
    [
        (Prize.LAST2, ["57", "12"], ["12"], Outcome.HIT),
        (Prize.LAST2, ["57"], ["75"], Outcome.CLOSE),
        (Prize.LAST2, ["57"], ["58"], Outcome.MISS),
        (Prize.LAST3, ["123"], ["999", "312"], Outcome.CLOSE),
        (Prize.FIRST, ["123456"], ["123999"], Outcome.CLOSE),
        (Prize.FIRST, ["123456"], ["654321"], Outcome.MISS),
    ],
)
def test_outcomes(target: Prize, picks: list[str], winners: list[str], expected: Outcome) -> None:
    assert outcome(target, picks, winners) is expected


def test_chance_of_hit() -> None:
    assert chance_of_hit(Prize.LAST2, picks=5, winners=1) == pytest.approx(0.05)
    assert chance_of_hit(Prize.LAST3, picks=5, winners=2) == pytest.approx(1 - 0.995**2)


def test_a_postponed_draw_settles_its_forecast() -> None:
    postponed = make_draw(date(2027, 2, 17))
    draws = {postponed.held_on: postponed}
    assert settling_draw(date(2027, 2, 16), draws) is postponed
    assert settling_draw(date(2027, 2, 1), draws) is None


def test_track_record_skips_draws_without_a_result() -> None:
    forecasts = Forecasts()
    SimulateBlindly(Draws(HISTORY), forecasts, NET, lambda: NOW).execute()
    draws = {draw.held_on: draw for draw in HISTORY[:-1]}
    record = track_record(forecasts.all(), draws, CONSENSUS, Prize.LAST2)
    assert len(record) == len(HISTORY) - WARM_UP_DRAWS - 1
