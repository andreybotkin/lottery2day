"""Keeps the draw history up to date with the publishers."""

import logging
from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor

from lottery2day.draws.domain.model import Draw, Prize, Verification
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
        found = self._freshest()
        if found is None:
            return []
        lead, latest = found
        if stored is not None and latest.held_on < stored.held_on:
            return []
        return self._store_changes(stored, latest, lead)

    def _freshest(self) -> tuple[LatestDrawSource, Claim] | None:
        """The newest draw that any lead knows.

        On a draw afternoon the official source may go on naming the previous draw for hours, so a
        good answer from the first lead is no reason to skip the others. They are asked at the same
        time, because one that is overrun by visitors must not hold up the rest.
        """
        with ThreadPoolExecutor(max_workers=len(self._leads)) as pool:
            claims = pool.map(lambda lead: self._ask(lead.latest), self._leads)
            answers = [
                (lead, claim)
                for lead, claim in zip(self._leads, claims, strict=True)
                if claim is not None
            ]
        return max(answers, key=lambda answer: answer[1].held_on, default=None)

    def _store_changes(
        self, stored: Draw | None, latest: Claim, lead: LatestDrawSource
    ) -> list[Draw]:
        changed = [self._accept(claim, lead) for claim in self._missed(stored, latest, lead)]
        if stored is None or stored.held_on != latest.held_on:
            changed.append(self._accept(latest, lead))
        elif not stored.is_settled and self._improves(stored, draw := self._accept(latest, lead)):
            changed.append(draw)
        if changed:
            self._repository.save(changed)
        return changed

    @staticmethod
    def _improves(stored: Draw, draw: Draw) -> bool:
        """A source that is away for a moment must not take back what it has already told us."""
        loses_prizes = any(stored.sheet[prize] and not draw.sheet[prize] for prize in Prize)
        loses_proof = (
            stored.verification is Verification.CONFIRMED
            and draw.verification is not Verification.CONFIRMED
        )
        return draw != stored and not loses_prizes and not loses_proof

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
        """A result counts from the moment when all of its headline prizes are out."""
        try:
            claim = question(*args, **kwargs)
            return claim if claim and claim.sheet.has_headline(claim.held_on) else None
        except SourceUnavailableError as error:
            logger.warning("A source is unavailable: %s", error)
            return None
