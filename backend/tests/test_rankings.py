"""Comprehensive edge-case tests for first-attempt, PG-priority, cached rankings."""
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.core import redis_service as rs_module
from backend.core.redis_service import redis_service
from backend.models.models import ExamSession, Package, Question, User, UserProfile
from backend.services import exams as durable
from backend.services.rankings import (
    invalidate_ranking_cache,
    ranking,
    ranking_cache_key,
)
from backend.tests.conftest import mock_redis


@pytest.fixture(autouse=True)
def _use_mock_redis():
    mock_redis.clear()
    original = type(rs_module.redis_service).redis
    type(rs_module.redis_service).redis = property(lambda self: mock_redis)
    try:
        yield
    finally:
        type(rs_module.redis_service).redis = original
        mock_redis.clear()


async def _publish(db_session, package):
    loaded = await db_session.scalar(
        select(Package)
        .where(Package.id == package.id)
        .options(selectinload(Package.questions).selectinload(Question.options))
    )
    return await durable.publish_revision(db_session, loaded)


def _make_session(
    user,
    package,
    revision_id,
    *,
    total=0,
    twk=0,
    tiu=0,
    tkp=0,
    is_passed=False,
    status="finished",
    is_preview=False,
    start_time=None,
):
    ts = start_time or datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)
    return ExamSession(
        user_id=user.id,
        package_id=package.id,
        revision_id=revision_id,
        start_time=ts,
        end_time=ts + timedelta(minutes=30),
        status=status,
        is_preview=is_preview,
        total_score=total,
        score_twk=twk,
        score_tiu=tiu,
        score_tkp=tkp,
        is_passed=is_passed,
    )


async def test_first_attempt_lock_ignores_both_higher_and_lower_repeat_attempts(
    db_session, test_package_with_questions
):
    rev = await _publish(db_session, test_package_with_questions)
    u_improve = User(email="improve@example.test", hashed_password="x")
    u_drop = User(email="drop@example.test", hashed_password="x")
    db_session.add_all([u_improve, u_drop])
    await db_session.flush()
    db_session.add_all([
        UserProfile(user_id=u_improve.id, full_name="Andi Saputra"),
        UserProfile(user_id=u_drop.id, full_name="Budi Pratama"),
    ])
    t0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)

    # u_improve: 1st = 360 (Lulus PG), 2nd = 540 (Lulus PG) -> MUST stay 360.
    db_session.add(_make_session(
        u_improve, test_package_with_questions, rev.id,
        total=360, twk=80, tiu=95, tkp=185, is_passed=True, start_time=t0,
    ))
    db_session.add(_make_session(
        u_improve, test_package_with_questions, rev.id,
        total=540, twk=145, tiu=175, tkp=220, is_passed=True, start_time=t0 + timedelta(hours=2),
    ))
    # u_drop: 1st = 440 (Lulus PG), 2nd = 210 (Belum Lulus PG) -> MUST stay 440.
    db_session.add(_make_session(
        u_drop, test_package_with_questions, rev.id,
        total=440, twk=110, tiu=135, tkp=195, is_passed=True, start_time=t0 + timedelta(minutes=5),
    ))
    db_session.add(_make_session(
        u_drop, test_package_with_questions, rev.id,
        total=210, twk=40, tiu=50, tkp=120, is_passed=False, start_time=t0 + timedelta(hours=3),
    ))
    await db_session.commit()

    res = await ranking(db_session, test_package_with_questions.id, u_improve.id, rev.id)
    assert res["total_participants"] == 2
    assert [(r["rank"], r["name"], r["score"], r["is_passed"]) for r in res["rows"]] == [
        (1, "Budi P.", 440, True),
        (2, "Kamu", 360, True),
    ]
    assert res["current_user"]["score"] == 360
    assert res["current_user"]["rank"] == 2


async def test_earlier_unfinished_attempt_is_ignored_until_finished(
    db_session, test_package_with_questions
):
    rev = await _publish(db_session, test_package_with_questions)
    user = User(email="unfinished@example.test", hashed_password="x")
    db_session.add(user)
    await db_session.flush()
    t0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)

    # Earlier ongoing & processing sessions must not block or mask a finished attempt.
    db_session.add(_make_session(
        user, test_package_with_questions, rev.id,
        total=500, is_passed=True, status="ongoing", start_time=t0,
    ))
    db_session.add(_make_session(
        user, test_package_with_questions, rev.id,
        total=490, is_passed=True, status="processing", start_time=t0 + timedelta(minutes=1),
    ))
    db_session.add(_make_session(
        user, test_package_with_questions, rev.id,
        total=380, twk=85, tiu=110, tkp=185, is_passed=True, status="finished",
        start_time=t0 + timedelta(minutes=10),
    ))
    await db_session.commit()

    res = await ranking(db_session, test_package_with_questions.id, user.id, rev.id)
    assert res["total_participants"] == 1
    assert res["current_user"]["score"] == 380


async def test_passing_grade_priority_and_bkn_tiebreaker_cascade(
    db_session, test_package_with_questions
):
    rev = await _publish(db_session, test_package_with_questions)
    specs = [
        # (email, name, total, twk, tiu, tkp, is_passed, expected_rank)
        ("pg_tkp@example.test", "Alfa A", 400, 90, 110, 200, True, 1),
        ("pg_tiu@example.test", "Beta B", 400, 85, 120, 195, True, 2),
        ("pg_tie1@example.test", "Cici C", 400, 90, 115, 195, True, 3),
        ("pg_tie2@example.test", "Dedi D", 400, 90, 115, 195, True, 3),
        ("pg_low@example.test", "Eka E", 311, 65, 80, 166, True, 5),
        ("fail_hi@example.test", "Fajar F", 450, 150, 75, 225, False, 6),
        ("fail_lo@example.test", "Gita G", 390, 120, 70, 200, False, 7),
    ]
    users = []
    for idx, (email, name, total, twk, tiu, tkp, passed, _) in enumerate(specs):
        u = User(email=email, hashed_password="x")
        db_session.add(u)
        await db_session.flush()
        db_session.add(UserProfile(user_id=u.id, full_name=name))
        db_session.add(_make_session(
            u, test_package_with_questions, rev.id,
            total=total, twk=twk, tiu=tiu, tkp=tkp, is_passed=passed,
            start_time=datetime(2026, 12, 1, 8, idx, tzinfo=timezone.utc),
        ))
        users.append(u)
    await db_session.commit()

    res = await ranking(db_session, test_package_with_questions.id, users[0].id, rev.id)
    assert res["total_participants"] == len(specs)
    actual_ranks = [r["rank"] for r in res["rows"]]
    expected_ranks = [s[-1] for s in specs]
    assert actual_ranks == expected_ranks
    # Bare-minimum Passing Grade (311) must outrank non-passing 450.
    assert res["rows"][4]["score"] == 311 and res["rows"][4]["is_passed"] is True
    assert res["rows"][5]["score"] == 450 and res["rows"][5]["is_passed"] is False


async def test_null_scores_and_null_is_passed_sort_last_safely(
    db_session, test_package_with_questions
):
    rev = await _publish(db_session, test_package_with_questions)
    u_normal = User(email="normal@example.test", hashed_password="x")
    u_null = User(email="nullrow@example.test", hashed_password="x")
    db_session.add_all([u_normal, u_null])
    await db_session.flush()

    db_session.add(_make_session(
        u_normal, test_package_with_questions, rev.id,
        total=50, twk=20, tiu=10, tkp=20, is_passed=False,
    ))
    db_session.add(ExamSession(
        user_id=u_null.id,
        package_id=test_package_with_questions.id,
        revision_id=rev.id,
        start_time=datetime(2026, 12, 1, 8, 5, tzinfo=timezone.utc),
        end_time=datetime(2026, 12, 1, 8, 35, tzinfo=timezone.utc),
        status="finished",
        is_preview=False,
        total_score=None,
        score_twk=None,
        score_tiu=None,
        score_tkp=None,
        is_passed=None,
    ))
    await db_session.commit()

    res = await ranking(db_session, test_package_with_questions.id, u_null.id, rev.id)
    assert res["total_participants"] == 2
    assert res["rows"][0]["score"] == 50
    assert res["rows"][1]["name"] == "Kamu"
    assert res["rows"][1]["score"] == 0
    assert res["rows"][1]["is_passed"] is False


async def test_large_leaderboard_beyond_top_50_and_non_participant_viewer(
    db_session, test_package_with_questions
):
    rev = await _publish(db_session, test_package_with_questions)
    t0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)
    users = []
    for i in range(55):
        u = User(email=f"p{i}@example.test", hashed_password="x")
        db_session.add(u)
        users.append(u)
    bystander = User(email="bystander@example.test", hashed_password="x")
    db_session.add(bystander)
    await db_session.flush()

    for i, u in enumerate(users):
        score_val = 500 - i * 3
        db_session.add(_make_session(
            u, test_package_with_questions, rev.id,
            total=score_val, twk=100, tiu=120, tkp=score_val - 220,
            is_passed=(score_val >= 390),
            start_time=t0 + timedelta(seconds=i),
        ))
    await db_session.commit()

    # Participant ranked #53 (outside Top 50) still receives accurate rank & score.
    tail_user = users[52]
    res_tail = await ranking(
        db_session, test_package_with_questions.id, tail_user.id, rev.id, limit=10
    )
    assert res_tail["total_participants"] == 55
    assert len(res_tail["rows"]) == 10
    assert res_tail["current_user"]["rank"] == 53
    assert res_tail["current_user"]["name"] == "Kamu"
    assert all(r["name"] != "Kamu" for r in res_tail["rows"])

    # Full request is capped at 50 rows.
    res_full = await ranking(
        db_session, test_package_with_questions.id, users[0].id, rev.id, limit=100
    )
    assert len(res_full["rows"]) == 50
    assert res_full["rows"][0]["name"] == "Kamu"

    # Non-participant viewer hits cache cleanly and sees current_user=None.
    res_bystander = await ranking(
        db_session, test_package_with_questions.id, bystander.id, rev.id, limit=10
    )
    assert res_bystander["total_participants"] == 55
    assert len(res_bystander["rows"]) == 10
    assert res_bystander["current_user"] is None
    assert all(r["name"] != "Kamu" for r in res_bystander["rows"])


async def test_redis_cache_personalizes_viewer_and_invalidates_on_score(
    db_session, test_package_with_questions
):
    rev = await _publish(db_session, test_package_with_questions)
    u1 = User(email="u1@example.test", hashed_password="x")
    u2 = User(email="u2@example.test", hashed_password="x")
    u3 = User(email="u3@example.test", hashed_password="x")
    db_session.add_all([u1, u2, u3])
    await db_session.flush()
    db_session.add_all([
        UserProfile(user_id=u1.id, full_name="Nadia Kusuma"),
        UserProfile(user_id=u2.id, full_name="Raka Santoso"),
        UserProfile(user_id=u3.id, full_name="Siti Nurhaliza"),
    ])
    t0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)
    db_session.add(_make_session(
        u1, test_package_with_questions, rev.id,
        total=410, twk=100, tiu=120, tkp=190, is_passed=True, start_time=t0,
    ))
    db_session.add(_make_session(
        u2, test_package_with_questions, rev.id,
        total=390, twk=90, tiu=110, tkp=190, is_passed=True, start_time=t0 + timedelta(minutes=1),
    ))
    await db_session.commit()

    # 1. Populate cache as u1
    r1 = await ranking(db_session, test_package_with_questions.id, u1.id, rev.id)
    assert [r["name"] for r in r1["rows"]] == ["Kamu", "Raka S."]
    key = ranking_cache_key(test_package_with_questions.id, rev.id)
    assert await redis_service.get_cache(key) is not None

    # 2. Read from cache as u2 -> 'Kamu' must personalize to u2, NOT leak u1!
    r2 = await ranking(db_session, test_package_with_questions.id, u2.id, rev.id)
    assert [r["name"] for r in r2["rows"]] == ["Nadia K.", "Kamu"]
    assert r2["current_user"]["rank"] == 2

    # 3. u3 finishes via durable.score() -> cache must be invalidated immediately.
    s3 = ExamSession(
        user_id=u3.id,
        package_id=test_package_with_questions.id,
        revision_id=rev.id,
        start_time=t0 + timedelta(minutes=2),
        end_time=t0 + timedelta(minutes=32),
        status="processing",
        is_preview=False,
    )
    db_session.add(s3)
    await db_session.commit()
    await durable.score(db_session, s3)
    assert await redis_service.get_cache(key) is None

    r3 = await ranking(db_session, test_package_with_questions.id, u3.id, rev.id)
    assert r3["total_participants"] == 3
    assert r3["current_user"]["name"] == "Kamu"


async def test_empty_leaderboard_is_not_cached(db_session, test_package_with_questions):
    rev = await _publish(db_session, test_package_with_questions)
    user = User(email="first@example.test", hashed_password="x")
    db_session.add(user)
    await db_session.commit()

    empty = await ranking(db_session, test_package_with_questions.id, user.id, rev.id)
    assert empty["total_participants"] == 0
    assert empty["rows"] == []
    key = ranking_cache_key(test_package_with_questions.id, rev.id)
    assert await redis_service.get_cache(key) is None


async def test_invalidate_ranking_cache_recovers_from_closed_loop_runtime_error(monkeypatch):
    called_fallback = []

    async def broken_delete(_key):
        raise RuntimeError("Event loop is closed")

    class FakeClient:
        async def delete(self, key):
            called_fallback.append(key)

        async def aclose(self):
            pass

    monkeypatch.setattr(redis_service, "delete_cache", broken_delete)
    monkeypatch.setattr("backend.services.rankings.aioredis.from_url", lambda *a, **kw: FakeClient())

    await invalidate_ranking_cache("pkg-1", "rev-1")
    assert called_fallback == [
        ranking_cache_key("pkg-1", "rev-1"),
        ranking_cache_key("pkg-1", None),
    ]


async def test_package_level_ranking_preserves_participants_across_revisions(
    db_session, test_package_with_questions
):
    rev1 = await _publish(db_session, test_package_with_questions)
    u_old = User(email="oldrev@example.test", hashed_password="x")
    u_new = User(email="newrev@example.test", hashed_password="x")
    db_session.add_all([u_old, u_new])
    await db_session.flush()
    db_session.add_all([
        UserProfile(user_id=u_old.id, full_name="Dina Kusuma"),
        UserProfile(user_id=u_new.id, full_name="Eko Wijaya"),
    ])
    t0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)

    # u_old finishes on rev1 (score 420)
    db_session.add(_make_session(
        u_old, test_package_with_questions, rev1.id,
        total=420, twk=100, tiu=130, tkp=190, is_passed=True, start_time=t0,
    ))
    await db_session.commit()

    # Editorial edit -> publish new revision rev2
    q_first = await db_session.scalar(
        select(Question).where(
            Question.package_id == test_package_with_questions.id,
            Question.number == 1,
        )
    )
    q_first.content = q_first.content + " (revisi redaksi)"
    await db_session.flush()
    rev2 = await _publish(db_session, test_package_with_questions)
    assert rev2.id != rev1.id

    # u_old repeats on rev2 with higher score 520 -> first-attempt lock must keep 420!
    db_session.add(_make_session(
        u_old, test_package_with_questions, rev2.id,
        total=520, twk=140, tiu=165, tkp=215, is_passed=True,
        start_time=t0 + timedelta(days=2),
    ))
    # u_new finishes first attempt on rev2 (score 460)
    db_session.add(_make_session(
        u_new, test_package_with_questions, rev2.id,
        total=460, twk=110, tiu=150, tkp=200, is_passed=True,
        start_time=t0 + timedelta(days=2, minutes=5),
    ))
    await db_session.commit()

    # Default package-level ranking (revision_id=None) must show BOTH participants!
    res = await ranking(db_session, test_package_with_questions.id, u_new.id)
    assert res["total_participants"] == 2
    assert [(r["rank"], r["name"], r["score"]) for r in res["rows"]] == [
        (1, "Kamu", 460),
        (2, "Dina K.", 420),
    ]
    assert res["revision_id"] == rev2.id
    assert await redis_service.get_cache(ranking_cache_key(test_package_with_questions.id, None)) is not None

    # Explicit revision_id still scopes to that single revision if requested.
    res_rev1_only = await ranking(db_session, test_package_with_questions.id, u_old.id, rev1.id)
    assert res_rev1_only["total_participants"] == 1
    assert res_rev1_only["current_user"]["score"] == 420
