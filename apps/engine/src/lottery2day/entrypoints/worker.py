"""The background worker: follows the draws, publishes forecasts and keeps training."""

import logging
import signal
import threading
from datetime import datetime, time, timedelta
from pathlib import Path

from lottery2day.draws.domain.schedule import is_result_time
from lottery2day.draws.infrastructure import dataset
from lottery2day.entrypoints.container import Container
from lottery2day.journal.infrastructure import files
from lottery2day.shared.clock import BANGKOK

logger = logging.getLogger(__name__)

_TICK_SECONDS = 30.0
_SYNC_WHILE_PEOPLE_WAIT = timedelta(minutes=1)
_SYNC_IN_THE_EVENING = timedelta(minutes=10)
_EVENING = time(18, 0)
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
        self._container.enrol_editions.execute()
        self._container.publish_forecasts.execute()
        # A lesson takes minutes, and nobody would look for the result meanwhile.
        if not self._awaits_result(now) and self._training_is_due(now):
            self._container.train_challenger.execute()

    def _prepare(self) -> None:
        """Fill an empty database with history, and add the articles of a release."""
        container = self._container
        if container.draws.latest() is None:
            history = dataset.read(container.settings.dataset_path)
            container.draws.save(history)
            logger.info("Loaded %d historical draws", len(history))
        container.publish_articles.add_missing(files.read_all(container.settings.articles_path))

    def _sync_is_due(self, now: datetime) -> bool:
        return self._last_sync is None or now - self._last_sync >= self._pause(now)

    def _pause(self, now: datetime) -> timedelta:
        if not self._awaits_result(now):
            return _SYNC_OTHERWISE
        is_evening = now.astimezone(BANGKOK).time() >= _EVENING
        return _SYNC_IN_THE_EVENING if is_evening else _SYNC_WHILE_PEOPLE_WAIT

    def _awaits_result(self, now: datetime) -> bool:
        """Whether today's result is missing, or still lacks a prize or a second source."""
        if not is_result_time(now):
            return False
        latest = self._container.draws.latest()
        today = now.astimezone(BANGKOK).date()
        return latest is None or latest.held_on < today or not latest.is_settled

    def _training_is_due(self, now: datetime) -> bool:
        runs = self._container.training_runs.recent(1)
        pause = timedelta(hours=self._container.settings.training_interval_hours)
        return not runs or now - runs[0].finished_at >= pause
