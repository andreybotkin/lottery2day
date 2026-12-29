"""What route handlers ask for."""

from typing import Annotated

from fastapi import Depends, Query, Request

from lottery2day.entrypoints.api.snapshot import Snapshot
from lottery2day.entrypoints.container import Container


def _container(request: Request) -> Container:
    container: Container = request.app.state.container
    return container


def _snapshot(request: Request) -> Snapshot:
    snapshot: Snapshot = request.app.state.snapshots.get()
    return snapshot


ContainerDep = Annotated[Container, Depends(_container)]
SnapshotDep = Annotated[Snapshot, Depends(_snapshot)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]
