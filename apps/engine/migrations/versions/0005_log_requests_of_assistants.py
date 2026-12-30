"""log requests of assistants

One row per request to the MCP server, without anything about the person behind it. See ADR 0022.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "assistant_requests",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column(
            "requested_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("method", sa.String(64), nullable=False),
        sa.Column("tool", sa.String(64), nullable=True),
        sa.Column("arguments", postgresql.JSONB(), nullable=False),
        sa.Column("outcome", sa.String(16), nullable=False),
        sa.Column("problem", sa.String(300), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=False),
        sa.Column("client", sa.String(100), nullable=True),
        sa.Column("agent", sa.String(100), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_assistant_requests"),
    )
    op.create_index(
        "ix_assistant_requests_requested_at", "assistant_requests", ["requested_at"], unique=False
    )


def downgrade() -> None:
    op.drop_table("assistant_requests")
