"""Where articles are kept."""

from collections.abc import Sequence
from typing import Protocol

from lottery2day.journal.domain.model import Article


class ArticleRepository(Protocol):
    def all(self) -> Sequence[Article]:
        """Every article, newest first."""
        ...

    def get(self, slug: str) -> Article | None: ...

    def save(self, article: Article) -> None:
        """Publish an article, or replace the one at the same address."""
        ...
