from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.v1.endpoints.auth import get_current_user
from backend.config import settings
from backend.core.rate_limiter import limiter
from backend.db.session import get_async_session
from backend.models.models import AuditEvent, User, UserProfile
from backend.schemas.referral import ReferralShare, ReferralSummary, ReferralValidation
from backend.services import referrals

router = APIRouter(prefix="/referrals", tags=["referrals"])


@router.get("/validate", response_model=ReferralValidation)
@limiter.limit("30/minute")
async def validate_code(request: Request, response: Response, code: str = Query(min_length=1, max_length=16),
                        db: AsyncSession = Depends(get_async_session)):
    response.headers["Cache-Control"] = "no-store"
    if not settings.REFERRALS_ENABLED:
        return {"valid": False}
    row = (await db.execute(select(User.id, UserProfile.full_name).outerjoin(
        UserProfile, UserProfile.user_id == User.id).where(
        User.referral_code == code.strip().upper(), User.is_active.is_(True), User.role == "participant"
    ))).one_or_none()
    if row is None:
        return {"valid": False}
    words = (row.full_name or "").split()
    return {"valid": True, "first_name": words[0] if words else "Peserta TOCPNS"}


@router.get("/me", response_model=ReferralSummary)
async def my_referrals(request: Request, response: Response, user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_async_session)):
    response.headers["Cache-Control"] = "private, no-store"
    await referrals.record_referral_identity(db, user, request, request.headers.get("X-Referral-Device"))
    summary = await referrals.referral_summary(db, user)
    await db.commit()
    return {**summary, "enabled": settings.REFERRALS_ENABLED}


@router.post("/share", status_code=204)
@limiter.limit("20/minute")
async def record_share(request: Request, response: Response, payload: ReferralShare,
                       user: User = Depends(get_current_user), db: AsyncSession = Depends(get_async_session)):
    if not settings.REFERRALS_ENABLED or user.role != "participant":
        raise HTTPException(403, "Program undangan sedang tidak tersedia.")
    await referrals.record_referral_identity(db, user, request, request.headers.get("X-Referral-Device"))
    db.add(AuditEvent(actor_id=user.id, action="referral.share", entity_id=str(user.id),
                      details={"channel": payload.channel}))
    await db.commit()
    return Response(status_code=204)
