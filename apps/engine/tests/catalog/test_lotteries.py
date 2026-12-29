from lottery2day.catalog.lotteries import LOTTERIES, PLANNED, Status


def test_twenty_lotteries_are_in_development() -> None:
    assert len(PLANNED) == 20
    assert all(lottery.status is Status.IN_DEVELOPMENT for lottery in PLANNED)
    assert len({lottery.slug for lottery in LOTTERIES}) == 21


def test_odds_match_the_published_ones() -> None:
    odds = {lottery.slug: lottery.jackpot_odds for lottery in LOTTERIES}
    assert odds["thai-government"] == 1_000_000
    assert odds["powerball"] == 292_201_338
    assert odds["mega-millions"] == 290_472_336
    assert odds["euromillions"] == odds["eurojackpot"] == 139_838_160
    assert odds["superenalotto"] == 622_614_630
    assert odds["uk-lotto"] == 45_057_474
    assert odds["mega-sena"] == 50_063_860
    assert odds["double-color-ball"] == 17_721_088
    assert odds["super-lotto"] == 21_425_712
    assert odds["lotto-645"] == 8_145_060
