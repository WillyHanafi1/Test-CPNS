"""Rehearse the additive migration against an empty, explicitly local test DB."""
import asyncio
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import uuid
import asyncpg
from alembic.config import Config
from alembic.script import ScriptDirectory

ROOT = Path(__file__).resolve().parents[2]
PORT = int(os.environ.get("LOCAL_PG_PORT", "55439"))
DB = "tocpns_migration_test"


async def prepare():
    admin = await asyncpg.connect(host="127.0.0.1", port=PORT, user="tocpns", password="development-only", database="postgres")
    try:
        if not await admin.fetchval("SELECT 1 FROM pg_database WHERE datname=$1", DB):
            await admin.execute("CREATE DATABASE tocpns_migration_test")
    finally:
        await admin.close()
    conn = await asyncpg.connect(host="127.0.0.1", port=PORT, user="tocpns", password="development-only", database=DB)
    try:
        if await conn.fetchval("SELECT count(*) FROM information_schema.tables WHERE table_schema='public'"):
            raise RuntimeError("Migration rehearsal DB must be empty; refusing to overwrite existing data")
        await conn.execute((ROOT/"infra/verification/schema-667ecbb432df.sql").read_text(encoding="utf-8"))
        user_id = uuid.uuid4()
        await conn.execute("""INSERT INTO users(id,email,hashed_password,is_active,role,auth_provider,is_pro,created_at)
            VALUES($1,'migration@example.com','synthetic-no-login',true,'participant','local',false,now())""", user_id)
        await conn.execute("""INSERT INTO user_transactions(id,user_id,transaction_type,payment_status,amount,is_anonymous,created_at)
            VALUES($1,$2,'donation','success',3000,false,now())""", uuid.uuid4(), user_id)
    finally:
        await conn.close()


async def seed_analytics():
    """Exercise the real v1 -> enriched backfill, including unfinished materialization."""
    conn = await asyncpg.connect(host="127.0.0.1", port=PORT, user="tocpns", password="development-only", database=DB)
    try:
        assert await conn.fetchval("SELECT version_num FROM alembic_version") == "ebc2186a7f10"
        user = await conn.fetchval("SELECT id FROM users")
        package, revision, question = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
        await conn.execute("""INSERT INTO packages
            (id,title,description,price,is_premium,category,is_published,is_weekly,is_active)
            VALUES($1,'Rehearsal','Synthetic',0,false,'Mix',true,false,true)""", package)
        await conn.execute("""INSERT INTO package_revisions (id,package_id,digest,payload,created_at)
            VALUES($1,$2,'test','{}',now())""", revision, package)
        for complete in (True, False, None):
            sid = uuid.uuid4()
            await conn.execute("""INSERT INTO exam_sessions
                (id,user_id,package_id,revision_id,start_time,total_score,score_twk,score_tiu,score_tkp,
                 status,is_preview,is_passed,ai_status)
                VALUES($1,$2,$3,$4,now(),5,0,5,0,'finished',false,false,'none')""", sid, user, package, revision)
            await conn.execute("""INSERT INTO exam_session_analytics
                (session_id,version,events,cursors,complete,summary)
                VALUES($1,1,'[[0,4000,1,"B"],[4000,6000,1,"A"]]','{}',$2,$3)""",
                sid, bool(complete), json.dumps({"complete": complete}) if complete is not None else None)
            if complete is not None:
                await conn.execute("""INSERT INTO exam_question_analytics
                    (session_id,question_id,revision_id,active_ms,visits,changes,points,metrics)
                    VALUES($1,$2,$3,6000,1,1,5,$4)""", sid, question, revision,
                    json.dumps(dict(segment="TIU", topic="Numerik", delta=5, first_answer_ms=4000,
                                    review_ms=0, doubted=True, skipped=False)))
    finally:
        await conn.close()


async def verify():
    conn = await asyncpg.connect(host="127.0.0.1", port=PORT, user="tocpns", password="development-only", database=DB)
    try:
        revision = await conn.fetchval("SELECT version_num FROM alembic_version")
        config = Config(str(ROOT / 'backend/alembic.ini'))
        config.set_main_option('script_location', str(ROOT / 'backend/alembic'))
        assert revision == ScriptDirectory.from_config(config).get_current_head()
        assert await conn.fetchval("SELECT relrowsecurity FROM pg_class WHERE oid = 'public.exam_study'::regclass")
        assert await conn.fetchval("SELECT count(*) FROM exam_study") == 0
        assert await conn.fetchval("SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learning_plans'::regclass")
        assert await conn.fetchval("SELECT count(*) FROM learning_plans") == 0
        assert await conn.fetchval("SELECT count(*) FROM users") == 1
        payment = await conn.fetchrow('SELECT amount,payment_status,paid_at FROM user_transactions')
        assert dict(payment) == {'amount': 3000, 'payment_status': 'success', 'paid_at': None}
        for table in ["exam_responses", "exam_jobs", "payment_events", "audit_events"]:
            assert await conn.fetchval(f"SELECT count(*) FROM {table}") == 0
        rows = await conn.fetch("""SELECT s.complete, s.summary IS NULL AS pending,
            s.materialized_at IS NOT NULL AS ready, json_array_length(s.events) AS n,
            e.total_score, q.* FROM exam_session_analytics s JOIN exam_sessions e ON e.id=s.session_id
            LEFT JOIN exam_question_analytics q USING (session_id)""")
        assert len(rows) == 3 and sum(r["pending"] for r in rows) == 1
        assert {r["is_complete"] for r in rows} == {True, False, None}
        for r in rows:
            assert r["total_score"] == 5 and r["n"] == 2 and r["ready"] != r["pending"]
            if not r["pending"]:
                assert r["is_complete"] == r["complete"] and r["segment"] == "TIU" and r["topic"] == "Numerik"
                assert r["first_answer_ms"] == 4000 and r["active_ms"] == 6000 and r["delta"] == 5
                assert r["doubted"] and not r["skipped"] and r["max_points"] == 5
        assert await conn.fetchval("""SELECT count(*) FROM pg_indexes WHERE schemaname='public'
            AND indexname IN ('ix_exam_q_analytics_rev_complete','ix_exam_session_analytics_pending')""") == 2
        assert await conn.fetchval("""
            SELECT count(*) FROM pg_class WHERE relrowsecurity
            AND relname IN ('exam_session_analytics', 'exam_question_analytics')
        """) == 2
        columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='exam_sessions'")
        assert {"revision_id", "writer_id", "writer_epoch", "submitted_at"}.issubset({r[0] for r in columns})
        payment_columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='user_transactions'")
        assert {"payment_environment", "payment_client_id", "payment_request_body", "payment_expires_at", "payment_checked_at", "paid_at"}.issubset({r[0] for r in payment_columns})
        q_analytics_columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='exam_question_analytics'")
        assert {"segment", "topic", "max_points", "delta", "skipped", "doubted", "first_answer_ms", "review_ms", "is_complete"}.issubset({r[0] for r in q_analytics_columns})
        s_analytics_columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='exam_session_analytics'")
        assert {"materialized_at"}.issubset({r[0] for r in s_analytics_columns})
        return {"revision": revision, "legacy_user_preserved": True,
                "legacy_success_preserved_without_invented_date": True, "analytics_backfill_verified": True}
    finally:
        await conn.close()


if __name__ == "__main__":
    started = time.monotonic()
    asyncio.run(prepare())
    env = os.environ.copy()
    env.update(DATABASE_URL=f"postgresql+asyncpg://tocpns:development-only@127.0.0.1:{PORT}/{DB}",
               SECRET_KEY="migration-rehearsal-only-not-production", ENV="development")
    command = [sys.executable, "-m", "alembic", "-c", "backend/alembic.ini", "upgrade"]
    subprocess.run([*command, "ebc2186a7f10"], cwd=ROOT, env=env, check=True)
    asyncio.run(seed_analytics())
    before = time.monotonic()
    subprocess.run([*command, "head"], cwd=ROOT, env=env, check=True)
    backfill = time.monotonic() - before
    report = {**asyncio.run(verify()), "elapsed_seconds": round(time.monotonic()-started, 2),
              "upgrade_from_v1_seconds": round(backfill, 2)}
    print(json.dumps(report))
