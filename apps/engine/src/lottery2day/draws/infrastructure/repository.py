"""Draws in PostgreSQL."""

from collections.abc import Sequence
from datetime import date

from sqlalchemy import Engine, func, select
from sqlalchemy.dialects.postgresql import insert

from lottery2day.draws.domain.model import Draw
from lottery2day.draws.domain.serialization import draw_from_dict, draw_to_dict
from lottery2day.platform.database import draws


class SqlDrawRepository:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def history(self) -> Sequence[Draw]:
        with self._engine.connect() as connection:
            rows = connection.scalars(select(draws.c.content).order_by(draws.c.held_on))
            return [draw_from_dict(content) for content in rows]

    def latest(self) -> Draw | None:
        page, _ = self.page(limit=1, offset=0)
        return page[0] if page else None

    def get(self, held_on: date) -> Draw | None:
        with self._engine.connect() as connection:
            content = connection.scalar(select(draws.c.content).where(draws.c.held_on == held_on))
            return draw_from_dict(content) if content else None

    def page(self, *, limit: int, offset: int) -> tuple[Sequence[Draw], int]:
        newest_first = (
            select(draws.c.content).order_by(draws.c.held_on.desc()).limit(limit).offset(offset)
        )
        with self._engine.connect() as connection:
            total = connection.scalar(select(func.count()).select_from(draws)) or 0
            return [draw_from_dict(content) for content in connection.scalars(newest_first)], total

    def save(self, changed: Sequence[Draw]) -> None:
        if not changed:
            return
        statement = insert(draws).values(
            [{"held_on": draw.held_on, "content": draw_to_dict(draw)} for draw in changed]
        )
        with self._engine.begin() as connection:
            connection.execute(
                statement.on_conflict_do_update(
                    index_elements=[draws.c.held_on],
                    set_={"content": statement.excluded.content, "updated_at": func.now()},
                )
            )
