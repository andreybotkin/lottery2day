"""Alembic environment: migrations run online against the configured database."""

from alembic import context

from lottery2day.platform.database import build_engine, metadata
from lottery2day.platform.settings import Settings

engine = build_engine(str(Settings().database_url))
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=metadata, compare_type=True)
    with context.begin_transaction():
        # Several pods may start at once; only one of them migrates at a time.
        connection.exec_driver_sql("SELECT pg_advisory_xact_lock(20270102)")
        context.run_migrations()
