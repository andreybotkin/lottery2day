"""What we tried and what came of it, told in articles."""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from enum import StrEnum

from lottery2day.shared.errors import DomainError

_SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
_LONGEST_SLUG = 80


class Locale(StrEnum):
    ENGLISH = "en"
    THAI = "th"


class Finding(StrEnum):
    """How an experiment ended. Failures are worth telling too."""

    BETTER = "better"
    NO_DIFFERENCE = "no_difference"
    WORSE = "worse"
    OPEN = "open"


class InvalidArticleError(DomainError):
    """An article cannot be published as it is."""


@dataclass(frozen=True, slots=True)
class Text:
    title: str
    summary: str
    body: str
    """Markdown."""

    def __post_init__(self) -> None:
        if not (self.title.strip() and self.summary.strip() and self.body.strip()):
            raise InvalidArticleError("An article needs a title, a summary and a body")


@dataclass(frozen=True, slots=True)
class Article:
    slug: str
    """Its address, which stays the same when the article is edited."""
    published_on: date
    finding: Finding
    texts: Mapping[Locale, Text]

    def __post_init__(self) -> None:
        if not _SLUG.fullmatch(self.slug) or len(self.slug) > _LONGEST_SLUG:
            raise InvalidArticleError(f"{self.slug!r} cannot be an address")
        if missing := set(Locale) - set(self.texts):
            raise InvalidArticleError(f"{self.slug} is not written in {', '.join(sorted(missing))}")
