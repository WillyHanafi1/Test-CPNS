"""Analytics are best effort and must not become an alternative answer channel."""
from datetime import datetime, timedelta, timezone
from random import Random
from uuid import UUID, uuid4

from sqlalchemy import select

from backend.models.models import ExamQuestionAnalytics, ExamResponse, ExamSession, ExamSessionAnalytics
from backend.services.exam_activity import summarize
from backend.services.exams import score
from backend.tests.conftest import login_and_get_cookies
from backend.tests.test_durable_exams import mutation, start, submission


def batch(**changes):
    return {"writer_epoch": 1, "writer_id": "tab-a", "version": 1, "stream": str(uuid4()),
            "offset": 0, "events": [[0, 1000, 1, "B"]], **changes}


async def test_idempotent_activity_is_separate_from_accepted_answers(
    client, test_user, test_package_with_questions, db_session, admin_user,
):
    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    url = f"/api/v1/exam/session/{sid}/"
    assert data["start_time"] and (await client.get(url + "state")).json()["start_time"]
    assert data["activity_version"] == (await client.get(url + "state")).json()["activity_version"] == 2
    attempt = await db_session.get(ExamSession, UUID(sid))
    attempt.start_time = datetime.now(timezone.utc) - timedelta(seconds=90)
    await db_session.commit()
    post = url + "activity"
    body = batch()
    assert (await client.get(url + "analysis")).status_code == 403
    assert (await client.post(post, json=body)).json() == {"offset": 1, "complete": False}
    for offset, events, status in [
        (1, [[900, 1100, 1, "A"]], 422),
        (0, [[0, 1000, 1, "C"], [1000, 1100, 1, "A"]], 409),
    ]:
        assert (await client.post(post, json=dict(body, offset=offset, events=events))).status_code == status
    body["events"] += [[1000, 5000, 1, "flag"], [6000, 8000, 2, "view"], [8000, 9000, 1, "A"]]
    assert (await client.post(post, json=body)).json()["offset"] == 4
    assert (await client.post(post, json=body)).json()["offset"] == 4
    assert not (await db_session.scalars(select(ExamResponse))).all()
    for index, option in [(0, 0), (2, 1)]:
        result = await client.post(f"/api/v1/exam/autosave/{sid}", json=mutation(data, index, option))
        assert result.json()["revision"] == 1
    await client.post(f"/api/v1/exam/finish/{sid}", json=submission(data))
    await db_session.refresh(attempt)
    await score(db_session, attempt)
    assert attempt.total_score == 7
    assert not (await client.get(url + "analysis")).json()["analysis"]["complete"]
    tail = dict(body, offset=4, events=[[9000, 11000, 3, "E"], [11000, 12000, 3, "B"]], final=True)
    assert (await client.post(post, json=tail)).json() == {"offset": 6, "complete": True}
    response = await client.get(url + "analysis")
    assert response.headers["cache-control"] == "private, no-store"
    analysis = response.json()["analysis"]
    assert analysis == (await client.get(url + "analysis")).json()["analysis"]
    old = await db_session.get(ExamSessionAnalytics, UUID(sid), populate_existing=True)
    old.summary = {"version": 1, "insights": {"version": 1}, "active_ms": 0}
    await db_session.commit()
    assert (await client.get(url + "analysis")).json()["analysis"] == analysis
    assert analysis["complete"] and analysis["active_ms"] == 11000
    assert analysis["gains"] == 5 and analysis["losses"] == 3
    assert analysis["segments"] == {"TWK": 6000, "TIU": 2000, "TKP": 3000}
    assert analysis["buckets"][0]["moves"] == 3
    assert analysis["buckets"][0]["first_answers"] == 2
    assert analysis["visits"] == [[1, 0, 5000], [2, 6000, 2000], [1, 8000, 1000], [3, 9000, 3000]]
    one, two, three = [analysis["questions"][q["id"]] for q in data["package"]["questions"][:3]]
    assert one["history"] == ["B", "A"] and one["visits"] == 2 and one["doubted"]
    assert one["first_visit_ms"] == 5000 and one["first_answer_ms"] == 1000
    assert one["review_ms"] == 1000 and one["after_answer_ms"] == 5000
    assert one["visit_details"] == [
        {"start_ms": 0, "end_ms": 5000, "active_ms": 5000, "after_last_choice_ms": 4000,
         "actions": [[1000, "B"], [5000, "flag"]], "next": 2},
        {"start_ms": 8000, "end_ms": 9000, "active_ms": 1000, "after_last_choice_ms": 0,
         "actions": [[1000, "A"]], "next": 3},
    ]
    assert two["skipped"] and two["first_answer_ms"] is None and two["points"] == 0
    assert three["delta"] == -3 and three["points"] == 2
    assert len((await db_session.scalars(select(ExamQuestionAnalytics))).all()) == 3
    assert (await client.post(post, json=dict(tail, offset=6, events=[[13000, 13500, 1, "D"]]))).json()["offset"] == 6
    await db_session.refresh(attempt)
    assert attempt.total_score == 7
    await login_and_get_cookies(client, "admin@example.com", "AdminPassword123")
    assert (await client.get(url + "analysis")).status_code == 404
    assert (await client.post(post, json=tail)).status_code == 404


async def test_invalid_telemetry_does_not_block_autosave_or_submission(
    client, test_user, test_package_with_questions, db_session,
):
    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    url = f"/api/v1/exam/session/{sid}/"
    for changes, status in [
        ({"writer_id": "other"}, 409), ({"writer_epoch": 2}, 409), ({"offset": 1}, 409),
        ({"final": True}, 409), ({"events": [[0, 90000, 1, "A"]]}, 422),
        ({"events": [[1000, 100, 1, "A"]]}, 422), ({"events": [[0, 10, 111, "A"]]}, 422),
        ({"events": [[0, 10, 1, "score"]]}, 422), ({"events": [[0, 1, 1, "A"]] * 513}, 422),
    ]:
        assert (await client.post(url + "activity", json=batch(**changes))).status_code == status
    assert (await client.post(url + "activity", content=b"x" * 50000)).status_code == 413
    assert (await client.post(f"/api/v1/exam/autosave/{sid}", json=mutation(data))).status_code == 200
    assert (await client.post(f"/api/v1/exam/finish/{sid}", json=submission(data))).status_code == 200
    attempt = await db_session.get(ExamSession, UUID(sid))
    await score(db_session, attempt)
    assert attempt.total_score == 5
    assert (await client.get(url + "analysis")).json() == {"analysis": None}
    attempt.submitted_at = datetime.now(timezone.utc) - timedelta(minutes=11)
    await db_session.commit()
    assert (await client.post(url + "activity", json=batch())).status_code == 410


async def test_v2_menu_and_navigation_without_duplicate_replays(
    client, test_user, test_package_with_questions, db_session, admin_user, monkeypatch,
):
    from backend.config import settings
    from backend.services import exam_activity, exam_navigation
    from backend.services.exam_navigation import summarize_navigation
    calls = []

    async def record(samples):
        calls.append(samples)
    monkeypatch.setattr(exam_activity, "record_samples", record)
    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    url = f"/api/v1/exam/session/{sid}/"
    assert data["activity_version"] == 2
    attempt = await db_session.get(ExamSession, UUID(sid))
    attempt.start_time = datetime.now(timezone.utc) - timedelta(seconds=90)
    await db_session.commit()
    first = batch(events=[[0, 5000, 1, "view"]])
    menu = dict(map_ms=3000, same=1, changed=1)
    nav = dict(**menu, samples=[["keyboard", 40], ["button", None]])
    assert (await client.post(url + "activity", json=dict(first, navigation=nav))).status_code == 422
    assert (await client.post(url + "activity", json=first)).status_code == 200
    await client.post(f"/api/v1/exam/finish/{sid}", json=submission(data))
    await db_session.refresh(attempt)
    await score(db_session, attempt)
    final = dict(first, version=2, navigation=nav, final=True, offset=1, events=[])
    for _ in range(2):
        assert (await client.post(url + "activity", json=final)).json()["complete"]
    assert calls == [[("keyboard", 40), ("button", None)]]
    analysis = (await client.get(url + "analysis?include_peers=false")).json()["analysis"]
    assert analysis["menu"] == menu and analysis["active_ms"] == 5000
    usage = []

    async def increment(namespace, counts):
        usage.append((namespace, dict(counts)))
    monkeypatch.setattr(exam_navigation, "_increment", increment)
    payload = {"priority_visible": True, "destination": "priority", "score_ms": 1234}
    path = "/api/v1/exam/report-usage"
    assert (await client.post(path, json=dict(payload, question_id="private"))).status_code == 422
    assert (await client.post(path, json=payload)).status_code == 204
    assert usage == [("report", {"views": 1, "priority": 1, "exposed": 1, "opened": 1, "score:1300": 1})]
    assert exam_navigation.summarize_usage([usage[0][1]] * 20) == {
        "views": 20, "ordinary": 0, "exposed": 20, "opened": 20, "score_p95_ms": 1300}
    with monkeypatch.context() as flag:
        flag.setattr(settings, "EXAM_ANALYTICS_V2_ENABLED", False)
        legacy = (await client.get(url + "analysis?include_peers=false")).json()["analysis"]
        assert legacy["insights"]["version"] == 1 and not legacy["insights"]["review_groups"]
        assert "menu" not in legacy and legacy["active_ms"] == 5000
        assert (await client.post(path, json=payload)).status_code == 204
        assert len(usage) == 1
    assert (await client.get(url + "analysis?include_peers=false")).json()["analysis"] == analysis
    row = await db_session.get(ExamSessionAnalytics, attempt.id)
    assert "samples" not in str(row.events)
    assert summarize_navigation([{"map:30": 18, "map:90": 2, "map:-1": 1}]) == [
        dict(route="map", count=20, canceled=1, median_ms=30, p95_ms=90)]
    assert (await client.get("/api/v1/admin/analytics/exam-navigation")).status_code == 403
    await login_and_get_cookies(client, "admin@example.com", "AdminPassword123")
    stats = (await client.get("/api/v1/admin/analytics/exam-navigation")).json()
    assert stats["complete"] == 1 and stats["pending"] == 0


def test_pauses_overlaps_deadline_and_unsaved_revisions():
    opts = [{"label": "A", "score": 5, "id": "a"}, {"label": "B", "score": 0, "id": "b"}]
    questions = [{"id": str(i), "number": i, "segment": "TWK", "options": opts} for i in [1, 2]]
    events = [[0, 5000, 1, "view"], [4000, 6000, 1, "view"], [600000, 601000, 2, "A"],
              [601000, 602000, 1, "A"], [602000, 603000, 1, "B"], [603000, 630000, 1, "view"]]
    result = summarize(questions, {"1": "a", "2": "a"}, events, 605000, True)
    assert result["active_ms"] == 11000 and not result["complete"]
    assert result["buckets"][1]["moves"] == 2 and result["buckets"][1]["first_answers"] == 2
    q = result["questions"]["1"]
    assert q["skipped"] and q["visits"] == 2 and q["changes"] == 1
    assert q["final"] == "A" and q["delta"] is None and not result["losses"]


def test_generated_exam_histories_against_independent_totals():
    """Replayable seeds cover pauses, revisits, repeats, unsent choices and TKP weights."""
    segments = ["TWK", "TIU", "TKP"]
    questions = []
    points = {}
    for n in range(1, 13):
        segment = segments[n % 3]
        scores = [5, 4, 3, 2, 1] if segment == "TKP" else [5, 0, 0, 0, 0]
        points[str(n)] = dict(zip("ABCDE", scores))
        questions.append({"number": n, "segment": segment, "id": str(n), "options": [
            {"label": label, "id": label, "score": weight} for label, weight in points[str(n)].items()
        ]})
    for seed in range(1000):
        rng = Random(seed)
        clock, moves, last = 0, 0, None
        active, history, accepted, events = {}, {}, {}, []
        for _ in range(rng.randrange(1, 160)):
            n = rng.randrange(1, 13)
            key = str(n)
            action = rng.choice(["view", "flag", "clear", *"ABCDE"])
            clock += rng.choice([0, 0, 100, 90_000])
            duration = rng.choice([0, 1, 1000, 15_000, 120_000])
            events.append([clock, clock + duration, n, action])
            active[key] = active.get(key, 0) + duration
            clock += duration
            moves += int(last is not None and last != n)
            last = n
            if action in points[key]:
                choices = history.setdefault(key, [])
                if not choices or choices[-1] != action:
                    choices.append(action)
                if rng.random() < 0.9:
                    accepted[key] = action

        result = summarize(questions, accepted, events, clock, True)
        assert result["active_ms"] == sum(active.values()) <= clock, seed
        assert result["complete"] == all(accepted.get(k) == v[-1] for k, v in history.items()), seed
        assert sum(b["moves"] for b in result["buckets"]) == moves, seed
        assert sum(b["first_answers"] for b in result["buckets"]) == len(history), seed
        assert set(result["questions"]) == set(active), seed
        gains = losses = 0
        for key, item in result["questions"].items():
            choices = history.get(key, [])
            assert item["history"] == choices and item["active_ms"] == active[key], seed
            assert item["points"] == points[key].get(accepted.get(key), 0), seed
            if len(choices) > 1 and choices[-1] == accepted.get(key):
                delta = points[key][choices[-1]] - points[key][choices[0]]
                gains += max(0, delta)
                losses += max(0, -delta)
            else:
                assert item["delta"] is None, seed
        assert (result["gains"], result["losses"]) == (gains, losses), seed


async def test_read_batch_handles_client_disconnect_cleanly():
    import pytest
    from fastapi import HTTPException
    from starlette.requests import ClientDisconnect
    from backend.services.exam_activity import read_batch

    class DisconnectingRequest:
        async def stream(self):
            yield b'{"version": 2'
            raise ClientDisconnect()

    with pytest.raises(HTTPException) as exc_info:
        await read_batch(DisconnectingRequest())
    assert exc_info.value.status_code == 499


async def test_processing_result_poll_skips_package_revision_and_validation(
    client, test_user, test_package_with_questions, monkeypatch,
):
    from sqlalchemy.ext.asyncio import AsyncSession
    from backend.api.v1.endpoints import exam as exam_endpoint
    from backend.models.models import PackageRevision
    from backend.services import exams as durable

    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    mut = mutation(data, 0, 0)
    assert (await client.post(f"/api/v1/exam/autosave/{sid}", json=mut)).status_code == 200
    assert (await client.post(f"/api/v1/exam/finish/{sid}", json=submission(data))).status_code == 200

    orig_get = AsyncSession.get

    async def guard_get(self, entity, ident, *args, **kwargs):
        if entity is PackageRevision:
            raise AssertionError("PackageRevision must not be read on processing poll")
        return await orig_get(self, entity, ident, *args, **kwargs)

    async def fail_unlocked(*args, **kwargs):
        raise AssertionError("unlocked_package_ids must not be called on processing poll")

    async def fail_revision_meta(*args, **kwargs):
        raise AssertionError("get_revision_meta must not be called on processing poll")

    def fail_validation(*args, **kwargs):
        raise AssertionError("validation_errors must not be called on processing poll")

    monkeypatch.setattr(AsyncSession, "get", guard_get)
    monkeypatch.setattr(exam_endpoint, "unlocked_package_ids", fail_unlocked)
    monkeypatch.setattr(durable, "get_revision_meta", fail_revision_meta, raising=False)
    monkeypatch.setattr(durable, "validation_errors", fail_validation)

    resp = await client.get(f"/api/v1/exam/result/{sid}")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["status"] == "processing"
    assert body["package_id"] == str(test_package_with_questions.id)
    assert body["package_title"] == test_package_with_questions.title
    assert body["revision_id"] is not None
    assert body["can_repeat"] is False
    assert body["ranking_available"] is False
    assert body["total_score"] == 0
    assert body["score_twk"] == 0
    assert body["score_tiu"] == 0
    assert body["score_tkp"] == 0
    assert body["is_passed"] is None
    assert "answers" not in body

    resp_with_answers = await client.get(f"/api/v1/exam/result/{sid}?include_answers=true")
    assert resp_with_answers.status_code == 200, resp_with_answers.text
    body_answers = resp_with_answers.json()
    assert body_answers["answers"] == {mut["question_id"]: mut["option_id"]}


async def test_exam_user_principal_cache_and_invalidation(
    client, test_user, admin_user, db_session,
):
    from backend.api.v1.endpoints.auth import (
        AUTH_PRINCIPAL_KEY_PREFIX,
        invalidate_auth_principal_cache,
    )
    from backend.models.models import UserTransaction
    from backend.services.payments import fulfill_transaction
    from backend.tests.conftest import mock_redis

    user_cookies = await login_and_get_cookies(client, test_user.email, "TestPassword123")
    cache_key = f"{AUTH_PRINCIPAL_KEY_PREFIX}{test_user.email.lower()}"
    usage_payload = {"priority_visible": True, "destination": "priority", "score_ms": 500}

    # First hot-path exam call populates the short-TTL principal cache.
    resp = await client.post("/api/v1/exam/report-usage", json=usage_payload, cookies=user_cookies)
    assert resp.status_code == 204
    assert cache_key in mock_redis._store

    # Explicit invalidation clears the cached principal cleanly.
    await invalidate_auth_principal_cache(test_user.email)
    assert cache_key not in mock_redis._store

    # Fulfilling a Pro transaction invalidates the cached principal immediately.
    resp = await client.post("/api/v1/exam/report-usage", json=usage_payload, cookies=user_cookies)
    assert resp.status_code == 204
    assert cache_key in mock_redis._store

    order = UserTransaction(
        user_id=test_user.id,
        order_id="PRO-CACHE-TEST",
        transaction_type="pro_upgrade",
        amount=50000,
        payment_status="pending",
        duration_days=365,
    )
    db_session.add(order)
    await db_session.commit()
    await fulfill_transaction(db_session, "PRO-CACHE-TEST", "success")
    assert cache_key not in mock_redis._store

    # Re-populate cache, then deactivate user via admin API -> cache evicted & token rejected immediately.
    resp = await client.post("/api/v1/exam/report-usage", json=usage_payload, cookies=user_cookies)
    assert resp.status_code == 204
    assert cache_key in mock_redis._store

    admin_cookies = await login_and_get_cookies(client, admin_user.email, "AdminPassword123")
    del_resp = await client.delete(f"/api/v1/admin/users/{test_user.id}", cookies=admin_cookies)
    assert del_resp.status_code == 200
    assert cache_key not in mock_redis._store

    client.cookies.clear()
    rejected = await client.post("/api/v1/exam/report-usage", json=usage_payload, cookies=user_cookies)
    assert rejected.status_code in (401, 403)
