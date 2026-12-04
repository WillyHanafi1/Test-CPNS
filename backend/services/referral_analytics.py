from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from backend.models.models import AuditEvent, ExamSession, Package, Referral, User, UserPackageUnlock, UserTransaction
from backend.services.revenue import payment_time


async def funnel(db, days):
    since = datetime.now(timezone.utc) - timedelta(days=days)
    cohort = select(Referral).where(Referral.created_at >= since).subquery()
    eligible = (select(ExamSession.user_id.label("uid"), func.min(ExamSession.submitted_at).label("finished"))
                .join(Package, Package.id == ExamSession.package_id)
                .join(User, User.id == ExamSession.user_id)
                .where(Package.referral_tier == 1, User.role == "participant",
                       ExamSession.status == "finished", ExamSession.is_preview.is_(False))
                .group_by(ExamSession.user_id)
                .having(func.min(ExamSession.submitted_at) >= since)).subquery()
    registrations, activated = (await db.execute(select(
        func.count(), func.count().filter(cohort.c.status == "qualified")).select_from(cohort))).one()
    finishers = await db.scalar(select(func.count()).select_from(eligible))
    sharers = await db.scalar(select(func.count(func.distinct(AuditEvent.actor_id))).join(
        eligible, eligible.c.uid == AuditEvent.actor_id).where(
        AuditEvent.action == "referral.share", AuditEvent.created_at >= eligible.c.finished))
    children = await db.scalar(select(func.count()).select_from(cohort).join(
        eligible, eligible.c.uid == cohort.c.referrer_id).where(
        cohort.c.status == "qualified", cohort.c.created_at >= eligible.c.finished))
    paid = select(UserTransaction.id).where(
        UserTransaction.user_id == User.id, UserTransaction.transaction_type == "pro_upgrade",
        UserTransaction.payment_status == "success", payment_time() >= User.created_at).exists()
    new, upgrades = (await db.execute(select(func.count(), func.count().filter(paid)).select_from(User)
        .where(User.role == "participant", User.created_at >= since))).one()
    referred_upgrades = await db.scalar(select(func.count()).select_from(cohort)
        .join(User, User.id == cohort.c.referee_id).where(paid))
    unlocks = await db.scalar(select(func.count()).select_from(UserPackageUnlock).where(
        UserPackageUnlock.granted_at >= since, UserPackageUnlock.source.in_(["referral_referrer", "referral_referee"])))
    rejections = dict((await db.execute(select(cohort.c.reject_reason, func.count())
        .where(cohort.c.status == "rejected").group_by(cohort.c.reject_reason))).all())
    return {"days": days, "registered": registrations, "qualified": activated, "finishers": finishers,
            "sharers": sharers, "activated_by_finishers": children, "new_participants": new,
            "upgrades": upgrades, "referred_upgrades": referred_upgrades, "unlocks": unlocks,
            "rejections": rejections}
