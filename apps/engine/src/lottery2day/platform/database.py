"""The relational schema and the engine factory."""

from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
    UniqueConstraint,
    Uuid,
    create_engine,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB

metadata = MetaData(
    naming_convention={
        "pk": "pk_%(table_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ix": "ix_%(table_name)s_%(column_0_name)s",
    }
)

draws = Table(
    "draws",
    metadata,
    Column("held_on", Date, primary_key=True),
    Column("content", JSONB, nullable=False),
    Column(
        "updated_at",
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    ),
)

# Append-only: a trigger in the first migration rejects updates and deletes.
forecasts = Table(
    "forecasts",
    metadata,
    Column("target_date", Date, primary_key=True),
    Column("origin", String(16), nullable=False),
    Column("published_at", DateTime(timezone=True), nullable=False),
    Column("seal", String(64), nullable=False),
    Column("content", JSONB, nullable=False),
)

training_runs = Table(
    "training_runs",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("finished_at", DateTime(timezone=True), nullable=False, index=True),
    Column("verdict", String(16), nullable=False),
    Column("content", JSONB, nullable=False),
    # The weights of a network that became the champion.
    Column("network", LargeBinary),
)

players = Table(
    "players",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("handle", String(64), nullable=False),
    Column("kind", String(16), nullable=False),
    Column("token_hash", String(64), nullable=False, unique=True),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=func.now()),
)

# The arena calls them entries. The table keeps its first name, so that a release never needs both.
entries = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("player_id", Uuid, ForeignKey("players.id", ondelete="CASCADE"), nullable=False),
    Column("target_date", Date, nullable=False),
    Column("number", String(6), nullable=False),
    Column("origin", String(32), nullable=False),
    Column("entered_at", DateTime(timezone=True), nullable=False),
    Column("points", Integer),
    Column("prizes", JSONB, nullable=False, server_default="[]"),
    UniqueConstraint("player_id", "target_date", "number"),
    Index("ix_tickets_target_date_points", "target_date", "points"),
)


def build_engine(url: str) -> Engine:
    return create_engine(url, pool_size=5, max_overflow=5, pool_pre_ping=True, pool_recycle=1800)
