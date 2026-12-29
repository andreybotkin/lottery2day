"""What route handlers ask for."""

from typing import Annotated

from fastapi import Depends, Header, Query, Request

from lottery2day.arena.domain.model import Player
from lottery2day.entrypoints.api.snapshot import Snapshot
from lottery2day.entrypoints.container import Container
from lottery2day.shared.errors import NotAllowedError

_BEARER = "Bearer "


def _container(request: Request) -> Container:
    container: Container = request.app.state.container
    return container


def _snapshot(request: Request) -> Snapshot:
    snapshot: Snapshot = request.app.state.snapshots.get()
    return snapshot


ContainerDep = Annotated[Container, Depends(_container)]
SnapshotDep = Annotated[Snapshot, Depends(_snapshot)]


def _player(container: ContainerDep, authorization: Annotated[str, Header()] = "") -> Player:
    if not authorization.startswith(_BEARER):
        raise NotAllowedError("A player token is required")
    return container.arena.authenticate(authorization.removeprefix(_BEARER))


PlayerDep = Annotated[Player, Depends(_player)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]
