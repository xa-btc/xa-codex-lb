"""Join XA connection attribution with upstream read snapshot history."""

revision = "20261213_000000_merge_xa_read_snapshots"
down_revision = (
    "20261211_010000_merge_xa_connection_owner",
    "20260909_070000_expand_telemetry_v2",
)
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
