"""The blog: what we tried and what came of it."""

from fastapi import APIRouter

from lottery2day.entrypoints.api.dependencies import ContainerDep
from lottery2day.entrypoints.api.schemas import ArticleOut, ArticleSummary
from lottery2day.journal.domain.model import Locale
from lottery2day.shared.errors import NotFoundError

router = APIRouter(tags=["journal"])


@router.get("/articles")
def list_articles(container: ContainerDep, locale: Locale = Locale.ENGLISH) -> list[ArticleSummary]:
    """All articles without their bodies, newest first."""
    return [ArticleSummary.of(article, locale) for article in container.articles.all()]


@router.get("/articles/{slug}")
def get_article(slug: str, container: ContainerDep, locale: Locale = Locale.ENGLISH) -> ArticleOut:
    article = container.articles.get(slug)
    if article is None:
        raise NotFoundError(f"There is no article {slug}")
    return ArticleOut.of(article, locale)
