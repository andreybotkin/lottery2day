"""initial schema"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

SEAL_FORECASTS = """
CREATE FUNCTION reject_forecast_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Forecasts are sealed and cannot be changed or deleted';
END;
$$;
CREATE TRIGGER forecasts_are_sealed
    BEFORE UPDATE OR DELETE OR TRUNCATE ON forecasts
    FOR EACH STATEMENT EXECUTE FUNCTION reject_forecast_change();
"""


def upgrade() -> None:
    op.create_table(
        "draws",
        sa.Column("held_on", sa.Date(), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("held_on", name=op.f("pk_draws")),
    )
    op.create_table(
        "forecasts",
        sa.Column("target_date", sa.Date(), nullable=False),
        sa.Column("origin", sa.String(length=16), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("seal", sa.String(length=64), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.PrimaryKeyConstraint("target_date", name=op.f("pk_forecasts")),
    )
    op.create_table(
        "players",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("handle", sa.String(length=64), nullable=False),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_players")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_players_token_hash")),
    )
    op.create_table(
        "training_runs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("verdict", sa.String(length=16), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_training_runs")),
    )
    op.create_index(
        op.f("ix_training_runs_finished_at"), "training_runs", ["finished_at"], unique=False
    )
    op.create_table(
        "tickets",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("target_date", sa.Date(), nullable=False),
        sa.Column("number", sa.String(length=6), nullable=False),
        sa.Column("origin", sa.String(length=32), nullable=False),
        sa.Column("entered_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("points", sa.Integer(), nullable=True),
        sa.Column(
            "prizes", postgresql.JSONB(astext_type=sa.Text()), server_default="[]", nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["player_id"], ["players.id"], name=op.f("fk_tickets_player_id"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_tickets")),
        sa.UniqueConstraint(
            "player_id", "target_date", "number", name=op.f("uq_tickets_player_id")
        ),
    )
    op.create_index(
        "ix_tickets_target_date_points", "tickets", ["target_date", "points"], unique=False
    )
    op.execute(SEAL_FORECASTS)


def downgrade() -> None:
    op.drop_index("ix_tickets_target_date_points", table_name="tickets")
    op.drop_table("tickets")
    op.drop_index(op.f("ix_training_runs_finished_at"), table_name="training_runs")
    op.drop_table("training_runs")
    op.drop_table("players")
    op.drop_table("forecasts")
    op.drop_table("draws")
    op.execute("DROP FUNCTION reject_forecast_change")
