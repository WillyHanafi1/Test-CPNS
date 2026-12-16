"""Per-session and per-question analytics for modern attempts."""
from alembic import op
import sqlalchemy as sa

revision = "ebc2186a7f10"
down_revision = "b7a4c6f920d1"
branch_labels = None
depends_on = None


def upgrade():
    postgres = op.get_bind().dialect.name == "postgresql"
    if postgres:
        op.execute("SET LOCAL lock_timeout = '2s'")
    op.create_table(
        "exam_session_analytics",
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("exam_sessions.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("events", sa.JSON(), nullable=False),
        sa.Column("cursors", sa.JSON(), nullable=False),
        sa.Column("complete", sa.Boolean(), nullable=False),
        sa.Column("summary", sa.JSON(none_as_null=True), nullable=True),
    )
    op.create_table(
        "exam_question_analytics",
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("exam_session_analytics.session_id", ondelete="CASCADE"), primary_key=True),
        sa.Column("question_id", sa.Uuid(), primary_key=True),
        sa.Column("revision_id", sa.Uuid(), nullable=False),
        sa.Column("active_ms", sa.Integer(), nullable=False),
        sa.Column("visits", sa.Integer(), nullable=False),
        sa.Column("changes", sa.Integer(), nullable=False),
        sa.Column("points", sa.Integer(), nullable=False),
        sa.Column("metrics", sa.JSON(), nullable=False),
    )
    op.create_index("ix_exam_activity_revision_question", "exam_question_analytics", ["revision_id", "question_id"])
    if postgres:
        # Only the backend may access answer histories, including on Supabase.
        op.execute("ALTER TABLE exam_session_analytics ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE exam_question_analytics ENABLE ROW LEVEL SECURITY")
        op.execute("REVOKE ALL ON exam_session_analytics, exam_question_analytics FROM PUBLIC")
        op.execute("""
            DO $block$
            DECLARE api_role name;
            BEGIN
                FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
                    EXECUTE format(
                        'REVOKE ALL ON exam_session_analytics, exam_question_analytics FROM %I', api_role
                    );
                END LOOP;
            END;
            $block$;
        """)


def downgrade():
    op.drop_table("exam_question_analytics")
    op.drop_table("exam_session_analytics")
