from collections.abc import Mapping, Sequence
from datetime import date

from conftest import make_draw
from lottery2day.draws.application.sync import SyncDraws
from lottery2day.draws.domain.model import (
    Draw,
    Numbers,
    Prize,
    PrizeSheet,
    Verification,
    expected_count,
)
from lottery2day.draws.domain.ports import SourceUnavailableError
from lottery2day.draws.domain.reconciliation import Claim


class InMemoryDraws:
    def __init__(self, *draws: Draw) -> None:
        self._draws = {draw.held_on: draw for draw in draws}

    def history(self) -> Sequence[Draw]:
        return [self._draws[day] for day in sorted(self._draws)]

    def latest(self) -> Draw | None:
        return self.history()[-1] if self._draws else None

    def get(self, held_on: date) -> Draw | None:
        return self._draws.get(held_on)

    def page(self, *, limit: int, offset: int) -> tuple[Sequence[Draw], int]:
        return self.history()[::-1][offset : offset + limit], len(self._draws)

    def save(self, draws: Sequence[Draw]) -> None:
        self._draws |= {draw.held_on: draw for draw in draws}


HEADLINE = {
    Prize.FIRST: ("605203",),
    Prize.FRONT3: ("062", "766"),
    Prize.LAST3: ("703", "747"),
    Prize.LAST2: ("01",),
}
EVERY_PRIZE = HEADLINE | {
    prize: tuple(f"{number:06}" for number in range(expected_count(prize, date(2027, 1, 2))))
    for prize in Prize
    if prize not in HEADLINE
}


class StubSource:
    def __init__(
        self,
        name: str,
        *days: date,
        down: bool = False,
        numbers: Mapping[Prize, Numbers] = HEADLINE,
        trust: int = 1,
    ) -> None:
        self.name = name
        self._down = down
        self._claims = {day: Claim(name, trust, day, PrizeSheet(numbers)) for day in days}

    def latest(self) -> Claim | None:
        self._answer()
        return self._claims[max(self._claims)] if self._claims else None

    def claim_for(self, held_on: date) -> Claim | None:
        self._answer()
        return self._claims.get(held_on)

    def _answer(self) -> None:
        if self._down:
            raise SourceUnavailableError(self.name)


JAN_2, JAN_17, FEB_1 = date(2027, 1, 2), date(2027, 1, 17), date(2027, 2, 1)


def test_a_new_draw_is_cross_checked_and_stored() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    sync = SyncDraws(repository, [StubSource("a", JAN_17)], [StubSource("b", JAN_17)])
    (draw,) = sync.execute()
    assert draw.verification is Verification.CONFIRMED
    assert repository.latest() == draw
    assert sync.execute() == []


def test_the_next_lead_takes_over_when_the_first_is_down() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    leads = [StubSource("official", down=True), StubSource("backup", JAN_17)]
    (draw,) = SyncDraws(repository, leads, []).execute()
    assert draw.sources == ("backup",)
    assert draw.verification is Verification.SINGLE_SOURCE


def test_a_lead_that_still_names_the_previous_draw_does_not_hide_the_new_one() -> None:
    """What happened on 2 January 2027: the official source was hours late."""
    repository = InMemoryDraws(make_draw(JAN_2))
    leads = [StubSource("official", JAN_2), StubSource("newspaper", JAN_17)]
    (draw,) = SyncDraws(repository, leads, []).execute()
    assert draw.held_on == JAN_17


def test_a_result_waits_until_its_headline_prizes_are_out() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    numbers = {prize: HEADLINE[prize] for prize in (Prize.LAST2, Prize.FRONT3)}
    early = StubSource("newspaper", JAN_17, numbers=numbers)
    assert SyncDraws(repository, [early], []).execute() == []


def test_the_smaller_prizes_follow_a_confirmed_headline() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    first, second = StubSource("a", JAN_17), StubSource("b", JAN_17)
    (headline,) = SyncDraws(repository, [first, second], []).execute()
    assert headline.verification is Verification.CONFIRMED
    assert not headline.is_settled

    second = StubSource("b", JAN_17, numbers=EVERY_PRIZE)
    (full,) = SyncDraws(repository, [first, second], []).execute()
    assert full.is_settled


def test_the_official_source_settles_a_quarrel_about_a_small_prize() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    mistyped = EVERY_PRIZE | {Prize.NEAR_FIRST: ("999998", "999999")}
    news = [
        StubSource("a", JAN_17, numbers=EVERY_PRIZE),
        StubSource("b", JAN_17, numbers=mistyped),
    ]
    (quarrel,) = SyncDraws(repository, [StubSource("official", JAN_2), *news], []).execute()
    assert quarrel.verification is Verification.CONFIRMED
    assert not quarrel.is_settled

    official = StubSource("official", JAN_17, numbers=EVERY_PRIZE, trust=3)
    (draw,) = SyncDraws(repository, [official, *news], []).execute()
    assert draw.sheet[Prize.NEAR_FIRST] == EVERY_PRIZE[Prize.NEAR_FIRST]


def test_a_source_that_is_away_takes_nothing_back() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    first, second = StubSource("a", JAN_17), StubSource("b", JAN_17)
    (confirmed,) = SyncDraws(repository, [first, second], []).execute()
    second = StubSource("b", down=True)
    assert SyncDraws(repository, [first, second], []).execute() == []
    assert repository.latest() == confirmed


def test_a_single_source_draw_is_upgraded_when_a_witness_appears() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    SyncDraws(repository, [StubSource("a", JAN_17)], []).execute()
    SyncDraws(repository, [StubSource("a", JAN_17)], [StubSource("b", JAN_17)]).execute()
    latest = repository.latest()
    assert latest is not None
    assert latest.verification is Verification.CONFIRMED


def test_draws_missed_during_downtime_are_recovered() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    changed = SyncDraws(repository, [StubSource("a", JAN_17, FEB_1)], []).execute()
    assert [draw.held_on for draw in changed] == [JAN_17, FEB_1]


def test_nothing_happens_when_every_source_is_down() -> None:
    repository = InMemoryDraws(make_draw(JAN_2))
    assert SyncDraws(repository, [StubSource("a", down=True)], []).execute() == []
