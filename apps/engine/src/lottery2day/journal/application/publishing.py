"""Bringing articles to the readers."""

import logging
from collections.abc import Iterable

from lottery2day.journal.domain.model import Article
from lottery2day.journal.domain.ports import ArticleRepository

logger = logging.getLogger(__name__)


class PublishArticles:
    def __init__(self, articles: ArticleRepository) -> None:
        self._articles = articles

    def execute(self, articles: Iterable[Article]) -> None:
        """Publish new articles and new versions of old ones."""
        for article in articles:
            self._articles.save(article)
            logger.info("Published the article %s", article.slug)

    def add_missing(self, articles: Iterable[Article]) -> None:
        """Publish only what is not there yet, so that edits made in the database survive."""
        self.execute(article for article in articles if self._articles.get(article.slug) is None)
