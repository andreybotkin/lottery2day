"""Players and tickets in PostgreSQL."""

from collections.abc import Sequence
from datetime import date
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, Row, func, select, update
from sqlalchemy.dialects.postgresql import insert

from lottery2day.arena.domain.model import Player, PlayerKind, Ticket
from lottery2day.arena.domain.ports import Standing
from lottery2day.draws.domain.model import Prize
from lottery2day.platform.database import players, tickets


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

    def tickets_of(self, player_id: UUID) -> Sequence[Ticket]:
        statement = (
            select(tickets).where(tickets.c.player_id == player_id).order_by(tickets.c.id.desc())
        )
        with self._engine.connect() as connection:
            return [_to_ticket(row) for row in connection.execute(statement)]

    def add_ticket(self, ticket: Ticket, *, limit: int) -> bool:
        with self._engine.begin() as connection:
            # Locking the player makes counting and inserting one atomic step.
            connection.execute(
                select(players.c.id).where(players.c.id == ticket.player_id).with_for_update()
            )
            entered = connection.scalar(
                select(func.count())
                .select_from(tickets)
                .where(
                    tickets.c.player_id == ticket.player_id,
                    tickets.c.target_date == ticket.target_date,
                )
            )
            if (entered or 0) >= limit:
                return False
            statement = insert(tickets).values(
                player_id=ticket.player_id,
                target_date=ticket.target_date,
                number=ticket.number,
                origin=ticket.origin,
                entered_at=ticket.entered_at,
            )
            inserted = connection.scalar(statement.on_conflict_do_nothing().returning(tickets.c.id))
            return inserted is not None

    def open_tickets(self, until: date) -> Sequence[Ticket]:
        statement = select(tickets).where(
            tickets.c.points.is_(None), tickets.c.target_date <= until
        )
        with self._engine.connect() as connection:
            return [_to_ticket(row) for row in connection.execute(statement)]

    def settle(self, settled: Sequence[Ticket]) -> None:
        with self._engine.begin() as connection:
            for ticket in settled:
                connection.execute(
                    update(tickets)
                    .where(
                        tickets.c.player_id == ticket.player_id,
                        tickets.c.target_date == ticket.target_date,
                        tickets.c.number == ticket.number,
                    )
                    .values(points=ticket.points, prizes=[prize.value for prize in ticket.prizes])
                )

    def standings(self, limit: int) -> Sequence[Standing]:
        points = func.coalesce(func.sum(tickets.c.points), 0)
        entered = func.count(tickets.c.id)
        statement = (
            select(players, points.label("points"), entered.label("tickets"))
            .join(tickets, tickets.c.player_id == players.c.id)
            .group_by(players.c.id)
            .order_by(points.desc(), entered, players.c.created_at)
            .limit(limit)
        )
        with self._engine.connect() as connection:
            return [
                Standing(Player(row.id, row.handle, PlayerKind(row.kind)), row.points, row.tickets)
                for row in connection.execute(statement)
            ]

    def best_points(self, player_id: UUID) -> dict[date, int]:
        statement = (
            select(tickets.c.target_date, func.max(tickets.c.points))
            .where(tickets.c.player_id == player_id, tickets.c.points.is_not(None))
            .group_by(tickets.c.target_date)
        )
        with self._engine.connect() as connection:
            return {row[0]: row[1] for row in connection.execute(statement)}


def _to_ticket(row: Row[Any]) -> Ticket:
    return Ticket(
        player_id=row.player_id,
        target_date=row.target_date,
        number=row.number,
        origin=row.origin,
        entered_at=row.entered_at,
        points=row.points,
        prizes=tuple(Prize(value) for value in row.prizes),
    )
