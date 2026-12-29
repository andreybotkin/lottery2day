"""A short-lived in-memory copy of the read-mostly data."""

import threading
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from lottery2day.draws.domain.model import Draw
from lottery2day.entrypoints.container import Container
from lottery2day.forecasting.domain.forecast import Forecast
from lottery2day.forecasting.domain.randomness import CheckResult, audit

_LIFETIME_SECONDS = 30.0


@dataclass(frozen=True, slots=True)
class Snapshot:
    history: Sequence[Draw]
    draws: Mapping[date, Draw]
    forecasts: Sequence[Forecast]
    audit: Sequence[CheckResult]


class SnapshotCache:
    """Loads everything at most once per lifetime, however many requests arrive."""

    def __init__(
        self, container: Container, monotonic: Callable[[], float] = time.monotonic
    ) -> None:
        self._container = container
        self._monotonic = monotonic
        self._lock = threading.Lock()
        self._snapshot: Snapshot | None = None
        self._loaded_at = 0.0

    def get(self) -> Snapshot:
        with self._lock:
            now = self._monotonic()
            if self._snapshot is None or now - self._loaded_at > _LIFETIME_SECONDS:
                self._snapshot = self._load(self._snapshot)
                self._loaded_at = now
            return self._snapshot

    def _load(self, previous: Snapshot | None) -> Snapshot:
        history = self._container.draws.history()
        unchanged = previous is not None and list(previous.history) == list(history)
        return Snapshot(
            history=history,
            draws={draw.held_on: draw for draw in history},
            forecasts=self._container.forecasts.all(),
            audit=previous.audit if previous is not None and unchanged else audit(history),
        )
