"""Shared fixtures: small synthetic histories and an optional real database."""

import os
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path

import numpy as np
import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, text

from lottery2day.draws.domain.model import Draw, Prize, PrizeSheet, Verification
from lottery2day.draws.domain.schedule import scheduled_draw
from lottery2day.platform.database import build_engine

ENGINE_ROOT = Path(__file__).parents[1]
DATASET = ENGINE_ROOT.parents[1] / "data" / "thai-glo" / "draws.jsonl"
NOW = datetime(2026, 12, 29, 5, 0, tzinfo=UTC)


def make_draw(
    held_on: date,
    first: str = "123456",
    last2: str = "78",
    *,
    last3: tuple[str, ...] = ("111", "222"),
    front3: tuple[str, ...] = ("333", "444"),
    verification: Verification = Verification.CONFIRMED,
) -> Draw:
    sheet = PrizeSheet(
        {
            Prize.FIRST: (first,),
            Prize.LAST2: (last2,),
            Prize.LAST3: last3,
            Prize.FRONT3: front3,
        }
    )
    return Draw(held_on, sheet, verification, ("a", "b"), {})


def random_history(count: int, seed: int = 7) -> list[Draw]:
    """A fair lottery: 24 draws a year, ending with the draw of 17 December 2026."""
    rng = np.random.default_rng(seed)
    days = [
        scheduled_draw(year, month, day)
        for year in range(1990, 2027)
        for month in range(1, 13)
        for day in (1, 16)
    ][-count:]

    def number(length: int) -> str:
        return "".join(str(digit) for digit in rng.integers(10, size=length))

    return [
        make_draw(
            day,
            number(6),
            number(2),
            last3=(number(3), number(3)),
            front3=(number(3), number(3)),
        )
        for day in days
    ]


@pytest.fixture(scope="session")
def database() -> Iterator[Engine]:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("TEST_DATABASE_URL is not set")
    os.environ["LOTTERY2DAY_DATABASE_URL"] = url
    engine = build_engine(url)
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    command.upgrade(Config(str(ENGINE_ROOT / "alembic.ini")), "head")
    yield engine
    engine.dispose()
