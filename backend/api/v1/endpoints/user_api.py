from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from sqlalchemy import select
from backend.db.session import get_async_session
from backend.models.models import User, UserProfile, Feedback
from backend.api.v1.endpoints.auth import get_current_user
from backend.core.analytics_service import analytics_service
from backend.core.rate_limiter import authenticated_limit_key, limiter
from backend.services.behavior_analytics import get_user_behavior_analytics
from backend.schemas.feedback import FeedbackCreate
from backend.schemas.user import UserProfile as UserProfileSchema, UserProfileUpdate

router = APIRouter(prefix="/user", tags=["user"])


@router.put("/me/profile", response_model=UserProfileSchema)
@router.patch("/me/profile", response_model=UserProfileSchema)
async def update_my_profile(
    profile_in: UserProfileUpdate,
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user),
):
    """
    Update participant profile (full_name, phone_number, target_instansi).
    """
    profile = await db.scalar(
        select(UserProfile).where(UserProfile.user_id == current_user.id)
    )
    if not profile:
        profile = UserProfile(
            user_id=current_user.id,
            full_name=profile_in.full_name,
            phone_number=profile_in.phone_number,
            target_instansi=profile_in.target_instansi,
        )
        db.add(profile)
    else:
        profile.full_name = profile_in.full_name
        profile.phone_number = profile_in.phone_number
        profile.target_instansi = profile_in.target_instansi

    await db.commit()
    await db.refresh(profile)
    return profile

@router.get("/me/mastery")
async def get_my_mastery(
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get topic mastery statistics for the current user.
    """
    return await analytics_service.get_topic_mastery(db, current_user.id)

@router.get("/me/weak-points")
async def get_my_weak_points(
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user)
):
    """
    Identify weak sub-categories for the current user.
    """
    return await analytics_service.get_weak_points(db, current_user.id)


@router.get("/me/behavior-analytics")
@limiter.limit("30/minute", key_func=authenticated_limit_key)
async def get_my_behavior_analytics(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user),
):
    """Cross-session speed/accuracy quadrants, revision trends, profiles, and personalized recommendations."""
    response.headers["Cache-Control"] = "private, no-store"
    return await get_user_behavior_analytics(db, current_user)

@router.post("/feedback")
@limiter.limit("10/minute", key_func=authenticated_limit_key)
async def submit_feedback(
    request: Request,
    response: Response,
    feedback_in: FeedbackCreate,
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user)
):
    """
    Submit user feedback or suggestions.
    """
    feedback = Feedback(
        user_id=current_user.id,
        category=feedback_in.category,
        content=feedback_in.content,
        path_context=feedback_in.path_context
    )
    db.add(feedback)
    await db.commit()
    return {"message": "Terima kasih! Saran Anda telah kami terima."}
