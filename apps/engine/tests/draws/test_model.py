from datetime import date

import pytest

from lottery2day.draws.domain.model import InvalidDrawError, Prize, PrizeSheet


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
