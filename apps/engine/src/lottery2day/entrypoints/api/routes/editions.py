"""The archive of models that made the main forecast, each with a record of its own."""

from itertools import pairwise

from fastapi import APIRouter

from lottery2day.entrypoints.api.dependencies import SnapshotsDep
from lottery2day.entrypoints.api.schemas import EditionOut, Status
from lottery2day.entrypoints.api.snapshot import Snapshot, SnapshotCache
from lottery2day.forecasting.domain.editions import Edition
from lottery2day.shared.errors import NotFoundError

router = APIRouter(tags=["editions"])


@router.get("/editions")
def list_editions(snapshots: SnapshotsDep) -> list[EditionOut]:
    """Every model that has made the main forecast, newest first.

    What an edition forecast is found at the other addresses with ``?edition=`` and its number.
    """
    return _describe(snapshots, list(snapshots.get().editions))[::-1]


@router.get("/editions/{number}")
def get_edition(number: int, snapshots: SnapshotsDep) -> EditionOut:
    chosen = [edition for edition in snapshots.get().editions if edition.number == number]
    if not chosen:
        raise NotFoundError(f"There is no edition {number}")
    return _describe(snapshots, chosen)[0]


def _describe(snapshots: SnapshotCache, chosen: list[Edition]) -> list[EditionOut]:
    snapshot = snapshots.get()
    refined = {
        later.number: earlier.number
        for earlier, later in pairwise(snapshot.editions)
        if earlier.method is later.method
    }
    return [
        EditionOut(
            number=edition.number,
            method=edition.method,
            refines=refined.get(edition.number),
            status=_status(edition, snapshot),
            released_at=edition.released_at,
            published=[
                day for day, author in sorted(snapshot.authors.items()) if author == edition.number
            ],
            network_size=edition.network.size,
            fingerprint=edition.network.fingerprint,
            **dict(snapshots.results(edition.number)),
        )
        for edition in chosen
    ]


def _status(edition: Edition, snapshot: Snapshot) -> Status:
    if edition.number == snapshot.in_service:
        return Status.IN_SERVICE
    if edition.number == snapshot.editions[-1].number:
        return Status.NEXT
    return Status.ARCHIVED
