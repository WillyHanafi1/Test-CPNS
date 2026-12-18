"""Per-user adaptive practice, review queue and simulation benchmark."""

from alembic import op
import sqlalchemy as sa

revision = "58dbce843697"
down_revision = "3c9b1a25e8f4"
branch_labels = None
depends_on = None


def upgrade():
    postgres = op.get_bind().dialect.name == "postgresql"
    if postgres:
        op.execute("SET LOCAL lock_timeout = '3s'")
    op.create_table(
        "learning_plans",
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("profile", sa.String(24), nullable=False),
        sa.Column("progress", sa.JSON(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
    )
    if postgres:
        op.execute("ALTER TABLE learning_plans ENABLE ROW LEVEL SECURITY")
        op.execute("REVOKE ALL ON learning_plans FROM PUBLIC")
        op.execute("""
            DO $block$
            DECLARE api_role name;
            BEGIN
                FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
                    EXECUTE format('REVOKE ALL ON learning_plans FROM %I', api_role);
                END LOOP;
            END;
            $block$;
        """)


def downgrade():
    op.drop_table("learning_plans")
