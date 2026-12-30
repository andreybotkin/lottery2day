from collections.abc import Sequence
from datetime import date

import pytest

from conftest import ENGINE_ROOT
from lottery2day.journal.application.publishing import PublishArticles
from lottery2day.journal.domain.model import Article, Finding, InvalidArticleError, Locale
from lottery2day.journal.infrastructure import files

SOURCE = """
slug = "a-first-try"
published_on = 2026-12-30
finding = "no_difference"

[en]
title = "A first try"
summary = "It made no difference."
body = '''
## What we did

Something.
'''

[th]
title = "ลองครั้งแรก"
summary = "ไม่ต่างกัน"
body = "ลองแล้ว"
"""


class Articles:
    def __init__(self) -> None:
        self.saved: dict[str, Article] = {}

    def all(self) -> Sequence[Article]:
        return list(self.saved.values())

    def get(self, slug: str) -> Article | None:
        return self.saved.get(slug)

    def save(self, article: Article) -> None:
        self.saved[article.slug] = article


def test_an_article_is_read_from_a_file() -> None:
    article = files.parse(SOURCE)
    assert article.slug == "a-first-try"
    assert article.published_on == date(2026, 12, 30)
    assert article.finding is Finding.NO_DIFFERENCE
    assert article.texts[Locale.ENGLISH].body.startswith("## What we did")


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        (("a-first-try", "A first try!"), "cannot be an address"),
        (("[th]", "[ru]"), "not written in th"),
        (("no_difference", "amazing"), "amazing"),
        (("2026-12-30", "'yesterday'"), "must be a date"),
        (('"ลองแล้ว"', '" "'), "needs a title"),
        (("summary", "sumary"), "sumary"),
        (("slug =", "slug"), "cannot be read"),
    ],
)
def test_a_broken_article_is_refused(change: tuple[str, str], reason: str) -> None:
    with pytest.raises(InvalidArticleError, match=reason):
        files.parse(SOURCE.replace(*change))


def test_shipped_articles_do_not_undo_edits() -> None:
    articles = Articles()
    publish = PublishArticles(articles)
    original = files.parse(SOURCE)
    edited = files.parse(SOURCE.replace("A first try", "Edited"))
    publish.execute([original])
    publish.execute([edited])
    publish.add_missing([original])
    assert articles.all() == [edited]


def test_the_shipped_articles_are_valid() -> None:
    shipped = files.read_all(ENGINE_ROOT.parents[1] / "data" / "journal")
    assert shipped
    assert len({article.slug for article in shipped}) == len(shipped)
