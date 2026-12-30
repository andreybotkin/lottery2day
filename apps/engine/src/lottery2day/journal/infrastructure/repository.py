"""Articles in PostgreSQL."""

from collections.abc import Sequence
from dataclasses import asdict
from typing import Any

from sqlalchemy import Engine, Row, func, select
from sqlalchemy.dialects.postgresql import insert

from lottery2day.journal.domain.model import Article, Finding, Locale, Text
from lottery2day.platform.database import articles


class SqlArticleRepository:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def all(self) -> Sequence[Article]:
        newest_first = select(articles).order_by(articles.c.published_on.desc(), articles.c.slug)
        with self._engine.connect() as connection:
            return [_to_article(row) for row in connection.execute(newest_first)]

    def get(self, slug: str) -> Article | None:
        with self._engine.connect() as connection:
            statement = select(articles).where(articles.c.slug == slug)
            row = connection.execute(statement).one_or_none()
            return _to_article(row) if row else None

    def save(self, article: Article) -> None:
        values = {
            "published_on": article.published_on,
            "finding": article.finding.value,
            "texts": {locale.value: asdict(text) for locale, text in article.texts.items()},
        }
        statement = insert(articles).values(slug=article.slug, **values)
        with self._engine.begin() as connection:
            connection.execute(
                statement.on_conflict_do_update(
                    index_elements=[articles.c.slug], set_={**values, "updated_at": func.now()}
                )
            )


def _to_article(row: Row[Any]) -> Article:
    return Article(
        slug=row.slug,
        published_on=row.published_on,
        finding=Finding(row.finding),
        texts={Locale(locale): Text(**text) for locale, text in row.texts.items()},
    )
