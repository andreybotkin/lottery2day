"""Articles as TOML files: a few facts, then one table per language with Markdown inside."""

import tomllib
from collections.abc import Sequence
from datetime import date
from pathlib import Path

from lottery2day.journal.domain.model import Article, Finding, InvalidArticleError, Locale, Text


def parse(source: str) -> Article:
    try:
        content = tomllib.loads(source)
        published_on = content["published_on"]
        if type(published_on) is not date:
            raise InvalidArticleError("published_on must be a date such as 2026-12-30")
        return Article(
            slug=content["slug"],
            published_on=published_on,
            finding=Finding(content["finding"]),
            texts={locale: Text(**content[locale]) for locale in Locale if locale in content},
        )
    except (KeyError, TypeError, ValueError) as error:
        raise InvalidArticleError(f"The article cannot be read: {error!r}") from error


def read_all(folder: Path) -> Sequence[Article]:
    return [parse(path.read_text(encoding="utf-8")) for path in sorted(folder.glob("*.toml"))]
