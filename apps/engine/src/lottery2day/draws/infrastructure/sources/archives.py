"""Public archives that document the draws older than the official API."""

import csv
import io
import logging
import tarfile
from collections.abc import Iterator
from datetime import date
from pathlib import PurePosixPath

import httpx

from lottery2day.draws.domain.model import (
    FRONT3_INTRODUCED,
    InvalidDrawError,
    Prize,
    PrizeSheet,
)
from lottery2day.draws.domain.reconciliation import ARCHIVE_TRUST, Claim
from lottery2day.draws.infrastructure.sources.http import fetch
from lottery2day.draws.infrastructure.sources.thai_text import BUDDHIST_ERA_OFFSET, month_number

logger = logging.getLogger(__name__)

_THAI_LOTTO_ARCHIVE = (
    "https://codeload.github.com/vicha-w/thai-lotto-archive/tar.gz/refs/heads/master"
)
_ML_THAI_LOTTERY = (
    "https://raw.githubusercontent.com/zugetor/Machine-Learning-for-thai-Lottery/"
    "HEAD/thLotto_38-59.csv"
)
_TWO_DIGIT_RESULTS = (
    "https://huggingface.co/datasets/ANTDPU/ThaiGovernmentLotteryResults/resolve/main/lotto.csv"
)
_ARCHIVE_LABELS = {
    "FIRST": Prize.FIRST,
    "THREE": Prize.LAST3,
    "THREE_LAST": Prize.LAST3,
    "THREE_FIRST": Prize.FRONT3,
    "TWO": Prize.LAST2,
    "NEAR_FIRST": Prize.NEAR_FIRST,
    "SECOND": Prize.SECOND,
    "THIRD": Prize.THIRD,
    "FOURTH": Prize.FOURTH,
    "FIFTH": Prize.FIFTH,
}


def thai_lotto_archive(client: httpx.Client) -> Iterator[Claim]:
    """Full results since December 2006, one text file per draw."""
    content = fetch(client, "GET", _THAI_LOTTO_ARCHIVE).raise_for_status().content
    with tarfile.open(fileobj=io.BytesIO(content), mode="r:gz") as archive:
        for member in archive:
            path = PurePosixPath(member.name)
            if path.parent.name != "lottonumbers" or path.suffix != ".txt":
                continue
            file = archive.extractfile(member)
            if file is None:
                continue
            rows = (line.split() for line in file.read().decode().splitlines()[1:])
            numbers = {_ARCHIVE_LABELS[row[0]]: tuple(row[1:]) for row in rows if row}
            held_on = date.fromisoformat(path.stem)
            try:
                sheet = PrizeSheet(numbers)
            except InvalidDrawError as error:
                logger.warning("Skipped a corrupt archive file %s: %s", path.name, error)
                continue
            yield Claim("thai-lotto-archive", ARCHIVE_TRUST, held_on, sheet)


def ml_thai_lottery(client: httpx.Client) -> Iterator[Claim]:
    """Headline prizes from January 1995 to July 2016. The file drops leading zeros."""
    text = fetch(client, "GET", _ML_THAI_LOTTERY).raise_for_status().text
    for row in csv.DictReader(io.StringIO(text)):
        held_on = date(int(row["year"]) - BUDDHIST_ERA_OFFSET, int(row["month"]), int(row["day"]))
        front = (row["first_3digit_1"].zfill(3), row["first_3digit_2"].zfill(3))
        last = (row["last_3digit_1"].zfill(3), row["last_3digit_2"].zfill(3))
        three_digits = (
            {Prize.LAST3: front + last}
            if held_on < FRONT3_INTRODUCED
            else {Prize.FRONT3: front, Prize.LAST3: last}
        )
        numbers = {
            Prize.FIRST: (row["first"].zfill(6),),
            Prize.LAST2: (row["last_2digit_down"].zfill(2),),
        }
        yield Claim("ml-thai-lottery", ARCHIVE_TRUST, held_on, PrizeSheet(numbers | three_digits))


def two_digit_results(client: httpx.Client) -> Iterator[Claim]:
    """The two-digit prize from September 2000 to April 2024."""
    text = fetch(client, "GET", _TWO_DIGIT_RESULTS).raise_for_status().content.decode("utf-8-sig")
    for row in csv.DictReader(io.StringIO(text)):
        year = int(row["year"]) - BUDDHIST_ERA_OFFSET
        held_on = date(year, month_number(row["month"]), int(row["date"]))
        sheet = PrizeSheet({Prize.LAST2: (row["num"].zfill(2),)})
        yield Claim("thai-government-lottery-results", ARCHIVE_TRUST, held_on, sheet)
