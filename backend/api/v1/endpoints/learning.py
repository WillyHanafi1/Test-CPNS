"""Authenticated practice outside paid packages and scored exam sessions."""

from copy import deepcopy
from datetime import timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.v1.endpoints.auth import AuthPrincipal, get_exam_user
from backend.core.rate_limiter import authenticated_limit_key, limiter
from backend.db.session import get_async_session
from backend.models.models import LearningPlan, User
from backend.services import adaptive


def private(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(
    prefix="/exam/learning", tags=["learning"], dependencies=[Depends(private)]
)


class Benchmark(BaseModel):
    model_config = ConfigDict(extra="forbid")
    profile: Literal[
        "package", "general-2026", "311-85-2026", "286-60-2026", "relative-2026"
    ]


class PracticeAction(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["start", "answer", "defer", "resume"]
    version: int = Field(ge=0, strict=True)
    source: UUID | None = None
    question: str | None = Field(default=None, min_length=1, max_length=90)
    choice: int | None = Field(default=None, ge=0, le=4, strict=True)

    @model_validator(mode="after")
    def validate_action(self):
        if self.action == "answer":
            if self.choice is None or self.question is None:
                raise ValueError("Pilih jawaban pada soal saat ini.")
        elif self.choice is not None or self.question is not None:
            raise ValueError("Aksi ini tidak menerima jawaban.")
        if self.action != "start" and self.source is not None:
            raise ValueError("Sumber hanya digunakan saat memulai latihan.")
        return self


async def locked(db, uid):
    # Lock only the plan once it exists. Serialize concurrent first writes on
    # the parent, then read again in case another device has just created it.
    row = await db.get(LearningPlan, uid, with_for_update=True)
    if row is not None:
        return row
    if not await db.scalar(select(User.id).where(User.id == uid).with_for_update()):
        raise HTTPException(401, "Masuk kembali untuk melanjutkan.")
    row = await db.get(LearningPlan, uid, with_for_update=True)
    if row is None:
        row = LearningPlan(user_id=uid, profile="package", progress={}, version=0)
        db.add(row)
    return row


@router.get("/benchmark")
@limiter.limit("60/minute", key_func=authenticated_limit_key)
async def benchmark(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_async_session),
    user: AuthPrincipal = Depends(get_exam_user),
):
    value = await db.scalar(
        select(LearningPlan.profile).where(LearningPlan.user_id == user.id)
    )
    return {"profile": value or "package"}


@router.put("/benchmark")
@limiter.limit("30/minute", key_func=authenticated_limit_key)
async def set_benchmark(
    request: Request,
    response: Response,
    change: Benchmark,
    db: AsyncSession = Depends(get_async_session),
    user: AuthPrincipal = Depends(get_exam_user),
):
    row = await locked(db, user.id)
    row.profile = change.profile
    await db.commit()
    return change


@router.get("/plan")
@limiter.limit("60/minute", key_func=authenticated_limit_key)
async def get_plan(
    request: Request,
    response: Response,
    source: UUID | None = None,
    db: AsyncSession = Depends(get_async_session),
    user: AuthPrincipal = Depends(get_exam_user),
):
    row = await db.get(LearningPlan, user.id)
    progress = row.progress if row else {}
    day = adaptive.today()
    focus = await adaptive.focus_for(
        db, user.id, source, row.profile if row else "package"
    )
    keys = adaptive.choose(progress, focus, day, user.id)
    focus.pop("weak_topics", None)
    return {
        **adaptive.status(progress, day),
        "version": row.version if row else 0,
        "focus": focus,
        "preview": [adaptive.description(k, progress) for k in keys],
    }


@router.post("/plan")
@limiter.limit("90/minute", key_func=authenticated_limit_key)
async def update_plan(
    request: Request,
    response: Response,
    change: PracticeAction,
    db: AsyncSession = Depends(get_async_session),
    user: AuthPrincipal = Depends(get_exam_user),
):
    row = await locked(db, user.id)
    if row.version != change.version:
        raise HTTPException(
            409,
            "Progres sudah berubah. Muat ulang untuk melanjutkan dari jawaban tersimpan.",
        )
    progress = deepcopy(row.progress)
    day = adaptive.today()
    if change.action == "start":
        focus = await adaptive.focus_for(db, user.id, change.source, row.profile)
        adaptive.start(progress, adaptive.choose(progress, focus, day, user.id))
    elif change.action == "answer":
        adaptive.answer(progress, change.question, change.choice, day)
    elif change.action == "defer":
        progress["defer_until"] = (day + timedelta(days=1)).isoformat()
    else:
        progress.pop("defer_until", None)
    row.progress = progress
    row.version += 1
    payload = {"version": row.version, **adaptive.status(progress, day)}
    await db.commit()
    return payload
