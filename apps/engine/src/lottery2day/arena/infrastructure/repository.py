"""Players and entries in PostgreSQL."""

from collections.abc import Sequence
from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import ColumnElement, Engine, Row, delete, func, select, update
from sqlalchemy.dialects.postgresql import insert

from lottery2day.arena.domain.model import Entry, Player, PlayerKind
from lottery2day.arena.domain.ports import Standing
from lottery2day.draws.domain.model import Prize
from lottery2day.platform.database import entries, players


class SqlArenaRepository:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def add_player(self, player: Player, token_hash: str) -> None:
        statement = insert(players).values(
            id=player.id, handle=player.handle, kind=player.kind.value, token_hash=token_hash
        )
        with self._engine.begin() as connection:
            connection.execute(statement.on_conflict_do_nothing(index_elements=[players.c.id]))

    def player_by_token(self, token_hash: str) -> Player | None:
        statement = select(players).where(players.c.token_hash == token_hash)
        with self._engine.connect() as connection:
            row = connection.execute(statement).one_or_none()
            return Player(row.id, row.handle, PlayerKind(row.kind)) if row else None

    def remove_person(self, player_id: UUID) -> None:
        self._remove_people(players.c.id == player_id)

    def remove_people_idle_since(self, moment: datetime) -> int:
        last_entry = (
            select(func.max(entries.c.entered_at))
            .where(entries.c.player_id == players.c.id)
            .scalar_subquery()
        )
        return self._remove_people(func.coalesce(last_entry, players.c.created_at) < moment)

    def _remove_people(self, condition: ColumnElement[bool]) -> int:
        """The database deletes the entries of a player together with the player."""
        statement = delete(players).where(players.c.kind == PlayerKind.HUMAN.value, condition)
        with self._engine.begin() as connection:
            return connection.execute(statement).rowcount

    def entries_of(self, player_id: UUID) -> Sequence[Entry]:
        statement = (
            select(entries).where(entries.c.player_id == player_id).order_by(entries.c.id.desc())
        )
        with self._engine.connect() as connection:
            return [_to_entry(row) for row in connection.execute(statement)]

    def add_entry(self, entry: Entry, *, limit: int) -> bool:
        with self._engine.begin() as connection:
            # Locking the player makes counting and inserting one atomic step.
            connection.execute(
                select(players.c.id).where(players.c.id == entry.player_id).with_for_update()
            )
            entered = connection.scalar(
                select(func.count())
                .select_from(entries)
                .where(
                    entries.c.player_id == entry.player_id,
                    entries.c.target_date == entry.target_date,
                )
            )
            if (entered or 0) >= limit:
                return False
            statement = insert(entries).values(
                player_id=entry.player_id,
                target_date=entry.target_date,
                number=entry.number,
                origin=entry.origin,
                entered_at=entry.entered_at,
            )
            inserted = connection.scalar(statement.on_conflict_do_nothing().returning(entries.c.id))
            return inserted is not None

    def open_entries(self, until: date) -> Sequence[Entry]:
        statement = select(entries).where(
            entries.c.points.is_(None), entries.c.target_date <= until
        )
        with self._engine.connect() as connection:
            return [_to_entry(row) for row in connection.execute(statement)]

    def settle(self, settled: Sequence[Entry]) -> None:
        with self._engine.begin() as connection:
            for entry in settled:
                connection.execute(
                    update(entries)
                    .where(
                        entries.c.player_id == entry.player_id,
                        entries.c.target_date == entry.target_date,
                        entries.c.number == entry.number,
                    )
                    .values(points=entry.points, prizes=[prize.value for prize in entry.prizes])
                )

    def standings(self, limit: int) -> Sequence[Standing]:
        draws = (
            select(
                entries.c.player_id,
                func.coalesce(func.max(entries.c.points), 0).label("points"),
                func.count().label("entries"),
            )
            .group_by(entries.c.player_id, entries.c.target_date)
            .subquery()
        )
        points, entered = func.sum(draws.c.points), func.sum(draws.c.entries)
        statement = (
            select(players, points.label("points"), entered.label("entries"))
            .join(draws, draws.c.player_id == players.c.id)
            .group_by(players.c.id)
            .order_by(points.desc(), entered, players.c.created_at)
            .limit(limit)
        )
        with self._engine.connect() as connection:
            return [
                Standing(Player(row.id, row.handle, PlayerKind(row.kind)), row.points, row.entries)
                for row in connection.execute(statement)
            ]

    def best_points(self, player_id: UUID) -> dict[date, int]:
        statement = (
            select(entries.c.target_date, func.max(entries.c.points))
            .where(entries.c.player_id == player_id, entries.c.points.is_not(None))
            .group_by(entries.c.target_date)
        )
        with self._engine.connect() as connection:
            return {row[0]: row[1] for row in connection.execute(statement)}


def _to_entry(row: Row[Any]) -> Entry:
    return Entry(
        player_id=row.player_id,
        target_date=row.target_date,
        number=row.number,
        origin=row.origin,
        entered_at=row.entered_at,
        points=row.points,
        prizes=tuple(Prize(value) for value in row.prizes),
    )
