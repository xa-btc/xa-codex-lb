"""Join XA connection attribution with upstream cache-write and model-source history."""

revision = "20261211_010000_merge_xa_connection_owner"
down_revision = (
    "20261129_000000_request_connection_owner",
    "20261211_000000_merge_cache_write_and_model_source_heads",
)
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
