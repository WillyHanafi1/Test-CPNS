"""Rules use real database transactions; the contention case exercises PostgreSQL locks."""
import asyncio
from datetime import datetime, timedelta, timezone
import os
from uuid import uuid4

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker
from starlette.requests import Request

from backend.models.models import AuditEvent, ExamResponse, ExamSession, Package, User, UserPackageUnlock
from backend.services import referrals as program


def request(ip, agent="Browser"):
    return Request({"type": "http", "client": (ip, 4000),
                    "headers": [(b"user-agent", agent.encode())]})


async def account(db, email=None, **kwargs):
    user = User(email=email or f"{uuid4().hex}@example.org", hashed_password="test", **kwargs)
    db.add(user)
    await db.flush()
    return user


async def packages(db):
    rows = [Package(title=f"TO {tier}", description="SKD", category="Mix",
                    referral_tier=tier if tier <= 3 else None, is_premium=tier != 1)
            for tier in range(1, 5)]
    db.add_all(rows)
    await db.flush()
    return rows


async def attempt(db, learner, pkg, minutes=20, *, status="finished", preview=False):
    finish = datetime.now(timezone.utc)
    exam = ExamSession(user_id=learner.id, package_id=pkg.id, start_time=finish - timedelta(minutes=minutes),
                       submitted_at=finish, end_time=finish + timedelta(minutes=1), status=status, is_preview=preview)
    db.add(exam)
    await db.flush()
    return exam


async def invite(db, inviter, n, email=None):
    learner = await account(db, email)
    row = await program.attach_referral_on_signup(
        db, learner, inviter.referral_code, request(f"192.0.2.{n}", f"Browser {n}"), uuid4())
    assert row.status == "pending"
    return learner, row


async def test_completed_to1_confers_exactly_two_milestones_and_double_sided_reward(db_session):
    db = db_session
    one, two, three, four = await packages(db)
    inviter = await account(db)
    for pos in range(1, 4):
        learner, row = await invite(db, inviter, pos)
        for pkg, minutes, count, status, preview in [
            (one, 9, 110, "finished", False), (one, 10, 54, "finished", False),
            (one, 15, 60, "finished", True), (one, 10, 110, "processing", False),
            (two, 15, 60, "finished", False),
        ]:
            invalid = await attempt(db, learner, pkg, minutes, status=status, preview=preview)
            await program.evaluate_referral_on_exam_finish(db, invalid, count)
            assert row.status == "pending"
        valid = await attempt(db, learner, one, 10)
        db.add_all(ExamResponse(session_id=valid.id, question_id=uuid4(), option_id=uuid4(), mutation_id=uuid4().hex)
                   for _ in range(55))
        await db.flush()
        await program.evaluate_referral_on_exam_finish(db, valid)
        await program.evaluate_referral_on_exam_finish(db, valid, 55)
        assert row.status == "qualified" and row.qualification_session_id == valid.id
        assert await program.unlocked_package_ids(db, learner.id) == {two.id}
        expected = {two.id} if pos == 1 else {two.id, three.id}
        assert await program.unlocked_package_ids(db, inviter.id) == expected
    summary = await program.referral_summary(db, inviter)
    assert summary["qualified_count"] == 3 and summary["thresholds"] == [1, 2]
    assert await db.scalar(select(func.count(UserPackageUnlock.id))) == 5
    assert await db.scalar(select(func.count(AuditEvent.id)).where(AuditEvent.action == "referral.qualified")) == 3


async def test_referee_must_invite_two_own_friends_for_third_package(db_session):
    db = db_session
    one, two, three, _ = await packages(db)
    first = await account(db)
    next_inviter, _ = await invite(db, first, 1)
    await program.evaluate_referral_on_exam_finish(db, await attempt(db, next_inviter, one), 60)
    first_friend, _ = await invite(db, next_inviter, 2)
    await program.evaluate_referral_on_exam_finish(db, await attempt(db, first_friend, one), 60)
    assert await program.unlocked_package_ids(db, next_inviter.id) == {two.id}
    second_friend, _ = await invite(db, next_inviter, 3)
    await program.evaluate_referral_on_exam_finish(db, await attempt(db, second_friend, one), 60)
    assert await program.unlocked_package_ids(db, next_inviter.id) == {two.id, three.id}


async def test_pro_rewards_every_three_only_when_pro_at_attribution_with_annual_cap(db_session):
    db = db_session
    one, *_ = await packages(db)
    expiry = datetime.now(timezone.utc) + timedelta(days=100)
    inviter = await account(db, is_pro=False)
    previous, row = await invite(db, inviter, 1)
    assert not row.referrer_was_pro
    inviter.is_pro, inviter.pro_expires_at = True, expiry
    await program.evaluate_referral_on_exam_finish(db, await attempt(db, previous, one), 55)
    for number in range(1, 13):
        learner, row = await invite(db, inviter, number + 1)
        await program.evaluate_referral_on_exam_finish(db, await attempt(db, learner, one), 55)
        assert row.pro_reward_days == (30 if number in (3, 6, 9) else 0)
        assert program._utc(inviter.pro_expires_at) == expiry + timedelta(days=min(90, number // 3 * 30))
    assert (await program.referral_summary(db, inviter))["pro_bonus_days_this_year"] == 90


async def test_lifetime_pro_cannot_be_shortened(db_session):
    db = db_session
    one, *_ = await packages(db)
    inviter = await account(db, is_pro=True, pro_expires_at=None)
    for n in range(3):
        learner, row = await invite(db, inviter, n + 1)
        await program.evaluate_referral_on_exam_finish(db, await attempt(db, learner, one), 55)
        assert row.pro_reward_days == 0
    assert inviter.is_pro and inviter.pro_expires_at is None


async def test_identity_rejections_and_shared_network_on_distinct_devices(db_session):
    db = db_session
    owner = await account(db, "bu.di+owner@gmail.com")
    browser = uuid4()
    original = request("192.0.2.1", "browser one")
    await program.attach_referral_on_signup(db, owner, None, original, browser)
    checks = [
        ("budi+child@googlemail.com", "192.0.2.2", "browser two", uuid4(), "duplicate_canonical_email"),
        ("fake@temp-mail.org", "192.0.2.3", "browser three", uuid4(), "disposable_email"),
        ("device@example.org", "192.0.2.4", "browser four", browser, "same_device"),
        ("pair@example.org", "192.0.2.1", "browser one", uuid4(), "same_network_agent"),
        ("good@example.org", "192.0.2.1", "another agent", uuid4(), None),
    ]
    for email, ip, agent, device, expected in checks:
        learner = await account(db, email)
        ref = await program.attach_referral_on_signup(db, learner, owner.referral_code, request(ip, agent), device)
        assert ref.reject_reason == expected
        assert ref.status == ("rejected" if expected else "pending")
        assert ref.signup_ip_hash != ip and ref.device_hash != str(device)
    mine = await program.attach_referral_on_signup(db, owner, owner.referral_code, original, browser)
    assert mine.reject_reason == "self_referral"


async def test_velocity_limit_and_immutable_attribution(db_session):
    db = db_session
    a, b = await account(db), await account(db)
    for n in range(4):
        learner = await account(db)
        row = await program.attach_referral_on_signup(db, learner, a.referral_code, request("192.0.2.9", str(n)), uuid4())
        assert row.status == ("pending" if n < 3 else "rejected")
        if n == 3:
            assert row.reject_reason == "ip_velocity_limit"
        assert (await program.attach_referral_on_signup(db, learner, b.referral_code, request("192.0.2.10"), uuid4())).id == row.id
        assert learner.referred_by_id == a.id


async def test_invalid_or_inactive_referral_code_never_blocks_signup(db_session):
    db = db_session
    inactive_inviter = await account(db, is_active=False)
    learner_a = await account(db)
    learner_b = await account(db)
    assert await program.attach_referral_on_signup(db, learner_a, "NOPE1234", request("192.0.2.20", "Agent A"), uuid4()) is None
    assert await program.attach_referral_on_signup(db, learner_b, inactive_inviter.referral_code, request("192.0.2.21", "Agent B"), uuid4()) is None
    assert learner_a.referred_by_id is None and learner_b.referred_by_id is None
    assert await db.scalar(select(func.count(AuditEvent.id)).where(AuditEvent.action == "referral.invalid_code")) == 2


async def test_misconfigured_referral_tiers_never_breaks_exam_scoring(db_session):
    db = db_session
    one = Package(title="TO 1 Only", description="SKD", category="Mix", referral_tier=1, is_premium=False)
    db.add(one)
    await db.flush()
    inviter = await account(db)
    learner, row = await invite(db, inviter, 50)
    exam = await attempt(db, learner, one, 15)
    # Must not raise RuntimeError even when tier 2/3 packages are absent.
    await program.evaluate_referral_on_exam_finish(db, exam, 60)
    assert row.status == "pending"
    assert await db.scalar(select(func.count(AuditEvent.id)).where(AuditEvent.action == "referral.misconfigured")) == 1


async def test_device_cookie_fallback_and_cross_session_exam_device_rejection(db_session):
    db = db_session
    one, _, _, _ = await packages(db)
    inviter = await account(db)
    shared_device = uuid4()
    inviter_req = Request({
        "type": "http",
        "client": ("192.0.2.30", 4000),
        "headers": [
            (b"user-agent", b"Inviter Laptop"),
            (b"cookie", f"tocpns_ref_device={shared_device}".encode()),
        ],
    })
    await program.record_referral_identity(db, inviter, inviter_req)
    # Referee signs up from a completely distinct mobile IP and device (passes signup check).
    learner, row = await invite(db, inviter, 31)
    assert row.status == "pending"
    # Referee then starts/takes the exam on the inviter's browser/device via cookie fallback.
    await program.record_referral_identity(db, learner, inviter_req)
    exam = await attempt(db, learner, one, 15)
    await program.evaluate_referral_on_exam_finish(db, exam, 60)
    assert row.status == "rejected" and row.reject_reason == "same_device"
    assert await program.unlocked_package_ids(db, learner.id) == set()
    assert await program.unlocked_package_ids(db, inviter.id) == set()


async def test_cookie_shadowing_and_non_gmail_plus_alias_are_rejected(db_session):
    db = db_session
    inviter = await account(db, "peserta.asli@outlook.com")
    inviter_cookie_device = uuid4()
    inviter_req = Request({
        "type": "http",
        "client": ("192.0.2.40", 4000),
        "headers": [
            (b"user-agent", b"Inviter Chrome"),
            (b"cookie", f"tocpns_device={inviter_cookie_device}".encode()),
        ],
    })
    await program.record_referral_identity(db, inviter, inviter_req)

    # 1. Cookie shadowing: attacker sends fresh spoofed body device_id + different IP/UA
    # while browser still sends inviter's device cookie -> MUST be caught as same_device.
    shadow_learner = await account(db, "shadow@example.org")
    shadow_req = Request({
        "type": "http",
        "client": ("198.51.100.41", 4000),
        "headers": [
            (b"user-agent", b"Spoofed Agent"),
            (b"cookie", f"tocpns_device={inviter_cookie_device}".encode()),
        ],
    })
    shadow_ref = await program.attach_referral_on_signup(
        db, shadow_learner, inviter.referral_code, shadow_req, uuid4()
    )
    assert shadow_ref.status == "rejected" and shadow_ref.reject_reason == "same_device"

    # 2. Non-Gmail +alias self-referral (Outlook) -> MUST be caught as duplicate_canonical_email.
    alias_learner = await account(db, "peserta.asli+farm1@outlook.com")
    alias_ref = await program.attach_referral_on_signup(
        db, alias_learner, inviter.referral_code, request("198.51.100.42", "Clean Agent"), uuid4()
    )
    assert alias_ref.status == "rejected" and alias_ref.reject_reason == "duplicate_canonical_email"

    # 3. Non-Gmail dots remain distinct (no false positive between peserta.asli@outlook.com and pesertaasli@outlook.com).
    distinct_learner = await account(db, "pesertaasli@outlook.com")
    distinct_ref = await program.attach_referral_on_signup(
        db, distinct_learner, inviter.referral_code, request("198.51.100.43", "Another Agent"), uuid4()
    )
    assert distinct_ref.status == "pending" and distinct_ref.reject_reason is None


@pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL", "").startswith("postgresql"), reason="Tests real PostgreSQL row locks")
async def test_parallel_activation_workers_award_once(db_session):
    db = db_session
    one, two, three, _ = await packages(db)
    initial = datetime.now(timezone.utc) + timedelta(days=5)
    inviter = await account(db, is_pro=True, pro_expires_at=initial)
    sessions = []
    for n in range(1, 4):
        learner, _ = await invite(db, inviter, n)
        sessions.append((await attempt(db, learner, one)).id)
    await db.commit()
    maker = async_sessionmaker(db.bind, expire_on_commit=False)
    async def score_one(key):
        async with maker.begin() as tx:
            exam = await tx.get(ExamSession, key)
            await program.evaluate_referral_on_exam_finish(tx, exam, 55)
    await asyncio.gather(*(score_one(key) for key in [*sessions, *reversed(sessions)]))
    await db.refresh(inviter)
    assert inviter.pro_expires_at == initial + timedelta(days=30)
    assert await db.scalar(select(func.count(UserPackageUnlock.id))) == 5
    assert await db.scalar(select(func.count(AuditEvent.id)).where(AuditEvent.action == "referral.pro_bonus")) == 1
