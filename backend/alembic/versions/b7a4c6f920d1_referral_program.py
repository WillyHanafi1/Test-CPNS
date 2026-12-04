"""Add referral attribution and individual package access."""
import hashlib
import hmac
import secrets

from alembic import op
import sqlalchemy as sa


revision = "b7a4c6f920d1"
down_revision = "a8f3d91c4e20"
branch_labels = None
depends_on = None

ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"


def _canonical_hash(email, key):
    local, _, domain = email.strip().lower().rpartition("@")
    if domain in {"gmail.com", "googlemail.com"}:
        domain = "gmail.com"
        local = local.split("+", 1)[0].replace(".", "")
    value = f"referral:email:{local}@{domain}"
    return hmac.new(key.encode(), value.encode(), hashlib.sha256).hexdigest()


def upgrade():
    from backend.config import settings
    conn = op.get_bind()
    pg = conn.dialect.name == "postgresql"
    if pg:
        # Old app instances may still create accounts between migration and deploy.
        op.execute("""
            CREATE FUNCTION tocpns_new_referral_code() RETURNS varchar
            LANGUAGE sql VOLATILE AS $$
                SELECT string_agg(substr('23456789ABCDEFGHJKMNPQRSTVWXYZ',
                    1 + get_byte(seed, idx) % 30, 1), '' ORDER BY idx)
                FROM (SELECT uuid_send(gen_random_uuid()) AS seed) entropy,
                     generate_series(8, 15) AS positions(idx)
            $$
        """)
    with op.batch_alter_table("users") as b:
        b.add_column(sa.Column("referral_code", sa.String(16), nullable=True))
        b.add_column(sa.Column("referred_by_id", sa.Uuid(), nullable=True))
        b.add_column(sa.Column("canonical_email_hash", sa.String(64), nullable=True))
        b.create_foreign_key("fk_users_referred_by", "users", ["referred_by_id"], ["id"])
        b.create_index("ix_users_referred_by_id", ["referred_by_id"])
        b.create_index("ix_users_canonical_email_hash", ["canonical_email_hash"])

    users = sa.table("users", sa.column("id", sa.Uuid()), sa.column("email", sa.String()),
                     sa.column("referral_code", sa.String()), sa.column("canonical_email_hash", sa.String()))
    codes = set()
    for existing in conn.execute(sa.select(users.c.id, users.c.email)).all():
        code = "".join(secrets.choice(ALPHABET) for _ in range(8))
        while code in codes:
            code = "".join(secrets.choice(ALPHABET) for _ in range(8))
        codes.add(code)
        conn.execute(users.update().where(users.c.id == existing.id).values(
            referral_code=code, canonical_email_hash=_canonical_hash(existing.email, settings.SECRET_KEY)))
    with op.batch_alter_table("users") as b:
        b.alter_column("referral_code", existing_type=sa.String(16), nullable=False,
                       server_default=sa.text("tocpns_new_referral_code()") if pg else None)
        b.create_index("ix_users_referral_code", ["referral_code"], unique=True)

    with op.batch_alter_table("packages") as b:
        b.add_column(sa.Column("referral_tier", sa.Integer(), nullable=True))
        b.add_column(sa.Column("pre_referral_premium", sa.Boolean(), nullable=True))
        b.create_unique_constraint("uq_package_referral_tier", ["referral_tier"])
    packs = sa.table("packages", sa.column("id", sa.Uuid()), sa.column("title", sa.String()),
                     sa.column("is_premium", sa.Boolean()), sa.column("is_active", sa.Boolean()),
                     sa.column("is_published", sa.Boolean()), sa.column("pre_referral_premium", sa.Boolean()),
                     sa.column("referral_tier", sa.Integer()))
    for tier in (1, 2, 3):
        match = conn.execute(sa.select(packs.c.id).where(
            packs.c.title == f"Tryout SKD CPNS 2026 #{tier}", packs.c.is_active.is_(True),
            packs.c.is_published.is_(True))).scalar_one_or_none()
        if match is not None:
            conn.execute(packs.update().where(packs.c.id == match).values(
                referral_tier=tier, pre_referral_premium=packs.c.is_premium, is_premium=(tier != 1)))

    op.create_table("referral_identities",
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("fingerprint", sa.String(64), primary_key=True),
        sa.Column("device_hash", sa.String(64)), sa.Column("ip_agent_hash", sa.String(64)),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("referrals",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("referrer_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("referee_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("referral_code_used", sa.String(16), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("reject_reason", sa.String(60)),
        sa.Column("signup_ip_hash", sa.String(64)), sa.Column("ip_agent_hash", sa.String(64)),
        sa.Column("device_hash", sa.String(64)),
        sa.Column("referrer_was_pro", sa.Boolean(), nullable=False),
        sa.Column("qualified_at", sa.DateTime(timezone=True)),
        sa.Column("qualification_session_id", sa.Uuid(), sa.ForeignKey("exam_sessions.id"), unique=True),
        sa.Column("pro_reward_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("status IN ('pending','qualified','rejected')", name="check_referral_status"),
        sa.CheckConstraint("pro_reward_days IN (0,30)", name="check_referral_pro_days"))
    op.create_index("ix_referrals_referrer_id", "referrals", ["referrer_id"])
    op.create_index("ix_referrals_status", "referrals", ["status"])
    op.create_index("ix_referrals_ip_created", "referrals", ["signup_ip_hash", "created_at"])
    op.create_index("ix_referrals_inviter_qualified", "referrals", ["referrer_id", "qualified_at"])
    op.create_table("user_package_unlocks",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("package_id", sa.Uuid(), sa.ForeignKey("packages.id"), nullable=False, index=True),
        sa.Column("source", sa.String(24), nullable=False),
        sa.Column("referral_id", sa.Uuid(), sa.ForeignKey("referrals.id")),
        sa.Column("granted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("user_id", "package_id", name="uq_user_package_unlock"),
        sa.CheckConstraint("source IN ('referral_referrer','referral_referee','admin_grant')", name="check_unlock_source"))
    if pg:
        # Supabase may grant its public Data API roles access to new tables.
        tables = "referrals, referral_identities, user_package_unlocks"
        for table in tables.split(", "):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"REVOKE ALL ON {tables} FROM PUBLIC")
        op.execute(f"""
            DO $body$
            DECLARE api_role name;
            BEGIN
              FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
                EXECUTE format('REVOKE ALL ON {tables} FROM %I', api_role);
              END LOOP;
            END $body$;
        """)


def downgrade():
    op.drop_table("user_package_unlocks")
    op.drop_table("referrals")
    op.drop_table("referral_identities")
    op.execute("UPDATE packages SET is_premium = pre_referral_premium WHERE pre_referral_premium IS NOT NULL")
    with op.batch_alter_table("packages") as b:
        b.drop_constraint("uq_package_referral_tier", type_="unique")
        b.drop_column("referral_tier")
        b.drop_column("pre_referral_premium")
    with op.batch_alter_table("users") as b:
        b.drop_index("ix_users_referral_code")
        b.drop_index("ix_users_canonical_email_hash")
        b.drop_index("ix_users_referred_by_id")
        b.drop_constraint("fk_users_referred_by", type_="foreignkey")
        b.drop_column("referral_code")
        b.drop_column("canonical_email_hash")
        b.drop_column("referred_by_id")
    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP FUNCTION tocpns_new_referral_code()")
