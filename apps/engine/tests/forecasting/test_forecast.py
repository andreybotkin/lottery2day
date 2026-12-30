from collections.abc import Iterable, Mapping, Sequence
from datetime import UTC, date, datetime

import pytest

from conftest import NOW, make_draw, random_history
from lottery2day.draws.domain.model import Draw, Prize, Verification
from lottery2day.forecasting.application.publishing import (
    WARM_UP_DRAWS,
    EnrolEditions,
    PublishForecasts,
)
from lottery2day.forecasting.domain.editions import Edition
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
from lottery2day.forecasting.domain.methods import CURRENT, Method
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.ports import TrainingRun
from lottery2day.forecasting.infrastructure.weights import load_foundation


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

    def is_empty(self) -> bool:
        return not self._forecasts

    def add(self, forecasts: Iterable[Forecast]) -> None:
        for forecast in forecasts:
            self._forecasts.setdefault(forecast.target_date, forecast)


class Editions:
    """The archive, with the given methods already enrolled."""

    def __init__(self, *methods: Method) -> None:
        self._editions: list[Edition] = []
        self._records: dict[int, Forecasts] = {}
        for method in methods:
            self.add(method, load_foundation(method), NOW)

    def all(self) -> Sequence[Edition]:
        return self._editions

    def add(self, method: Method, network: DigitNet, released_at: datetime) -> None:
        self._editions.append(Edition(len(self._editions) + 1, method, network, released_at))

    def record(self, number: int) -> Forecasts:
        return self._records.setdefault(number, Forecasts())

    def progress(self) -> Mapping[int, int]:
        raise NotImplementedError

    def authors(self) -> Mapping[date, int]:
        raise NotImplementedError


class Runs:
    def __init__(self, champion: DigitNet | None = None) -> None:
        self._champion = champion

    def champion(self) -> TrainingRun | None:
        raise NotImplementedError

    def champion_network(self) -> DigitNet | None:
        return self._champion

    def recent(self, limit: int) -> Sequence[TrainingRun]:
        raise NotImplementedError

    def count(self) -> int:
        raise NotImplementedError

    def add(self, run: TrainingRun, network: DigitNet) -> None:
        raise NotImplementedError


HISTORY = random_history(40)


def simulated(history: Sequence[Draw] = HISTORY) -> Sequence[Forecast]:
    """The blind simulation of the current method."""
    editions = Editions(CURRENT)
    PublishForecasts(Draws(history), editions, Forecasts(), lambda: NOW).execute()
    return [it for it in editions.record(1).all() if it.origin is Origin.SIMULATED]


def test_a_forecast_is_published_once() -> None:
    editions, published = Editions(CURRENT), Forecasts()
    publish = PublishForecasts(Draws(HISTORY), editions, published, lambda: NOW)
    assert publish.execute() is not None
    (forecast,) = published.all()
    assert forecast.target_date == date(2027, 1, 2)
    assert forecast.based_on == date(2026, 12, 17)
    assert set(forecast.picks) == set(MODELS)
    assert publish.execute() is None
    assert published.all() == [forecast]


def test_every_edition_forecasts_but_only_the_newest_is_published() -> None:
    editions, published = Editions(Method.VOTE, Method.SUM), Forecasts()
    publish = PublishForecasts(Draws(HISTORY), editions, published, lambda: NOW)
    worked_for = [edition.number for edition in iter(publish.execute, None) if edition]
    assert worked_for == [2, 1]
    old, new = (editions.record(number).get(date(2027, 1, 2)) for number in (1, 2))
    assert old is not None
    assert old != new
    assert published.all() == [new]


def test_an_edition_that_comes_out_after_the_seal_forecasts_only_for_itself() -> None:
    editions, published = Editions(Method.VOTE), Forecasts()
    publish = PublishForecasts(Draws(HISTORY), editions, published, lambda: NOW)
    publish.execute()
    sealed = published.all()
    editions.add(Method.SUM, load_foundation(Method.SUM), NOW)
    publish.execute()
    assert editions.record(2).get(date(2027, 1, 2)) is not None
    assert published.all() == sealed


def test_the_newest_model_takes_over_with_the_next_draw() -> None:
    """A network promoted between two draws makes the very next forecast of the site."""
    editions, published = Editions(), Forecasts()
    foundations = {method: load_foundation(method) for method in Method}

    def tick(history: Sequence[Draw], now: datetime, champion: DigitNet | None = None) -> None:
        EnrolEditions(editions, Runs(champion), foundations, lambda: now).execute()
        PublishForecasts(Draws(history), editions, published, lambda: now).execute()

    tick(HISTORY, NOW)
    first = published.get(date(2027, 1, 2))
    promoted = load_foundation()
    promoted.parameters["O"] *= 0.5
    evening = datetime(2027, 1, 2, 9, 0, tzinfo=UTC)
    tick([*HISTORY, make_draw(date(2027, 1, 2))], evening, promoted)

    before, after = published.all()
    assert before == first == editions.record(2).get(before.target_date)
    assert after.based_on == date(2027, 1, 2)
    assert after == editions.record(3).get(after.target_date)
    assert editions.all()[-1].network.fingerprint == promoted.fingerprint


def test_every_model_that_takes_over_is_enrolled_once() -> None:
    editions, foundations = Editions(), {method: load_foundation(method) for method in Method}
    for _ in range(2):
        EnrolEditions(editions, Runs(), foundations, lambda: NOW).execute()
    assert [edition.method for edition in editions.all()] == [Method.VOTE, Method.SUM]

    promoted = load_foundation()
    promoted.parameters["O"] *= 0.5
    for _ in range(2):
        EnrolEditions(editions, Runs(promoted), foundations, lambda: NOW).execute()
    assert len(editions.all()) == 3
    assert editions.all()[-1].network.fingerprint == promoted.fingerprint


def test_the_next_forecast_waits_for_the_result() -> None:
    after_sales_close = datetime(2027, 1, 2, 7, 30, tzinfo=UTC)
    published = Forecasts()
    PublishForecasts(
        Draws(HISTORY), Editions(CURRENT), published, lambda: after_sales_close
    ).execute()
    assert published.is_empty()


@pytest.mark.parametrize(
    ("verification", "is_published"),
    [(Verification.CONFIRMED, True), (Verification.SINGLE_SOURCE, False)],
)
def test_on_the_draw_day_the_result_must_be_confirmed(
    verification: Verification, is_published: bool
) -> None:
    result = make_draw(date(2027, 1, 2), verification=verification)
    evening = datetime(2027, 1, 2, 9, 0, tzinfo=UTC)
    published = Forecasts()
    PublishForecasts(
        Draws([*HISTORY, result]), Editions(CURRENT), published, lambda: evening
    ).execute()
    assert published.is_empty() is not is_published


def test_the_seal_covers_the_content() -> None:
    seals = {forecast.seal for forecast in simulated()}
    assert len(seals) == len(HISTORY) - WARM_UP_DRAWS


def test_the_simulation_is_blind() -> None:
    """A forecast is the same whatever happened in and after its draw."""
    changed = [*HISTORY[:30], *(make_draw(draw.held_on) for draw in HISTORY[30:])]
    original, altered = simulated(), simulated(changed)
    index = 30 - WARM_UP_DRAWS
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
    assert chance_of_hit(Prize.LAST2, picks=5, winners=1) == 0.05
    assert chance_of_hit(Prize.LAST3, picks=5, winners=2) == pytest.approx(1 - 0.995**2)


def test_a_postponed_draw_settles_its_forecast() -> None:
    postponed = make_draw(date(2027, 2, 17))
    draws = {postponed.held_on: postponed}
    assert settling_draw(date(2027, 2, 16), draws) is postponed
    assert settling_draw(date(2027, 2, 1), draws) is None


def test_track_record_skips_draws_without_a_result() -> None:
    draws = {draw.held_on: draw for draw in HISTORY[:-1]}
    record = track_record(simulated(), draws, CONSENSUS, Prize.LAST2)
    assert len(record) == len(HISTORY) - WARM_UP_DRAWS - 1
