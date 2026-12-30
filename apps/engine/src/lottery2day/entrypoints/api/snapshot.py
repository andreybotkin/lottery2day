"""A short-lived in-memory copy of the read-mostly data."""

import threading
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from functools import lru_cache

from lottery2day.draws.domain.model import Draw
from lottery2day.entrypoints.api.schemas import EditionResults
from lottery2day.entrypoints.container import Container
from lottery2day.forecasting.domain.editions import Edition, record_in_service
from lottery2day.forecasting.domain.forecast import Forecast, Origin
from lottery2day.forecasting.domain.randomness import CheckResult, audit
from lottery2day.shared.errors import NotFoundError

_LIFETIME_SECONDS = 30.0
_RECORDS_KEPT = 4
"""One record takes about 10 MB, so only those that people are reading stay in memory."""
_RESULTS_KEPT = 256


@dataclass(frozen=True, slots=True)
class Snapshot:
    revision: int
    """Grows whenever a draw is added or corrected."""
    history: Sequence[Draw]
    draws: Mapping[date, Draw]
    forecasts: Sequence[Forecast]
    """The record of the site: live forecasts, and before them the past of the one in service."""
    editions: Sequence[Edition]
    """Every edition that has forecast something, oldest first."""
    progress: Mapping[int, int]
    """How many forecasts each of them has made."""
    authors: Mapping[date, int]
    in_service: int | None
    """The edition that made the current forecast of the site."""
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
        self._record = lru_cache(maxsize=_RECORDS_KEPT)(self._read_record)
        self._results = lru_cache(maxsize=_RESULTS_KEPT)(self._compute_results)

    def get(self) -> Snapshot:
        with self._lock:
            now = self._monotonic()
            if self._snapshot is None or now - self._loaded_at > _LIFETIME_SECONDS:
                self._snapshot = self._load(self._snapshot)
                self._loaded_at = now
            return self._snapshot

    def record(self, edition: int) -> Sequence[Forecast]:
        """Everything one edition has forecast, oldest first."""
        progress = self.get().progress
        if edition not in progress:
            raise NotFoundError(f"There is no edition {edition}")
        return self._record(edition, progress[edition])

    def results(self, edition: int) -> EditionResults:
        """How one edition did. Computed again only after a new forecast or draw."""
        snapshot = self.get()
        return self._results(edition, snapshot.progress[edition], snapshot.revision)

    def _compute_results(self, edition: int, _made: int, _revision: int) -> EditionResults:
        return EditionResults.of(self.record(edition), self.get().draws)

    def _read_record(self, edition: int, _made: int) -> Sequence[Forecast]:
        """Records only grow, so their length tells whether the one in memory is still complete."""
        return self._container.editions.record(edition).all()

    def _load(self, previous: Snapshot | None) -> Snapshot:
        container = self._container
        history = container.draws.history()
        same = previous is not None and list(previous.history) == list(history)
        revision = 0 if previous is None else previous.revision + (not same)
        progress, authors = container.editions.progress(), container.editions.authors()
        published = container.forecasts.all()
        live = [forecast for forecast in published if forecast.origin is Origin.LIVE]
        in_service = authors.get(live[-1].target_date) if live else None
        past = self._record(in_service, progress[in_service]) if in_service else published
        return Snapshot(
            revision=revision,
            history=history,
            draws={draw.held_on: draw for draw in history},
            forecasts=record_in_service(live, past),
            editions=[it for it in container.editions.all() if it.number in progress],
            progress=progress,
            authors=authors,
            in_service=in_service,
            audit=previous.audit if previous is not None and same else audit(history),
        )
