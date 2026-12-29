from datetime import date

import pytest

from lottery2day.draws.domain.model import InvalidDrawError, Prize, PrizeSheet, prizes_won


def test_numbers_are_sorted_so_that_order_carries_no_meaning() -> None:
    assert PrizeSheet({Prize.LAST3: ("747", "703")}) == PrizeSheet({Prize.LAST3: ("703", "747")})


@pytest.mark.parametrize("number", ["12345", "1234567", "12345a", "١٢٣٤٥٦"])
def test_malformed_numbers_are_rejected(number: str) -> None:
    with pytest.raises(InvalidDrawError):
        PrizeSheet({Prize.FIRST: (number,)})


def test_completeness_follows_the_rules_of_the_day() -> None:
    sheet = PrizeSheet({Prize.LAST3: ("111", "222", "333", "444")})
    assert sheet.complete_for(Prize.LAST3, date(2015, 8, 16))
    assert not sheet.complete_for(Prize.LAST3, date(2015, 9, 1))


def test_a_ticket_can_win_several_prizes() -> None:
    sheet = PrizeSheet(
        {
            Prize.FIRST: ("605203",),
            Prize.LAST2: ("03",),
            Prize.LAST3: ("203", "999"),
            Prize.FRONT3: ("605", "111"),
        }
    )
    assert set(prizes_won("605203", sheet)) == {
        Prize.FIRST,
        Prize.FRONT3,
        Prize.LAST3,
        Prize.LAST2,
    }
    assert prizes_won("000000", sheet) == ()
