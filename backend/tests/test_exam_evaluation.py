from uuid import UUID

from backend.core.constants import PASSING_GRADE
from backend.models.models import ExamSession
from backend.services.exams import score
from backend.tests.conftest import login_and_get_cookies
from backend.tests.test_durable_exams import mutation, start, submission


async def finish(client, db, data):
    sid = data["session_id"]
    assert (
        await client.post(f"/api/v1/exam/autosave/{sid}", json=mutation(data))
    ).status_code == 200
    assert (
        await client.post(f"/api/v1/exam/finish/{sid}", json=submission(data))
    ).status_code == 200
    attempt = await db.get(ExamSession, UUID(sid), populate_existing=True)
    await score(db, attempt)
    return attempt


async def test_evaluation_without_activity_is_private(
    client, test_user, admin_user, test_package_with_questions, db_session
):
    data = await start(client, test_package_with_questions)
    path = f"/api/v1/exam/session/{data['session_id']}/evaluation"
    assert (await client.get(path)).status_code == 403
    attempt = await finish(client, db_session, data)
    response = await client.get(path)
    assert response.headers["cache-control"] == "private, no-store"
    rows = response.json()["questions"]
    assert len(rows) == len(data["package"]["questions"])
    assert set(rows[0]) == {"id", "number", "segment", "topic", "points", "max_points"}
    assert rows[0]["points"] == attempt.total_score
    assert rows[1]["points"] is None
    await login_and_get_cookies(client, admin_user.email, "AdminPassword123")
    assert (await client.get(path)).status_code == 404


async def test_study_notes_goals_replays_and_privacy(
    client, test_user, admin_user, test_package_with_questions, db_session
):
    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    path = f"/api/v1/exam/session/{sid}/study"
    q = data["package"]["questions"][1]["id"]
    change = dict(
        version=0,
        question_id=q,
        entry=dict(saved=True, reason="concept", note="Ulangi rumus"),
    )
    assert (await client.post(path, json=change)).status_code == 403
    await finish(client, db_session, data)
    assert (await client.get(path + "?history=true")).json()["previous"] == []
    result = await client.post(path, json=change)
    assert result.status_code == 200, result.text
    assert result.headers["cache-control"] == "private, no-store"
    assert result.json()["entries"][q]["note"] == "Ulangi rumus"
    assert (await client.post(path, json=change)).status_code == 409
    assert (
        await client.post(
            path, json=dict(version=1, goal=dict(segment="TIU", target=176))
        )
    ).status_code == 422
    assert (
        await client.post(path, json=dict(change, version=1, question_id=sid))
    ).status_code == 404
    assert (
        await client.post(
            path, json=dict(change, version=1, entry=dict(note="x" * 1001))
        )
    ).status_code == 422
    assert (
        await client.post(
            path, json=dict(change, version=1, entry=dict(reason="unsupported"))
        )
    ).status_code == 422
    goal = dict(segment="TIU", target=5)
    result = await client.post(path, json=dict(version=1, goal=goal))
    assert result.json()["version"] == 2
    assert result.json()["entries"][q]["saved"]
    later = await start(client, test_package_with_questions)
    await finish(client, db_session, later)
    history = (
        await client.get(
            f"/api/v1/exam/session/{later['session_id']}/study?history=true"
        )
    ).json()
    assert history["entries"] == {}
    previous = history["previous"][0]
    assert previous["id"] == sid and previous["same_revision"]
    assert previous["goal"] == goal and previous["reasons"] == ["concept"]
    assert previous["blank"] == 109 and "Ulangi rumus" not in str(history)
    assert previous["total_score"] == 5
    assert previous["passing_grades"] == PASSING_GRADE
    assert sum(t["earned"] for t in previous["topics"]) == 5
    assert sum(t["total"] for t in previous["topics"]) == 110
    result = await client.post(path, json=dict(change, version=2, entry=None))
    assert result.json()["entries"] == {}
    assert (await client.post(path, json=dict(version=3, goal=None))).json()[
        "goal"
    ] is None
    await login_and_get_cookies(client, "admin@example.com", "AdminPassword123")
    assert (await client.get(path)).status_code == 404
    assert (await client.post(path, json=change)).status_code == 404
