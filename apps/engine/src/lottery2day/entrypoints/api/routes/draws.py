"""Draw history, winning numbers and statistics."""

from datetime import date

from fastapi import APIRouter

from lottery2day.entrypoints.api.dependencies import ContainerDep, Limit, Offset, SnapshotDep
from lottery2day.entrypoints.api.schemas import (
    CheckOut,
    DrawOut,
    DrawPage,
    Statistics,
    WinningNumbers,
)
from lottery2day.forecasting.domain.randomness import digit_frequencies
from lottery2day.forecasting.domain.targets import TARGETS
from lottery2day.shared.errors import NotFoundError

router = APIRouter(tags=["draws"])


@router.get("/draws")
def list_draws(container: ContainerDep, limit: Limit = 20, offset: Offset = 0) -> DrawPage:
    page, total = container.draws.page(limit=limit, offset=offset)
    return DrawPage(total=total, items=[DrawOut.of(draw) for draw in page])


@router.get("/draws/{held_on}")
def get_draw(held_on: date, container: ContainerDep) -> DrawOut:
    draw = container.draws.get(held_on)
    if draw is None:
        raise NotFoundError(f"There was no draw on {held_on}")
    return DrawOut.of(draw)


@router.get("/draw-dates")
def list_draw_dates(snapshot: SnapshotDep) -> list[date]:
    """The day of every draw, newest first."""
    return [draw.held_on for draw in reversed(snapshot.history)]


@router.get("/winning-numbers")
def list_winning_numbers(snapshot: SnapshotDep) -> list[WinningNumbers]:
    """All winning numbers, newest first, so that a number can be checked without sending it."""
    return [WinningNumbers.of(draw) for draw in reversed(snapshot.history)]


@router.get("/statistics")
def get_statistics(snapshot: SnapshotDep) -> Statistics:
    history = snapshot.history
    if not history:
        raise NotFoundError("The draw history is still loading")
    return Statistics(
        draws=len(history),
        first_draw=history[0].held_on,
        frequencies={
            target: digit_frequencies(history, target).astype(int).tolist() for target in TARGETS
        },
        audit=[CheckOut.of(result) for result in snapshot.audit],
    )
