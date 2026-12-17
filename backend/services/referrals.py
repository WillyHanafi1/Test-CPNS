"""One-time referral attribution and rewards. Callers own the transaction."""
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import logging
from uuid import UUID

from sqlalchemy import func, or_, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from backend.config import settings
from backend.core.rate_limiter import _get_client_ip
from backend.models.models import (
    AuditEvent, ExamResponse, Package, Referral, ReferralIdentity, User,
    UserPackageUnlock, new_referral_code,
)

logger = logging.getLogger(__name__)


WIB = timezone(timedelta(hours=7))
DISPOSABLE_DOMAINS = {
    "mailinator.com", "10minutemail.com", "10minutemail.net", "guerrillamail.com",
    "guerrillamail.net", "guerrillamail.org", "guerrillamail.de", "guerrillamail.info",
    "guerrillamailblock.com", "sharklasers.com", "grr.la", "spam4.me",
    "yopmail.com", "yopmail.fr", "yopmail.net",
    "tempmail.com", "temp-mail.org", "temp-mail.io", "tempmail.org", "tempmailo.com",
    "tmpmail.org", "tmpmail.net", "1secmail.com", "1secmail.org", "1secmail.net",
    "getnada.com", "nada.email", "dispostable.com", "trashmail.com", "maildrop.cc",
    "mohmal.com", "emailondeck.com", "mailnesia.com", "mintemail.com", "dropmail.me",
    "burnermail.io",
}


def _utc(value):
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _digest(kind, value):
    return hmac.new(settings.SECRET_KEY.encode(), f"referral:{kind}:{value}".encode(), hashlib.sha256).hexdigest()


def canonical_email_hash(email):
    local, _, domain = email.strip().casefold().rpartition("@")
    base = local.split("+", 1)[0]
    if base:
        local = base
    if domain in {"gmail.com", "googlemail.com"}:
        local, domain = local.replace(".", ""), "gmail.com"
    return _digest("email", f"{local}@{domain}")


def valid_device_uuid(raw):
    if not raw:
        return None
    try:
        return str(UUID(str(raw).strip()))
    except (ValueError, TypeError):
        return None


def _device_hashes(request, device_id):
    """Collect every valid device UUID from cookies, header, and payload so no field can shadow another."""
    candidates = (
        request.cookies.get("tocpns_device"),
        request.cookies.get("tocpns_ref_device"),
        request.headers.get("x-referral-device"),
        device_id,
    )
    hashes = []
    seen = set()
    for raw in candidates:
        normalized = valid_device_uuid(raw)
        if normalized and normalized not in seen:
            seen.add(normalized)
            hashes.append(_digest("device", normalized))
    return hashes


def _identity(request, device_id):
    ip = _get_client_ip(request)
    ip_hash = _digest("ip", ip) if ip and ip != "unknown" else None
    agent = request.headers.get("user-agent", "").strip()[:512]
    pair = _digest("ip-ua", f"{ip_hash}:{agent}") if ip_hash and agent else None
    devices = _device_hashes(request, device_id)
    return ip_hash, pair, devices


async def _lock_key(db, key):
    # Serializes absence/range checks across workers behind a Postgres transaction pooler.
    if db.get_bind().dialect.name == "postgresql":
        lock = int.from_bytes(hashlib.sha256(key.encode()).digest()[:8], "big", signed=True)
        await db.execute(text("SELECT pg_advisory_xact_lock(:lock)"), {"lock": lock})


def _insert(db, model):
    return (pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert)(model)


def _audit(db, event, actor, referral_id, **details):
    db.add(AuditEvent(actor_id=actor, action=f"referral.{event}",
                      entity_id=str(referral_id), details=details))


async def generate_unique_referral_code(db):
    while True:
        code = new_referral_code()
        await _lock_key(db, "referral-code:" + code)
        if await db.scalar(select(User.id).where(User.referral_code == code)) is None:
            return code


async def record_referral_identity(db, user, request, device_id=None):
    """Store one observation per participant, browser and network combination."""
    if user.role != "participant":
        return
    mailbox = canonical_email_hash(user.email)
    if user.canonical_email_hash != mailbox:
        await _lock_key(db, "referral-email:" + mailbox)
        user.canonical_email_hash = mailbox
    _, pair, devices = _identity(request, device_id)
    if not pair and not devices:
        return
    now = datetime.now(timezone.utc)
    targets = devices or [None]
    for device in targets:
        insert = _insert(db, ReferralIdentity).values(
            user_id=user.id, fingerprint=_digest("identity", f"{device}:{pair}"),
            device_hash=device, ip_agent_hash=pair, last_seen_at=now)
        await db.execute(insert.on_conflict_do_update(
            index_elements=["user_id", "fingerprint"], set_={"last_seen_at": now},
            where=ReferralIdentity.last_seen_at < now - timedelta(minutes=5)))


async def _share_device_or_network(db, inviter_id, device, pair, now, referee_id=None):
    if isinstance(device, str):
        device_hashes = {device}
    elif device:
        device_hashes = {d for d in device if d}
    else:
        device_hashes = set()
    pair_hashes = {pair} if pair else set()
    if referee_id is not None:
        observed = (await db.execute(select(ReferralIdentity.device_hash, ReferralIdentity.ip_agent_hash).where(
            ReferralIdentity.user_id == referee_id))).all()
        for dev_h, pair_h in observed:
            if dev_h:
                device_hashes.add(dev_h)
            if pair_h:
                pair_hashes.add(pair_h)
    if device_hashes and await db.scalar(select(ReferralIdentity.user_id).where(
            ReferralIdentity.user_id == inviter_id, ReferralIdentity.device_hash.in_(device_hashes)).limit(1)):
        return "same_device"
    if pair_hashes and await db.scalar(select(ReferralIdentity.user_id).where(
            ReferralIdentity.user_id == inviter_id, ReferralIdentity.ip_agent_hash.in_(pair_hashes),
            ReferralIdentity.last_seen_at >= now - timedelta(days=7)).limit(1)):
        return "same_network_agent"
    return None


async def attach_referral_on_signup(db, user, code, request, device_id=None):
    """Called only during creation of a participant. Invalid or stale codes never block signup."""
    await record_referral_identity(db, user, request, device_id)
    if not code or not settings.REFERRALS_ENABLED or user.role != "participant":
        return None
    existing = await db.scalar(select(Referral).where(Referral.referee_id == user.id))
    if existing:
        return existing
    normalized_code = code.strip().upper()
    inviter = await db.scalar(select(User).where(
        User.referral_code == normalized_code, User.role == "participant", User.is_active.is_(True)))
    if inviter is None:
        logger.warning("Ignoring invalid or inactive referral code during signup for user %s", user.id)
        _audit(db, "invalid_code", user.id, user.id, code=normalized_code[:16])
        return None
    now = datetime.now(timezone.utc)
    ip, pair, devices = _identity(request, device_id)
    primary_device = devices[0] if devices else None
    if ip:
        await _lock_key(db, "referral-signup-ip:" + ip)
    domain = user.email.rsplit("@", 1)[-1].casefold()
    reason = None
    if user.id == inviter.id:
        reason = "self_referral"
    elif any(domain == bad or domain.endswith("." + bad) for bad in DISPOSABLE_DOMAINS):
        reason = "disposable_email"
    elif not devices:
        reason = "missing_device"
    elif await db.scalar(select(User.id).where(
            User.id != user.id, User.canonical_email_hash == user.canonical_email_hash).limit(1)):
        reason = "duplicate_canonical_email"
    else:
        reason = await _share_device_or_network(db, inviter.id, devices, pair, now)
    if not reason and ip:
        recent = await db.scalar(select(func.count(Referral.id)).where(
            Referral.signup_ip_hash == ip, Referral.created_at >= now - timedelta(days=1)))
        if recent >= 3:
            reason = "ip_velocity_limit"
    row = Referral(referrer_id=inviter.id, referee_id=user.id, referral_code_used=inviter.referral_code,
                   referrer_was_pro=inviter.is_pro_active, status="rejected" if reason else "pending",
                   reject_reason=reason, signup_ip_hash=ip, ip_agent_hash=pair, device_hash=primary_device, created_at=now)
    if inviter.id != user.id:
        user.referred_by_id = inviter.id
    db.add(row)
    await db.flush()
    _audit(db, row.status, user.id, row.id, **({"reason": reason} if reason else {}))
    return row


async def unlocked_package_ids(db, user_id):
    if user_id is None:
        return set()
    return set((await db.scalars(select(UserPackageUnlock.package_id).where(
        UserPackageUnlock.user_id == user_id,
        or_(UserPackageUnlock.expires_at.is_(None), UserPackageUnlock.expires_at > datetime.now(timezone.utc))))).all())


async def _grant_package(db, user_id, package_id, source, row, now):
    insert = _insert(db, UserPackageUnlock).values(
        user_id=user_id, package_id=package_id, source=source, referral_id=row.id, granted_at=now)
    statement = insert.on_conflict_do_update(
        index_elements=["user_id", "package_id"],
        set_={"source": source, "referral_id": row.id, "granted_at": now, "expires_at": None},
        where=UserPackageUnlock.expires_at.is_not(None),
    ).returning(UserPackageUnlock.id)
    if await db.scalar(statement):
        _audit(db, "unlock", user_id, row.id, package_id=str(package_id), source=source)


def _year_start(now):
    year = now.astimezone(WIB).year
    return datetime(year, 1, 1, tzinfo=WIB).astimezone(timezone.utc)


async def _pro_stats(db, user_id, now):
    total, this_year, days = (await db.execute(select(
        func.count(Referral.id),
        func.count(Referral.id).filter(Referral.qualified_at >= _year_start(now)),
        func.coalesce(func.sum(Referral.pro_reward_days).filter(Referral.qualified_at >= _year_start(now)), 0),
    ).where(Referral.referrer_id == user_id, Referral.status == "qualified", Referral.referrer_was_pro.is_(True)))).one()
    return total, this_year, days


async def evaluate_referral_on_exam_finish(db, session, answered_count=None):
    """Called inside the same transaction as official scoring. Ineligible attempts may be retried."""
    if session.is_preview or session.status != "finished" or not session.submitted_at:
        return
    finish = _utc(session.submitted_at)
    if session.end_time:
        finish = min(finish, _utc(session.end_time))
    if finish - _utc(session.start_time) < timedelta(minutes=10):
        return
    if answered_count is not None and answered_count < 55:
        return
    if await db.scalar(select(Package.referral_tier).where(Package.id == session.package_id)) != 1:
        return
    if answered_count is None:
        answered_count = await db.scalar(select(func.count(ExamResponse.id)).where(ExamResponse.session_id == session.id))
    if answered_count < 55:
        return
    row = await db.scalar(select(Referral).where(Referral.referee_id == session.user_id,
        Referral.status == "pending").with_for_update().execution_options(populate_existing=True))
    if not row:
        return
    # One inviter lock orders scoring workers and concurrent DOKU membership extensions.
    inviter = await db.scalar(select(User).where(User.id == row.referrer_id).with_for_update()
                              .execution_options(populate_existing=True))
    now = datetime.now(timezone.utc)
    reason = "inactive_inviter" if not inviter.is_active else await _share_device_or_network(
        db, inviter.id, row.device_hash, row.ip_agent_hash, now, referee_id=row.referee_id)
    if reason:
        row.status, row.reject_reason = "rejected", reason
        _audit(db, "rejected", row.referee_id, row.id, reason=reason)
        return
    tiers = dict((await db.execute(select(Package.referral_tier, Package.id).where(
        Package.referral_tier.in_((2, 3))))).all())
    if len(tiers) != 2:
        logger.error("Referral reward skipped for session %s: TO 2 / TO 3 referral_tier packages not configured", session.id)
        _audit(db, "misconfigured", row.referee_id, row.id, configured_tiers=sorted(tiers.keys()))
        return
    row.status, row.qualified_at, row.qualification_session_id = "qualified", now, session.id
    await db.flush()
    count = await db.scalar(select(func.count(Referral.id)).where(
        Referral.referrer_id == row.referrer_id, Referral.status == "qualified"))
    await _grant_package(db, row.referee_id, tiers[2], "referral_referee", row, now)
    await _grant_package(db, inviter.id, tiers[2], "referral_referrer", row, now)
    if count >= settings.REFERRAL_SECOND_MILESTONE:
        await _grant_package(db, inviter.id, tiers[3], "referral_referrer", row, now)
    if row.referrer_was_pro and not (inviter.is_pro and inviter.pro_expires_at is None):
        total, _, days = await _pro_stats(db, inviter.id, now)
        if total % 3 == 0 and days < 90:
            expires = _utc(inviter.pro_expires_at) if inviter.pro_expires_at else now
            inviter.pro_expires_at = max(now, expires) + timedelta(days=30)
            inviter.is_pro = True
            row.pro_reward_days = 30
            _audit(db, "pro_bonus", inviter.id, row.id, days=30, year=now.astimezone(WIB).year)
            try:
                import inspect
                from backend.api.v1.endpoints.auth import invalidate_auth_principal_cache
                result = invalidate_auth_principal_cache(inviter.email)
                if inspect.isawaitable(result):
                    await result
            except Exception:
                pass
    _audit(db, "qualified", row.referee_id, row.id, session_id=str(session.id))


async def referral_summary(db, user):
    # Aggregate across the whole history, return only recent anonymized rows.
    counts = dict((await db.execute(select(Referral.status, func.count(Referral.id)).where(
        Referral.referrer_id == user.id).group_by(Referral.status))).all())
    recent = (await db.execute(select(Referral.status, Referral.created_at).where(
        Referral.referrer_id == user.id).order_by(Referral.created_at.desc(), Referral.id).limit(30))).all()
    incoming = await db.scalar(select(Referral).where(Referral.referee_id == user.id))
    tiers = dict((await db.execute(select(Package.referral_tier, Package.id).where(
        Package.referral_tier.is_not(None)))).all())
    pro_total, pro_this_year, pro_days = await _pro_stats(db, user.id, datetime.now(timezone.utc))
    return {
        "code": user.referral_code, "share_url": f"{settings.FRONTEND_URL.rstrip('/')}/?ref={user.referral_code}",
        "qualified_count": counts.get("qualified", 0), "pending_count": counts.get("pending", 0),
        "friends": [{"name": f"Peserta {index}", "status": status, "created_at": created}
                    for index, (status, created) in enumerate(recent, 1)],
        "is_pro": user.is_pro_active, "pro_bonus_days_this_year": pro_days,
        "qualified_pro_count_this_year": pro_this_year, "qualified_pro_count_total": pro_total,
        "thresholds": [1, settings.REFERRAL_SECOND_MILESTONE],
        "unlocked_package_ids": sorted(map(str, await unlocked_package_ids(db, user.id))),
        "base_package_id": tiers.get(1), "bonus_package_id": tiers.get(2), "third_package_id": tiers.get(3),
        "incoming_status": incoming.status if incoming else None,
        "qualification_session_id": incoming.qualification_session_id if incoming else None,
    }
