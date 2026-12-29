"""Keeps the draw history up to date with the publishers."""

import logging
from collections.abc import Callable, Sequence

from lottery2day.draws.domain.model import Draw, Verification
from lottery2day.draws.domain.ports import (
    DrawRepository,
    LatestDrawSource,
    ResultSource,
    SourceUnavailableError,
)
from lottery2day.draws.domain.reconciliation import Claim, reconcile
from lottery2day.draws.domain.schedule import scheduled_between

logger = logging.getLogger(__name__)


class SyncDraws:
    """Fetch the most recent draw, cross-check it with every source and store the result."""

    def __init__(
        self,
        repository: DrawRepository,
        leads: Sequence[LatestDrawSource],
        witnesses: Sequence[ResultSource],
    ) -> None:
        """``leads`` announce the latest draw, in order of preference; ``witnesses`` only check."""
        self._repository = repository
        self._leads = leads
        self._witnesses = witnesses

    def execute(self) -> list[Draw]:
        """Return the draws that are new or whose evidence changed, oldest first."""
        stored = self._repository.latest()
        for lead in self._leads:
            latest = self._ask(lead.latest)
            if latest is not None and (stored is None or latest.held_on >= stored.held_on):
                return self._store_changes(stored, latest, lead)
        return []

    def _store_changes(
        self, stored: Draw | None, latest: Claim, lead: LatestDrawSource
    ) -> list[Draw]:
        changed = [self._accept(claim, lead) for claim in self._missed(stored, latest, lead)]
        if not self._is_settled(stored, latest) and (draw := self._accept(latest, lead)) != stored:
            changed.append(draw)
        if changed:
            self._repository.save(changed)
        return changed

    @staticmethod
    def _is_settled(stored: Draw | None, latest: Claim) -> bool:
        return (
            stored is not None
            and stored.held_on == latest.held_on
            and stored.verification is Verification.CONFIRMED
        )

    def _missed(self, stored: Draw | None, latest: Claim, lead: ResultSource) -> list[Claim]:
        """Claims for draws held while nobody was looking."""
        if stored is None:
            return []
        return [
            claim
            for day in scheduled_between(stored.held_on, latest.held_on)
            if (claim := self._ask(lead.claim_for, day)) is not None
        ]

    def _accept(self, claim: Claim, lead: ResultSource) -> Draw:
        others = [source for source in (*self._leads, *self._witnesses) if source is not lead]
        support = (self._ask(source.claim_for, claim.held_on) for source in others)
        draw = reconcile([claim, *(found for found in support if found is not None)])
        logger.info(
            "The draw of %s is %s by %s",
            draw.held_on,
            draw.verification.value,
            ", ".join(draw.sources),
        )
        return draw

    @staticmethod
    def _ask[**P](
        question: Callable[P, Claim | None], *args: P.args, **kwargs: P.kwargs
    ) -> Claim | None:
        try:
            return question(*args, **kwargs)
        except SourceUnavailableError as error:
            logger.warning("A source is unavailable: %s", error)
            return None
