"""Publishing forecasts: once per draw, for good."""

import logging
from collections.abc import Iterator, Sequence

from lottery2day.draws.domain.model import Draw, Verification
from lottery2day.draws.domain.ports import DrawRepository
from lottery2day.draws.domain.schedule import next_draw_date, scheduled_between
from lottery2day.forecasting.domain.evaluation import Ensemble, build_experts
from lottery2day.forecasting.domain.forecast import Forecast, Origin, compose_forecast
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.domain.ports import ForecastRepository, TrainingRunRepository
from lottery2day.shared.clock import BANGKOK, Clock

logger = logging.getLogger(__name__)

WARM_UP_DRAWS = 24
"""The blind simulation starts after one year of draws to learn from."""


class PublishForecast:
    """Seal the forecast for the next draw as soon as the previous result is reliable."""

    def __init__(
        self,
        draws: DrawRepository,
        forecasts: ForecastRepository,
        runs: TrainingRunRepository,
        foundation: DigitNet,
        clock: Clock,
    ) -> None:
        self._draws = draws
        self._forecasts = forecasts
        self._runs = runs
        self._foundation = foundation
        self._clock = clock

    def execute(self) -> Forecast | None:
        now = self._clock()
        target_date = next_draw_date(now)
        latest = self._draws.latest()
        if latest is None or self._forecasts.get(target_date) is not None:
            return None
        if scheduled_between(latest.held_on, target_date):
            logger.info("Waiting for the result of the draw before %s", target_date)
            return None
        is_draw_day = now.astimezone(BANGKOK).date() == latest.held_on
        if is_draw_day and latest.verification is not Verification.CONFIRMED:
            logger.info("Waiting for a second source for the draw of %s", latest.held_on)
            return None

        ensemble = Ensemble(build_experts(self._runs.champion_network() or self._foundation))
        ensemble.live_through(self._draws.history())
        forecast = compose_forecast(
            ensemble,
            target_date=target_date,
            based_on=latest.held_on,
            origin=Origin.LIVE,
            published_at=now,
        )
        self._forecasts.add([forecast])
        logger.info("Published the forecast for %s, seal %s", target_date, forecast.seal)
        return forecast


class SimulateBlindly:
    """Fill the past with the forecasts the engine would have published at the time.

    The network learned from artificial lotteries only, so it has never seen these draws.
    """

    def __init__(
        self,
        draws: DrawRepository,
        forecasts: ForecastRepository,
        foundation: DigitNet,
        clock: Clock,
    ) -> None:
        self._draws = draws
        self._forecasts = forecasts
        self._foundation = foundation
        self._clock = clock

    def execute(self) -> int:
        """Return the number of simulated forecasts, zero if the past is already covered."""
        if self._forecasts.all():
            return 0
        simulated = list(self._replay(self._draws.history()))
        self._forecasts.add(simulated)
        logger.info("Simulated %d past forecasts", len(simulated))
        return len(simulated)

    def _replay(self, history: Sequence[Draw]) -> Iterator[Forecast]:
        ensemble = Ensemble(build_experts(self._foundation))
        ensemble.live_through(history[:WARM_UP_DRAWS])
        previous = history[:WARM_UP_DRAWS][-1]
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
