"""Record Windows loopback connection ownership on request logs."""

import sqlalchemy as sa
from alembic import op

revision = "20261129_000000_request_connection_owner"
down_revision = "20260918_000000_merge_scim_and_overflow_heads"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # A repaired Alembic ledger can replay this branch over an upgraded XA database.
    if any(column["name"] == "connection_owner" for column in sa.inspect(op.get_bind()).get_columns("request_logs")):
        return
    op.add_column("request_logs", sa.Column("connection_owner", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("request_logs", "connection_owner")
