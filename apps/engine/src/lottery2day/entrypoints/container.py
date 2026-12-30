"""Composition root: the one place where use cases meet their adapters."""

from functools import cached_property

import httpx
import numpy as np
from sqlalchemy import Engine

from lottery2day.draws.application.sync import SyncDraws
from lottery2day.draws.infrastructure.repository import SqlDrawRepository
from lottery2day.draws.infrastructure.sources.glo import GloSource
from lottery2day.draws.infrastructure.sources.http import build_client
from lottery2day.draws.infrastructure.sources.lottery_co_th import LotteryCoThSource
from lottery2day.draws.infrastructure.sources.sanook import SanookSource
from lottery2day.forecasting.application.publishing import PublishForecast, SimulateBlindly
from lottery2day.forecasting.application.training import TrainChallenger
from lottery2day.forecasting.domain.neural.network import DigitNet
from lottery2day.forecasting.infrastructure import weights
from lottery2day.forecasting.infrastructure.repository import (
    SqlForecastRepository,
    SqlTrainingRunRepository,
)
from lottery2day.journal.application.publishing import PublishArticles
from lottery2day.journal.infrastructure.repository import SqlArticleRepository
from lottery2day.platform.database import build_engine
from lottery2day.platform.settings import Settings
from lottery2day.shared.clock import Clock, system_clock
from lottery2day.usage.infrastructure.repository import SqlAssistantRequestLog


class Container:
    def __init__(self, settings: Settings, clock: Clock = system_clock) -> None:
        self.settings = settings
        self.clock = clock

    @cached_property
    def engine(self) -> Engine:
        return build_engine(str(self.settings.database_url))

    @cached_property
    def http(self) -> httpx.Client:
        return build_client()

    @cached_property
    def draws(self) -> SqlDrawRepository:
        return SqlDrawRepository(self.engine)

    @cached_property
    def forecasts(self) -> SqlForecastRepository:
        return SqlForecastRepository(self.engine)

    @cached_property
    def training_runs(self) -> SqlTrainingRunRepository:
        return SqlTrainingRunRepository(self.engine)

    @cached_property
    def articles(self) -> SqlArticleRepository:
        return SqlArticleRepository(self.engine)

    @cached_property
    def publish_articles(self) -> PublishArticles:
        return PublishArticles(self.articles)

    @cached_property
    def assistant_requests(self) -> SqlAssistantRequestLog:
        return SqlAssistantRequestLog(self.engine)

    @cached_property
    def sync_draws(self) -> SyncDraws:
        return SyncDraws(
            self.draws,
            leads=[GloSource(self.http), LotteryCoThSource(self.http)],
            witnesses=[SanookSource(self.http)],
        )

    @cached_property
    def foundation(self) -> DigitNet:
        return weights.load_foundation()

    @cached_property
    def publish_forecast(self) -> PublishForecast:
        return PublishForecast(
            self.draws, self.forecasts, self.training_runs, self.foundation, self.clock
        )

    @cached_property
    def simulate_blindly(self) -> SimulateBlindly:
        return SimulateBlindly(self.draws, self.forecasts, self.foundation, self.clock)

    @cached_property
    def train_challenger(self) -> TrainChallenger:
        return TrainChallenger(
            self.draws, self.training_runs, self.foundation, self.clock, np.random.default_rng()
        )
