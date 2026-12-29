"""start over with better models

A one-time exception to "a published forecast never changes", made in the first days of the site.
On 29 December 2026 every forecasting method was rewritten. No draw had taken place since the
launch, so the blind simulation and the only live forecast, for 2 January 2027, are published
again. The first versions move to ``retired_forecasts``, sealed like all others. See ADR 0009.
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RETIRE_FORECASTS = """
CREATE TABLE retired_forecasts AS SELECT *, now() AS retired_at FROM forecasts;
ALTER TABLE retired_forecasts ADD PRIMARY KEY (target_date);
CREATE TRIGGER retired_forecasts_are_sealed
    BEFORE UPDATE OR DELETE OR TRUNCATE ON retired_forecasts
    FOR EACH STATEMENT EXECUTE FUNCTION reject_forecast_change();

ALTER TABLE forecasts DISABLE TRIGGER forecasts_are_sealed;
DELETE FROM forecasts;
ALTER TABLE forecasts ENABLE TRIGGER forecasts_are_sealed;
"""

# The models enter new tickets with their new forecast. Human tickets stay.
WITHDRAW_MACHINE_TICKETS = """
DELETE FROM tickets USING players
WHERE players.id = tickets.player_id AND players.kind = 'machine' AND tickets.points IS NULL;
"""


def upgrade() -> None:
    op.execute(RETIRE_FORECASTS)
    op.execute(WITHDRAW_MACHINE_TICKETS)
    # Runs of the previous network say nothing about the new one.
    op.execute("DELETE FROM training_runs")
    op.add_column("training_runs", sa.Column("network", sa.LargeBinary(), nullable=True))


def downgrade() -> None:
    op.drop_column("training_runs", "network")
    op.execute("DROP TABLE retired_forecasts")
