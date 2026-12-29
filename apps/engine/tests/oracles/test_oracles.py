from collections import Counter
from datetime import date

import numpy as np
import pytest

from lottery2day.forecasting.domain.distribution import DigitDistribution
from lottery2day.oracles.domain.chance import consult_siam_si, consult_tarot, roll_dice
from lottery2day.oracles.domain.personal import (
    consult_birthday,
    consult_dream,
    consult_lucky_number,
)
from lottery2day.oracles.domain.reading import OracleKind, Step, read_signs
from lottery2day.shared.errors import DomainError

UNIFORM = DigitDistribution.uniform(6)
DRAW = date(2027, 1, 2)


def test_personal_oracles_repeat_themselves_for_the_same_draw() -> None:
    first = consult_lucky_number(7, UNIFORM, DRAW)
    assert consult_lucky_number(7, UNIFORM, DRAW) == first
    assert consult_lucky_number(7, UNIFORM, date(2027, 1, 17)).ticket != first.ticket


def test_a_lucky_number_is_favoured() -> None:
    tickets = [
        consult_lucky_number(7, UNIFORM, date(2027, month, day)).ticket
        for month in range(1, 13)
        for day in range(1, 29)
    ]
    counts = Counter("".join(tickets))
    assert counts["7"] > 2 * max(counts[digit] for digit in "012345689")


def test_birthday_uses_the_planet_of_the_weekday() -> None:
    # 5 December 1990 was a Wednesday, the day of Mercury, whose number is 4.
    reading = consult_birthday(date(1990, 12, 5), UNIFORM, DRAW)
    assert ("mercury", (4,)) in {(step.symbol, step.digits) for step in reading.steps}


def test_dream_symbols_come_from_the_book() -> None:
    assert consult_dream(["snake"], UNIFORM, DRAW).steps[0].digits == (5, 6)
    with pytest.raises(DomainError):
        consult_dream(["spreadsheet"], UNIFORM, DRAW)
    with pytest.raises(DomainError):
        consult_dream(["snake", "fish", "dog", "cat"], UNIFORM, DRAW)


def test_tarot_draws_three_different_cards() -> None:
    reading = consult_tarot(UNIFORM, np.random.default_rng(1))
    assert len({step.symbol for step in reading.steps}) == 3
    assert len(reading.ticket) == 6


def test_siam_si_has_28_sticks() -> None:
    rng = np.random.default_rng(1)
    sticks = {consult_siam_si(UNIFORM, rng).steps[0].detail for _ in range(1000)}
    assert sticks == {str(stick) for stick in range(1, 29)}


def test_dice_give_every_digit_the_same_chance() -> None:
    rng = np.random.default_rng(1)
    counts = Counter("".join(roll_dice(rng).ticket for _ in range(5000)))
    assert all(count == pytest.approx(3000, rel=0.08) for count in counts.values())
    assert len(counts) == 10


def test_repeated_signs_do_not_fill_the_whole_ticket() -> None:
    signs = [Step("same", (1,))] * 3
    rng = np.random.default_rng(7)
    tickets = [read_signs(OracleKind.TAROT, signs, UNIFORM, rng).ticket for _ in range(2000)]
    ones = sum(ticket.count("1") for ticket in tickets) / (6 * len(tickets))
    assert 0.3 < ones < 0.5
    assert sum(ticket == "111111" for ticket in tickets) / len(tickets) < 0.02
