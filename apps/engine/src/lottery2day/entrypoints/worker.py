"""The background worker: follows the draws, publishes forecasts and keeps training."""

import logging
import signal
import threading
from datetime import datetime, timedelta
from pathlib import Path

from lottery2day.draws.domain.schedule import is_result_window
from lottery2day.draws.infrastructure import dataset
from lottery2day.entrypoints.container import Container
from lottery2day.shared.clock import BANGKOK

logger = logging.getLogger(__name__)

_TICK_SECONDS = 30.0
_SYNC_ON_DRAW_AFTERNOON = timedelta(minutes=10)
_SYNC_OTHERWISE = timedelta(hours=8)
_HEARTBEAT = Path("/tmp/worker-heartbeat")  # noqa: S108 - read by the liveness probe


class Worker:
    def __init__(self, container: Container) -> None:
        self._container = container
        self._stopping = threading.Event()
        self._last_sync: datetime | None = None

    def run(self) -> None:
        for name in (signal.SIGTERM, signal.SIGINT):
            signal.signal(name, lambda *_: self._stopping.set())
        self._prepare()
        logger.info("Worker started")
        while not self._stopping.is_set():
            try:
                self.tick()
            except Exception:
                # A broken cycle must not stop the ones after it; the next tick retries.
                logger.exception("A worker cycle failed")
            _HEARTBEAT.touch()
            self._stopping.wait(_TICK_SECONDS)
        logger.info("Worker stopped")

    def tick(self) -> None:
        now = self._container.clock()
        if self._sync_is_due(now):
            self._last_sync = now
            self._container.sync_draws.execute()
            self._container.arena.forget_idle_people()
        self._container.arena.settle(now.astimezone(BANGKOK).date())
        forecast = self._container.publish_forecast.execute()
        if forecast is not None:
            self._container.arena.enter_machines(forecast)
        if self._training_is_due(now):
            self._container.train_challenger.execute()

    def _prepare(self) -> None:
        """Fill an empty database with the dataset and the blind simulation."""
        container = self._container
        if container.draws.latest() is None:
            history = dataset.read(container.settings.dataset_path)
            container.draws.save(history)
            logger.info("Loaded %d historical draws", len(history))
        container.simulate_blindly.execute()

    def _sync_is_due(self, now: datetime) -> bool:
        pause = _SYNC_ON_DRAW_AFTERNOON if is_result_window(now) else _SYNC_OTHERWISE
        return self._last_sync is None or now - self._last_sync >= pause

    def _training_is_due(self, now: datetime) -> bool:
        runs = self._container.training_runs.recent(1)
        pause = timedelta(hours=self._container.settings.training_interval_hours)
        return not runs or now - runs[0].finished_at >= pause
