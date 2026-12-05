from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.models.models import ExamSession, Package, Question, QuestionOption
from backend.services.exams import score
from backend.tests.conftest import login_and_get_cookies
from backend.tests.test_durable_exams import mutation


@pytest.mark.parametrize("provider", ["local", "google"])
async def test_signup_scoring_and_catalog_agree_on_referral_access(
        provider, client, db_session, test_user, admin_user, test_package_with_questions, monkeypatch):
    first = await db_session.scalar(select(Package).where(Package.id == test_package_with_questions.id)
                                    .options(selectinload(Package.questions).selectinload(Question.options)))
    first.referral_tier = 1
    second = Package(title="TO 2", description="Bonus", category="Mix", is_published=True, is_premium=True,
                     referral_tier=2, questions=[
                         Question(number=q.number, segment=q.segment, sub_category=q.sub_category,
                                  content=q.content, discussion=q.discussion, options=[
                                      QuestionOption(label=o.label, content=o.content, score=o.score) for o in q.options
                                  ]) for q in first.questions])
    third = Package(title="TO 3", description="Bonus", category="Mix", is_published=True, is_premium=True,
                    referral_tier=3)
    db_session.add_all([second, third])
    await db_session.commit()

    client.headers["user-agent"] = "Browser pengundang"
    await login_and_get_cookies(client, test_user.email, "TestPassword123")
    invitation = (await client.get("/api/v1/referrals/me")).json()
    code = invitation["code"]
    assert invitation["base_package_id"] == str(first.id)
    assert (await client.get("/api/v1/referrals/validate", params={"code": code})).json()["valid"]
    assert (await client.post("/api/v1/referrals/share", json={"channel": "copy"})).status_code == 204
    assert (await client.post("/api/v1/referrals/share", json={"channel": "telegram"})).status_code == 204

    client.cookies.clear()
    client.headers["user-agent"] = "Browser teman"
    attribution = {"referral_code": code, "device_id": str(uuid4())}
    if provider == "google":
        monkeypatch.setattr("backend.api.v1.endpoints.auth.verify_google_claims",
                            lambda token: {"email_verified": True, "email": "friend@example.org", "name": "Teman Baru"})
        response = await client.post("/api/v1/auth/google", json={"token": "test-claims", **attribution})
    else:
        response = await client.post("/api/v1/auth/register", json={"email": "friend@example.org",
            "password": "Password123", "full_name": "Teman Baru", **attribution})
    assert response.status_code in (200, 201), response.text
    assert (await client.get("/api/v1/referrals/me")).json()["incoming_status"] == "pending"
    assert (await client.post(f"/api/v1/exam/start/{second.id}")).status_code == 403
    started = (await client.post(f"/api/v1/exam/start/{first.id}?writer_id=tab-a")).json()
    sid = started["session_id"]
    for number in range(55):
        response = await client.post(f"/api/v1/exam/autosave/{sid}", json=mutation(started, question=number))
        assert response.status_code == 200, response.text

    # Advance the persisted clock without waiting ten minutes in the test worker.
    session = await db_session.get(ExamSession, UUID(sid))
    session.submitted_at = datetime.now(timezone.utc)
    session.start_time = session.submitted_at - timedelta(minutes=11)
    session.status = "processing"
    await score(db_session, session)
    summary = (await client.get("/api/v1/referrals/me")).json()
    assert summary["qualification_session_id"] == sid and summary["incoming_status"] == "qualified"
    catalog = {p["id"]: p for p in (await client.get("/api/v1/packages")).json()}
    assert catalog[str(second.id)]["access_source"] == "referral_unlock"
    assert catalog[str(third.id)]["access_source"] == "locked"
    assert (await client.get(f"/api/v1/packages/{second.id}/access")).json()["has_access"]
    assert (await client.post(f"/api/v1/exam/start/{second.id}?writer_id=tab-a")).status_code == 200
    assert (await client.get(f"/api/v1/exam/session/{sid}/review")).status_code == 200

    await login_and_get_cookies(client, admin_user.email, "AdminPassword123")
    funnel = (await client.get("/api/v1/admin/analytics/referrals")).json()
    assert (funnel["registered"], funnel["qualified"], funnel["unlocks"]) == (1, 1, 2)


async def test_httponly_device_cookie_persists_across_logout_and_blocks_self_referral(
        client, db_session, test_user):
    # Inviter logs in; server issues HttpOnly tocpns_device cookie.
    client.headers["user-agent"] = "Inviter Browser"
    login_resp = await client.post("/api/v1/auth/login", data={
        "username": test_user.email,
        "password": "TestPassword123",
    })
    assert login_resp.status_code == 200
    device_cookie = login_resp.cookies.get("tocpns_device")
    assert device_cookie is not None
    set_cookie_headers = [v.lower() for k, v in login_resp.headers.multi_items() if k.lower() == "set-cookie" and "tocpns_device=" in v.lower()]
    assert set_cookie_headers and "httponly" in set_cookie_headers[0]

    code = (await client.get("/api/v1/referrals/me")).json()["code"]

    # Inviter logs out; access_token is cleared but HttpOnly tocpns_device stays in browser jar.
    logout_resp = await client.post("/api/v1/auth/logout")
    assert logout_resp.status_code == 200
    assert client.cookies.get("tocpns_device") == device_cookie

    # Attacker spoofs a new UA and a brand-new random body device_id in the same browser.
    client.headers["user-agent"] = "Different Agent After Logout"
    reg = await client.post("/api/v1/auth/register", json={
        "email": "self.ref.same.browser@example.org",
        "password": "StrongPassword123",
        "full_name": "Self Ref",
        "referral_code": code,
        "device_id": str(uuid4()),
    })
    assert reg.status_code == 201, reg.text
    summary = (await client.get("/api/v1/referrals/me")).json()
    assert summary["incoming_status"] == "rejected"
