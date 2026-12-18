"""Private, post-exam study notes and goals. No change to scored data."""

from alembic import op
import sqlalchemy as sa

revision = "3c9b1a25e8f4"
down_revision = "c91f4d2e8a31"
branch_labels = None
depends_on = None


def upgrade():
    postgres = op.get_bind().dialect.name == "postgresql"
    if postgres:
        op.execute("SET LOCAL lock_timeout = '3s'")
    op.create_table(
        "exam_study",
        sa.Column(
            "session_id",
            sa.Uuid(),
            sa.ForeignKey("exam_sessions.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("entries", sa.JSON(), nullable=False),
        sa.Column("goal", sa.JSON(none_as_null=True), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False),
    )
    if postgres:
        op.execute("ALTER TABLE exam_study ENABLE ROW LEVEL SECURITY")
        op.execute("REVOKE ALL ON exam_study FROM PUBLIC")
        op.execute("""
            DO $block$
            DECLARE api_role name;
            BEGIN
                FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
                    EXECUTE format('REVOKE ALL ON exam_study FROM %I', api_role);
                END LOOP;
            END;
            $block$;
        """)


def downgrade():
    op.drop_table("exam_study")
