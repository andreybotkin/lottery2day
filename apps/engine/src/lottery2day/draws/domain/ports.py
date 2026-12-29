"""What the draws context needs from the outside world."""

from collections.abc import Sequence
from datetime import date
from typing import Protocol

from lottery2day.draws.domain.model import Draw
from lottery2day.draws.domain.reconciliation import Claim


class SourceUnavailableError(Exception):
    """A source did not answer, or answered with something we cannot read."""


class ResultSource(Protocol):
    """A publisher of results that can be asked about one draw."""

    @property
    def name(self) -> str: ...

    def claim_for(self, held_on: date) -> Claim | None:
        """The result of the draw, or ``None`` when the source has not published it."""
        ...


class LatestDrawSource(ResultSource, Protocol):
    """A source that also knows which draw is the most recent one."""

    def latest(self) -> Claim | None: ...


class DrawRepository(Protocol):
    def history(self) -> Sequence[Draw]:
        """All draws, oldest first."""
        ...

    def latest(self) -> Draw | None: ...

    def get(self, held_on: date) -> Draw | None: ...

    def page(self, *, limit: int, offset: int) -> tuple[Sequence[Draw], int]:
        """One page of draws, newest first, and the total number of draws."""
        ...

    def save(self, draws: Sequence[Draw]) -> None:
        """Insert draws or replace the stored version of them."""
        ...
