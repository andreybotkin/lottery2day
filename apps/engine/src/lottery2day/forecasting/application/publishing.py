"""Publishing forecasts: once per draw and edition, for good."""

import logging
from collections.abc import Iterator, Mapping, Sequence
from datetime import date

from lottery2day.draws.domain.model import Draw, Verification
from lottery2day.draws.domain.ports import DrawRepository
from lottery2day.draws.domain.schedule import next_draw_date, scheduled_between
from lottery2day.forecasting.domain.editions import Edition
from lottery2day.forecasting.domain.forecast import Forecast, Origin, compose_forecast
from lottery2day.forecasting.domain.methods import CURRENT, RELEASED, Method
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.ports import (
    EditionRepository,
    ForecastRepository,
    TrainingRunRepository,
)
from lottery2day.shared.clock import BANGKOK, Clock

logger = logging.getLogger(__name__)

WARM_UP_DRAWS = 24
"""The blind simulation starts after one year of draws to learn from."""


class EnrolEditions:
    """Give a number to every model that takes over: a new method, or a promoted network."""

    def __init__(
        self,
        editions: EditionRepository,
        runs: TrainingRunRepository,
        foundations: Mapping[Method, DigitNet],
        clock: Clock,
    ) -> None:
        self._editions = editions
        self._runs = runs
        self._foundations = foundations
        self._clock = clock

    def execute(self) -> None:
        enrolled = self._editions.all()
        methods = {edition.method for edition in enrolled}
        newest = enrolled[-1].network if enrolled else None
        for method, released_at in RELEASED.items():
            if method not in methods:
                newest = self._foundations[method]
                self._editions.add(method, newest, released_at)
                logger.info("Enrolled the method %s", method)

        champion = self._runs.champion_network()
        if champion and newest and champion.fingerprint != newest.fingerprint:
            self._editions.add(CURRENT, champion, self._clock())
            logger.info("Enrolled the network %s", champion.fingerprint)


class PublishForecasts:
    """Let every edition forecast every draw, and publish the forecast of the newest one."""

    def __init__(
        self,
        draws: DrawRepository,
        editions: EditionRepository,
        published: ForecastRepository,
        clock: Clock,
    ) -> None:
        self._draws = draws
        self._editions = editions
        self._published = published
        self._clock = clock

    def execute(self) -> Edition | None:
        """Bring one edition up to date and return it, or nothing if none had work to do.

        The newest goes first, because the site waits for it. One at a time keeps the worker
        responsive, however many editions there will be.
        """
        editions = self._editions.all()
        target_date = self._target_date()
        for edition in reversed(editions):
            if self._bring_up_to_date(edition, target_date, is_newest=edition is editions[-1]):
                return edition
        return None

    def _bring_up_to_date(
        self, edition: Edition, target_date: date | None, *, is_newest: bool
    ) -> bool:
        record, worked = self._editions.record(edition.number), False
        if record.is_empty() and (simulated := self._simulate(edition)):
            record.add(simulated)
            logger.info("Edition %d simulated %d forecasts", edition.number, len(simulated))
            worked = True
        if target_date is None:
            return worked
        forecast = record.get(target_date)
        if forecast is None:
            forecast = self._forecast(edition, target_date)
            record.add([forecast])
            logger.info("Edition %d forecast %s", edition.number, target_date)
            worked = True
        if is_newest and self._published.get(target_date) is None:
            self._published.add([forecast])
            logger.info("Published the forecast for %s, seal %s", target_date, forecast.seal)
            worked = True
        return worked

    def _target_date(self) -> date | None:
        """The next draw, as soon as the previous result is reliable."""
        now = self._clock()
        target_date = next_draw_date(now)
        latest = self._draws.latest()
        if latest is None or scheduled_between(latest.held_on, target_date):
            return None
        is_draw_day = now.astimezone(BANGKOK).date() == latest.held_on
        if is_draw_day and latest.verification is not Verification.CONFIRMED:
            return None
        return target_date

    def _forecast(self, edition: Edition, target_date: date) -> Forecast:
        history = self._draws.history()
        ensemble = edition.ensemble()
        ensemble.live_through(history)
        return compose_forecast(
            ensemble,
            target_date=target_date,
            based_on=history[-1].held_on,
            origin=Origin.LIVE,
            published_at=self._clock(),
        )

    def _simulate(self, edition: Edition) -> Sequence[Forecast]:
        """Fill the past with the forecasts the edition would have made at the time.

        Its network learned from artificial lotteries only, so it has never seen these draws.
        """
        return list(self._replay(edition, self._draws.history()))

    def _replay(self, edition: Edition, history: Sequence[Draw]) -> Iterator[Forecast]:
        if len(history) <= WARM_UP_DRAWS:
            return
        ensemble = edition.ensemble()
        ensemble.live_through(history[:WARM_UP_DRAWS])
        previous = history[WARM_UP_DRAWS - 1]
        for draw in history[WARM_UP_DRAWS:]:
            yield compose_forecast(
                ensemble,
                target_date=draw.held_on,
                based_on=previous.held_on,
                origin=Origin.SIMULATED,
                published_at=self._clock(),
            )
            ensemble.live_through([draw])
            previous = draw
