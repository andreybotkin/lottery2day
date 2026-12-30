"""The relational schema and the engine factory."""

from sqlalchemy import (
    BigInteger,
    Column,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Identity,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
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

# Every model that ever made the main forecast. Append-only, like the forecasts.
editions = Table(
    "editions",
    metadata,
    Column("number", Integer, primary_key=True, autoincrement=False),
    Column("method", String(16), nullable=False),
    Column("network", LargeBinary, nullable=False),
    Column("released_at", DateTime(timezone=True), nullable=False),
)

# What each edition forecast, whether the site published it or not. Append-only as well.
edition_forecasts = Table(
    "edition_forecasts",
    metadata,
    Column("edition", ForeignKey("editions.number"), primary_key=True),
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

articles = Table(
    "articles",
    metadata,
    Column("slug", String(80), primary_key=True),
    Column("published_on", Date, nullable=False),
    Column("finding", String(16), nullable=False),
    # One entry per language: title, summary and a body in Markdown.
    Column("texts", JSONB, nullable=False),
    Column(
        "updated_at",
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    ),
)

# One row per request to the MCP server, without anything about the person behind it.
assistant_requests = Table(
    "assistant_requests",
    metadata,
    Column("id", BigInteger, Identity(always=True), primary_key=True),
    Column(
        "requested_at",
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        index=True,
    ),
    Column("method", String(64), nullable=False),
    Column("tool", String(64)),
    Column("arguments", JSONB, nullable=False),
    Column("outcome", String(16), nullable=False),
    Column("problem", String(300)),
    Column("duration_ms", Integer, nullable=False),
    Column("client", String(100)),
    Column("agent", String(100)),
)


def build_engine(url: str) -> Engine:
    return create_engine(url, pool_size=5, max_overflow=5, pool_pre_ping=True, pool_recycle=1800)
