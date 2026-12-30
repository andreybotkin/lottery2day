"""What route handlers ask for."""

from collections.abc import Sequence
from typing import Annotated

from fastapi import Depends, Query, Request

from lottery2day.entrypoints.api.snapshot import Snapshot, SnapshotCache
from lottery2day.entrypoints.container import Container
from lottery2day.forecasting.domain.forecast import Forecast

EditionNumber = Annotated[int | None, Query(ge=1)]
"""Whose record to read."""


def _container(request: Request) -> Container:
    container: Container = request.app.state.container
    return container


def _snapshots(request: Request) -> SnapshotCache:
    snapshots: SnapshotCache = request.app.state.snapshots
    return snapshots


def _snapshot(request: Request) -> Snapshot:
    snapshot: Snapshot = request.app.state.snapshots.get()
    return snapshot


def _record(request: Request, edition: EditionNumber = None) -> Sequence[Forecast]:
    """The record of one edition, or that of the site if none is named."""
    snapshots: SnapshotCache = request.app.state.snapshots
    return snapshots.get().forecasts if edition is None else snapshots.record(edition)


ContainerDep = Annotated[Container, Depends(_container)]
SnapshotDep = Annotated[Snapshot, Depends(_snapshot)]
SnapshotsDep = Annotated[SnapshotCache, Depends(_snapshots)]
RecordDep = Annotated[Sequence[Forecast], Depends(_record)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]
