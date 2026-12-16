"""Enrich exam analytics tables with structured columns for Stages 5-9."""
from alembic import op
import sqlalchemy as sa

revision = "c91f4d2e8a31"
down_revision = "ebc2186a7f10"
branch_labels = None
depends_on = None


def upgrade():
    dialect = op.get_bind().dialect.name
    postgres = dialect == "postgresql"
    if postgres:
        op.execute("SET LOCAL lock_timeout = '2s'")

    op.add_column(
        "exam_session_analytics",
        sa.Column("materialized_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.add_column(
        "exam_question_analytics",
        sa.Column("segment", sa.String(16), nullable=False, server_default=""),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("topic", sa.String(100), nullable=True),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("max_points", sa.Integer(), nullable=False, server_default="5"),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("delta", sa.Integer(), nullable=True),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("skipped", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("doubted", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("first_answer_ms", sa.Integer(), nullable=True),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("review_ms", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "exam_question_analytics",
        sa.Column("is_complete", sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    # Backfill structured columns for any already-materialized rows.
    if postgres:
        op.execute("""
            UPDATE exam_question_analytics AS q
            SET
                segment = COALESCE(q.metrics->>'segment', ''),
                topic = NULLIF(q.metrics->>'topic', ''),
                max_points = COALESCE(NULLIF(q.metrics->>'max_points', '')::integer, 5),
                delta = NULLIF(q.metrics->>'delta', '')::integer,
                skipped = COALESCE((q.metrics->>'skipped')::boolean, false),
                doubted = COALESCE((q.metrics->>'doubted')::boolean, false),
                first_answer_ms = NULLIF(q.metrics->>'first_answer_ms', '')::integer,
                review_ms = COALESCE(NULLIF(q.metrics->>'review_ms', '')::integer, 0),
                is_complete = COALESCE((s.summary->>'complete')::boolean, false)
            FROM exam_session_analytics AS s
            WHERE s.session_id = q.session_id
        """)
        op.execute("""
            UPDATE exam_session_analytics
            SET materialized_at = now()
            WHERE summary IS NOT NULL
        """)
    else:
        op.execute("""
            UPDATE exam_question_analytics
            SET
                segment = COALESCE(json_extract(metrics, '$.segment'), ''),
                topic = json_extract(metrics, '$.topic'),
                max_points = COALESCE(CAST(json_extract(metrics, '$.max_points') AS INTEGER), 5),
                delta = CAST(json_extract(metrics, '$.delta') AS INTEGER),
                skipped = COALESCE(CAST(json_extract(metrics, '$.skipped') AS INTEGER), 0),
                doubted = COALESCE(CAST(json_extract(metrics, '$.doubted') AS INTEGER), 0),
                first_answer_ms = CAST(json_extract(metrics, '$.first_answer_ms') AS INTEGER),
                review_ms = COALESCE(CAST(json_extract(metrics, '$.review_ms') AS INTEGER), 0),
                is_complete = COALESCE(
                    (SELECT CAST(json_extract(s.summary, '$.complete') AS INTEGER)
                     FROM exam_session_analytics s
                     WHERE s.session_id = exam_question_analytics.session_id),
                    0
                )
        """)
        op.execute("""
            UPDATE exam_session_analytics
            SET materialized_at = CURRENT_TIMESTAMP
            WHERE summary IS NOT NULL
        """)

    op.create_index(
        "ix_exam_q_analytics_rev_complete",
        "exam_question_analytics",
        ["revision_id", "is_complete", "question_id"],
    )
    op.create_index(
        "ix_exam_session_analytics_pending",
        "exam_session_analytics",
        ["session_id"],
        postgresql_where=sa.text("materialized_at IS NULL"),
        sqlite_where=sa.text("materialized_at IS NULL"),
    )


def downgrade():
    op.drop_index("ix_exam_session_analytics_pending", table_name="exam_session_analytics")
    op.drop_index("ix_exam_q_analytics_rev_complete", table_name="exam_question_analytics")
    for col in (
        "is_complete",
        "review_ms",
        "first_answer_ms",
        "doubted",
        "skipped",
        "delta",
        "max_points",
        "topic",
        "segment",
    ):
        op.drop_column("exam_question_analytics", col)
    op.drop_column("exam_session_analytics", "materialized_at")
