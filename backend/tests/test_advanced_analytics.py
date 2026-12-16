"""Comprehensive tests for Stage 4.5 hardening and Stages 5-9 analytics."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.models.models import (
    ExamQuestionAnalytics,
    ExamResponse,
    ExamSession,
    ExamSessionAnalytics,
    Package,
    PackageRevision,
    Question,
    User,
)
from backend.services.exam_activity import materialize_pending_analytics, summarize
from backend.services.exams import freeze_revision, score
from backend.services.item_analytics import analyze_revision_items, get_peer_benchmarks
from backend.tests.conftest import login_and_get_cookies
from backend.tests.test_durable_exams import mutation, start, submission


def _make_batch(events, *, offset=0, final=False, stream=None, writer_id="tab-a", writer_epoch=1):
    return {
        "writer_epoch": writer_epoch,
        "writer_id": writer_id,
        "version": 1,
        "stream": str(stream or uuid4()),
        "offset": offset,
        "final": final,
        "events": events,
    }


def test_stage5_strategy_insights_computes_time_on_wrong_pace_and_revisions():
    opts_twk = [{"id": "a", "label": "A", "score": 5}, {"id": "b", "label": "B", "score": 0}]
    opts_tiu = [{"id": "a", "label": "A", "score": 5}, {"id": "b", "label": "B", "score": 0}]
    opts_tkp = [
        {"id": "a", "label": "A", "score": 5},
        {"id": "b", "label": "B", "score": 3},
        {"id": "c", "label": "C", "score": 1},
    ]
    questions = [
        {"id": "q1", "number": 1, "segment": "TWK", "sub_category": "Nasionalisme", "options": opts_twk},
        {"id": "q2", "number": 2, "segment": "TIU", "sub_category": "Numerik", "options": opts_tiu},
        {"id": "q3", "number": 3, "segment": "TIU", "sub_category": "Numerik", "options": opts_tiu},
        {"id": "q4", "number": 4, "segment": "TKP", "sub_category": "Pelayanan Publik", "options": opts_tkp},
    ]
    # Two full 10-minute windows (0..600s and 600s..1200s):
    # Window 1: 1 move, 3 first answers; Window 2: 4 moves, 1 first answer -> late_rush_review!
    events = [
        [0, 15_000, 1, "A"],           # TWK right initially
        [15_000, 140_000, 2, "B"],     # TIU slow wrong (125s)
        [140_000, 280_000, 3, "A"],    # TIU initially right, slow
        [605_000, 610_000, 4, "view"], # TKP skipped initially
        [610_000, 615_000, 1, "B"],    # TWK revised A -> B (-5 pts)
        [615_000, 620_000, 3, "B"],    # TIU revised A -> B (-5 pts)
        [620_000, 635_000, 4, "A"],    # TKP answered on revisit (+5 pts)
        [635_000, 640_000, 2, "view"], # extra move in window 2
    ]
    answers = {"q1": "b", "q2": "b", "q3": "b", "q4": "a"}
    result = summarize(questions, answers, events, 1_200_000, True)

    insights = result["insights"]
    assert insights["time_by_segment"]["TIU"]["wrong_count"] == 2
    assert insights["time_by_segment"]["TIU"]["wrong_ms"] == 275_000
    assert insights["revisions"]["total"] == 2
    assert insights["revisions"]["worsened"] == 2
    assert insights["revisions"]["net"] == -10
    assert insights["revisions"]["by_segment"]["TWK"]["net"] == -5
    assert insights["revisions"]["by_segment"]["TIU"]["net"] == -5
    assert insights["pace"]["has_comparison"] is True
    assert insights["pace"]["pattern"] == "late_rush_review"
    assert insights["pace"]["nav_pct_change"] > 35
    assert insights["skip_strategy"]["skipped_count"] == 1
    assert insights["skip_strategy"]["answered_count"] == 1
    assert any(t["code"] == "revisi_merugikan" for t in insights["traits"])
    assert any(t["code"] == "lonjakan_navigasi_akhir" for t in insights["traits"])
    assert len(insights["highlights"]) >= 2
    assert len(insights["priorities"]) >= 1


async def test_background_materialization_and_stage6_stage9_behavior_analytics(
    client, test_user, test_package_with_questions, db_session
):
    # Complete a modern session with activity synced as final, WITHOUT calling GET /analysis.
    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    attempt = await db_session.get(ExamSession, UUID(sid))
    attempt.start_time = datetime.now(timezone.utc) - timedelta(minutes=5)
    await db_session.commit()

    # Answer q1 (TWK right: A=5), q2 (TIU slow wrong: A=0), q3 (TKP revised B(2)->E(5): +3)
    for idx, opt_idx in [(0, 0), (1, 0), (2, 4)]:
        res = await client.post(f"/api/v1/exam/autosave/{sid}", json=mutation(data, idx, opt_idx))
        assert res.status_code == 200

    await client.post(f"/api/v1/exam/finish/{sid}", json=submission(data))
    # Final sync allowed while status == "processing"!
    stream = uuid4()
    act_res = await client.post(
        f"/api/v1/exam/session/{sid}/activity",
        json=_make_batch(
            [
                [0, 20_000, 1, "A"],
                [20_000, 110_000, 2, "A"],
                [110_000, 120_000, 3, "B"],
                [120_000, 130_000, 3, "E"],
            ],
            final=True,
            stream=stream,
        ),
    )
    assert act_res.status_code == 200
    assert act_res.json() == {"offset": 4, "complete": True}

    await db_session.refresh(attempt)
    await score(db_session, attempt)

    # Verify background materializer populates ExamQuestionAnalytics structured columns
    count = await materialize_pending_analytics(db_session, limit=20)
    assert count == 1
    qa_rows = (
        await db_session.scalars(
            select(ExamQuestionAnalytics).where(ExamQuestionAnalytics.session_id == attempt.id)
        )
    ).all()
    assert len(qa_rows) == 3
    by_seg = {row.segment: row for row in qa_rows}
    assert by_seg["TWK"].points == 5 and by_seg["TWK"].is_complete is True
    assert by_seg["TIU"].active_ms == 90_000 and by_seg["TIU"].points == 0
    assert by_seg["TKP"].delta == 3 and by_seg["TKP"].changes == 1

    # Stage 6 & 9 endpoint: /api/v1/user/me/behavior-analytics
    resp = await client.get("/api/v1/user/me/behavior-analytics")
    assert resp.status_code == 200
    assert resp.headers["cache-control"] == "private, no-store"
    body = resp.json()
    assert body["sessions_analyzed"] == 1
    assert body["complete_sessions"] == 1
    assert body["confidence"] == "initial"
    assert len(body["session_trend"]) == 1
    assert body["revision_summary"]["net"] == 3
    assert body["revision_summary"]["by_segment"]["TKP"]["net"] == 3

    quadrants = {q["segment"]: q["quadrant"] for q in body["quadrant_topics"]}
    assert quadrants["TWK"] == "mastered"       # 100% mastery, 20s <= 45s
    assert quadrants["TIU"] == "priority_focus" # 0% mastery, 90s > 65s
    assert quadrants["TKP"] == "mastered"       # 100% mastery, 20s <= 45s

    # Personalized recommendations must exist and point to TIU priority
    assert len(body["recommendations"]) >= 1
    assert any(r["kind"] == "priority_focus" and "TIU" in r["badge"] for r in body["recommendations"])


async def test_stage7_peer_benchmarks_and_stage8_admin_item_analysis(
    client, test_user, admin_user, test_package_with_questions, db_session
):
    # Ensure a frozen revision exists on the test package
    pkg = await db_session.scalar(
        select(Package)
        .where(Package.id == test_package_with_questions.id)
        .options(selectinload(Package.questions).selectinload(Question.options))
    )
    rev = await freeze_revision(db_session, pkg)
    pkg.published_revision_id = rev.id
    await db_session.commit()
    questions = rev.payload["questions"]
    q1, q2, q3 = questions[0], questions[1], questions[2]

    # Seed 20 finished modern sessions across synthetic users (10 high scorers, 10 low scorers):
    # - q1 (TWK: A=5, B=0): upper 10 get A (5), lower 10 get B (0) -> D=1.0, p=0.5
    # - q2 (TIU: A=0, B=5): everyone gets A (0) -> too_hard (p=0.0), D=0.0 (low_discrimination)
    # - q3 (TKP: E=5): 15 answer E (5), 5 leave blank (unopened!) -> verifies accuracy comes from ExamResponse!
    # Also seed complete ExamQuestionAnalytics on all 20 sessions for q1 & q2 (timing_sample_size=20),
    # and only 10 complete + 10 incomplete for q3 so q3 stays below MIN_PEER_SAMPLE=20 for timing!
    now = datetime.now(timezone.utc)
    for i in range(20):
        u = User(
            email=f"peer_{i}@example.com",
            hashed_password="x",
            role="participant",
            auth_provider="local",
            is_active=True,
        )
        db_session.add(u)
        await db_session.flush()
        is_high = i < 10
        sess = ExamSession(
            user_id=u.id,
            package_id=pkg.id,
            revision_id=rev.id,
            start_time=now - timedelta(minutes=30),
            end_time=now + timedelta(minutes=70),
            submitted_at=now - timedelta(minutes=15),
            status="finished",
            is_preview=False,
            score_twk=5 if is_high else 0,
            score_tiu=0,
            score_tkp=5 if i < 15 else 0,
            total_score=(5 if is_high else 0) + (5 if i < 15 else 0),
            is_passed=False,
        )
        db_session.add(sess)
        await db_session.flush()

        # Official responses
        db_session.add(
            ExamResponse(
                session_id=sess.id,
                question_id=UUID(q1["id"]),
                option_id=UUID(q1["options"][0 if is_high else 1]["id"]),
                revision=1,
                mutation_id=f"m1-{i}",
                saved_at=now,
            )
        )
        db_session.add(
            ExamResponse(
                session_id=sess.id,
                question_id=UUID(q2["id"]),
                option_id=UUID(q2["options"][0]["id"]),  # A = wrong (0 pts on TIU)
                revision=1,
                mutation_id=f"m2-{i}",
                saved_at=now,
            )
        )
        if i < 15:
            db_session.add(
                ExamResponse(
                    session_id=sess.id,
                    question_id=UUID(q3["id"]),
                    option_id=UUID(q3["options"][4]["id"]),  # E = 5 pts on TKP
                    revision=1,
                    mutation_id=f"m3-{i}",
                    saved_at=now,
                )
            )

        # Materialized analytics
        db_session.add(
            ExamSessionAnalytics(
                session_id=sess.id,
                version=1,
                events=[],
                cursors={"1:s": 1},
                complete=True,
                summary={"version": 1, "complete": True},
                materialized_at=now,
            )
        )
        db_session.add(
            ExamQuestionAnalytics(
                session_id=sess.id,
                question_id=UUID(q1["id"]),
                revision_id=rev.id,
                segment="TWK",
                topic=q1.get("sub_category"),
                active_ms=30_000 + i * 1000,
                visits=1,
                changes=0,
                points=5 if is_high else 0,
                max_points=5,
                delta=None,
                skipped=False,
                doubted=False,
                first_answer_ms=25_000,
                review_ms=0,
                is_complete=True,
                metrics={},
            )
        )
        db_session.add(
            ExamQuestionAnalytics(
                session_id=sess.id,
                question_id=UUID(q2["id"]),
                revision_id=rev.id,
                segment="TIU",
                topic=q2.get("sub_category"),
                active_ms=130_000,  # time_sink >= 110s
                visits=2,
                changes=1 if i < 10 else 0,  # 50% revision rate -> high_revision
                points=0,
                max_points=5,
                delta=0 if i < 10 else None,
                skipped=True,
                doubted=True,
                first_answer_ms=60_000,
                review_ms=70_000,
                is_complete=True,
                metrics={},
            )
        )
        # Only 10 complete + 10 incomplete for q3 -> timing_sample_size = 10 (< 20!)
        db_session.add(
            ExamQuestionAnalytics(
                session_id=sess.id,
                question_id=UUID(q3["id"]),
                revision_id=rev.id,
                segment="TKP",
                topic=q3.get("sub_category"),
                active_ms=40_000,
                visits=1,
                changes=0,
                points=5 if i < 15 else 0,
                max_points=5,
                delta=None,
                skipped=False,
                doubted=False,
                first_answer_ms=35_000,
                review_ms=0,
                is_complete=(i < 10),
                metrics={},
            )
        )
    await db_session.commit()

    # Check Stage 7 privacy-gated peer benchmarks
    peers = await get_peer_benchmarks(db_session, rev.id, use_cache=False)
    assert q1["id"] in peers and peers[q1["id"]]["sample_size"] == 20
    assert peers[q1["id"]]["median_ms"] == 39_500
    assert peers[q1["id"]]["correct_rate"] == 0.5
    assert q2["id"] in peers and peers[q2["id"]]["median_ms"] == 130_000
    # q3 has 20 attempts for accuracy, but only 10 complete timing samples -> median_ms must be withheld (None)!
    assert q3["id"] in peers
    assert peers[q3["id"]]["median_ms"] is None
    assert peers[q3["id"]]["correct_rate"] == 0.75

    # Check Stage 8 psychometrics directly
    report = await analyze_revision_items(db_session, rev.id, use_cache=False)
    assert report["attempts_count"] == 20
    by_num = {item["number"]: item for item in report["items"]}
    assert by_num[1]["difficulty_index"] == 0.5
    assert by_num[1]["discrimination_index"] == 1.0
    assert "too_hard" in by_num[2]["flags"]
    assert "low_discrimination" in by_num[2]["flags"]
    assert "time_sink" in by_num[2]["flags"]
    assert "high_revision" in by_num[2]["flags"]
    # q3 had 5 blanks -> blank_rate = 0.25, correct_rate = 0.75
    assert by_num[3]["blank_rate"] == 0.25
    assert by_num[3]["correct_rate"] == 0.75

    # Participant cannot access Admin Item Analysis endpoints (403)
    await login_and_get_cookies(client, test_user.email, "TestPassword123")
    assert (await client.get("/api/v1/admin/analytics/item-packages")).status_code == 403
    assert (await client.get(f"/api/v1/admin/analytics/packages/{pkg.id}/items")).status_code == 403

    # Admin can access both endpoints and see full psychometric table
    await login_and_get_cookies(client, "admin@example.com", "AdminPassword123")
    pkg_list = await client.get("/api/v1/admin/analytics/item-packages")
    assert pkg_list.status_code == 200
    assert any(p["package_id"] == str(pkg.id) and p["attempts_count"] == 20 for p in pkg_list.json()["packages"])

    admin_items = await client.get(f"/api/v1/admin/analytics/packages/{pkg.id}/items")
    assert admin_items.status_code == 200
    payload = admin_items.json()
    assert payload["analysis"]["attempts_count"] == 20
    assert payload["analysis"]["summary"]["flagged_questions"] >= 1
