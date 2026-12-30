"""keep every model

Every model that ever made the main forecast becomes an edition with its own record. All forecasts
published so far come from the first one, so they move into its record as they are, with their
seals. See ADR 0023.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

# An empty database has no founding run and gets its editions from the worker.
ENROL_THE_FIRST_MODEL = """
INSERT INTO editions (number, method, network, released_at)
SELECT 1, 'vote', network, '2026-12-29 08:10:00+00'
FROM training_runs
WHERE verdict = 'founding' AND network IS NOT NULL AND EXISTS (SELECT FROM forecasts)
ORDER BY id
LIMIT 1;

INSERT INTO edition_forecasts (edition, target_date, origin, published_at, seal, content)
SELECT number, target_date, origin, published_at, seal, content
FROM forecasts CROSS JOIN editions;
"""

PROTECT = """
CREATE TRIGGER editions_are_kept
    BEFORE UPDATE OR DELETE OR TRUNCATE ON editions
    FOR EACH STATEMENT EXECUTE FUNCTION reject_forecast_change();
CREATE TRIGGER edition_forecasts_are_sealed
    BEFORE UPDATE OR DELETE OR TRUNCATE ON edition_forecasts
    FOR EACH STATEMENT EXECUTE FUNCTION reject_forecast_change();
"""


def upgrade() -> None:
    op.create_table(
        "editions",
        sa.Column("number", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("method", sa.String(16), nullable=False),
        sa.Column("network", sa.LargeBinary(), nullable=False),
        sa.Column("released_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("number", name="pk_editions"),
    )
    op.create_table(
        "edition_forecasts",
        sa.Column("edition", sa.Integer(), nullable=False),
        sa.Column("target_date", sa.Date(), nullable=False),
        sa.Column("origin", sa.String(16), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("seal", sa.String(64), nullable=False),
        sa.Column("content", postgresql.JSONB(), nullable=False),
        sa.ForeignKeyConstraint(
            ["edition"], ["editions.number"], name="fk_edition_forecasts_edition"
        ),
        sa.PrimaryKeyConstraint("edition", "target_date", name="pk_edition_forecasts"),
    )
    op.execute(ENROL_THE_FIRST_MODEL)
    op.execute(PROTECT)


def downgrade() -> None:
    op.drop_table("edition_forecasts")
    op.drop_table("editions")
