from datetime import datetime, timezone

from backend.models.models import ExamSession, PackageRevision
from backend.tests.conftest import login_and_get_cookies


async def test_history_uses_snapshot_grades_and_repeat_across_pages(
    client, test_user, admin_user, test_package_with_questions, db_session
):
    package = test_package_with_questions
    grades = {"TWK": 70, "TIU": 90, "TKP": 170}
    snapshot = PackageRevision(
        package_id=package.id,
        digest="a" * 64,
        payload={
            "title": "Versi pertama",
            "passing_grades": grades,
            "questions": [{"discussion": "private answer key"}],
        },
    )
    db_session.add(snapshot)
    await db_session.flush()

    def attempt(day, *, preview=False, owner=test_user, legacy=False):
        return ExamSession(
            package_id=package.id,
            user_id=owner.id,
            revision_id=None if legacy else snapshot.id,
            status="finished",
            is_preview=preview,
            start_time=datetime(2026, 12, day, tzinfo=timezone.utc),
        )

    db_session.add_all(
        [
            attempt(1, owner=admin_user),
            attempt(2, preview=True),
            attempt(3),
            attempt(4),
            attempt(5, legacy=True),
        ]
    )
    await db_session.commit()
    await login_and_get_cookies(client, test_user.email, "TestPassword123")

    path = "/api/v1/exam/sessions/me"
    response = await client.get(path)
    assert response.status_code == 200
    sessions = response.json()
    assert len(sessions) == 3
    assert sessions[0]["passing_grades"] is None
    assert sessions[1]["passing_grades"] == grades
    assert sessions[1]["package_title"] == "Versi pertama"
    assert "private answer key" not in response.text
    assert [item["repeat"] for item in sessions] == [True, True, False]
    page = await client.get(path + "?limit=1&offset=1")
    assert page.json() == [sessions[1]]

    plan = (await client.get("/api/v1/exam/learning/plan")).json()
    assert plan["focus"]["source"] == sessions[0]["id"]
    assert plan["focus"]["profile"] is None
    assert plan["focus"]["deficit"] == 0
    await client.put("/api/v1/exam/learning/benchmark", json={"profile": "general-2026"})
    plan = (await client.get("/api/v1/exam/learning/plan")).json()
    assert plan["focus"]["deficit"] == 166
