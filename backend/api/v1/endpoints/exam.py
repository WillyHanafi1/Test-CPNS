from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Body, Query, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import uuid
from async_timeout import timeout
import logging
import traceback
from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict
from typing import List, Optional

from backend.db.session import get_async_session
from backend.config import settings
from backend.models.models import Package, Question, QuestionOption, ExamSession, User
from backend.api.v1.endpoints.auth import AuthPrincipal, get_current_user, get_exam_user
from backend.core.redis_service import redis_service
from backend.core.rate_limiter import limiter, authenticated_limit_key
from backend.schemas.exam import ExamSessionListItem, ExamSubmission
from backend.core.tasks import calculate_exam_score, async_run_scoring
from backend.services import exams as durable
from backend.services import exam_activity, exam_evaluation, exam_navigation, exam_study, item_analytics
from backend.services.referrals import record_referral_identity, unlocked_package_ids
from backend.models.models import PackageRevision, ExamResponse, ExamStudy
from pydantic import Field
from sqlalchemy import func, case

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/exam", tags=["exam"])

# ==============================================================
# SCHEMA RESPONSE (ANTI-CHEAT & FIX SERIALIZATION ERROR)
# ==============================================================
class OptionResponse(BaseModel):
    id: uuid.UUID
    label: str
    content: str
    image_url: Optional[str] = None
    # KUNCI JAWABAN (score) SENGAJA TIDAK DIMASUKKAN AGAR AMAN
    model_config = ConfigDict(from_attributes=True)

class QuestionResponse(BaseModel):
    id: uuid.UUID
    content: str
    image_url: Optional[str] = None
    segment: str
    sub_category: Optional[str] = None
    number: int
    options: List[OptionResponse]
    # PEMBAHASAN (discussion) SENGAJA TIDAK DIMASUKKAN
    model_config = ConfigDict(from_attributes=True)

class PackageResponse(BaseModel):
    id: uuid.UUID
    title: str
    questions: List[QuestionResponse]
    model_config = ConfigDict(from_attributes=True)

class StartExamResponse(BaseModel):
    activity_version: int = Field(default_factory=lambda: 2 if settings.EXAM_ANALYTICS_V2_ENABLED else 1)
    session_id: uuid.UUID
    start_time: Optional[datetime] = None
    package: PackageResponse
    end_time: datetime
    server_now: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    writer_epoch: int = 1
    writer_id: Optional[str] = None
    status: str = "ongoing"
    answers: dict = Field(default_factory=dict)
    revisions: dict = Field(default_factory=dict)

class ReviewOptionResponse(BaseModel):
    id: uuid.UUID
    label: str
    content: str
    image_url: Optional[str] = None
    score: int
    model_config = ConfigDict(from_attributes=True)

class ReviewQuestionResponse(BaseModel):
    id: uuid.UUID
    content: str
    image_url: Optional[str] = None
    discussion: Optional[str] = None
    segment: str
    sub_category: Optional[str] = None
    number: int
    options: List[ReviewOptionResponse]
    selected_option_id: Optional[uuid.UUID] = None
    model_config = ConfigDict(from_attributes=True)

class ReviewSessionResponse(BaseModel):
    session_id: uuid.UUID
    revision_id: Optional[uuid.UUID] = None
    package_title: str
    total_score: int
    score_twk: int
    score_tiu: int
    score_tkp: int
    questions: List[ReviewQuestionResponse]
    model_config = ConfigDict(from_attributes=True)
# ==============================================================

@router.post("/start/{package_id}", response_model=StartExamResponse)
@limiter.limit("12/minute", key_func=authenticated_limit_key)
async def start_exam(
    request: Request,
    response: Response,
    package_id: uuid.UUID,
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user),
    writer_id: Optional[str] = Query(None, max_length=100),
):
    await record_referral_identity(db, current_user, request, request.headers.get("X-Referral-Device"))
    response = await durable.start(db, package_id, current_user, writer_id,
        protocol=2 if request.headers.get("X-Exam-Protocol") == "2" else 1)
    if response is not None:
        return response
    legacy = await db.scalar(select(ExamSession).where(
        ExamSession.user_id == current_user.id, ExamSession.package_id == package_id,
        ExamSession.status == "ongoing").with_for_update())
    response = await durable.session_payload(db, legacy)
    valid_ids = [str(o["id"]) for q in response["package"]["questions"] for o in q["options"]]
    if valid_ids:
        await redis_service.redis.sadd(f"valid_options:{legacy.id}", *valid_ids)
        await redis_service.redis.expire(f"valid_options:{legacy.id}", 10800)
    await db.commit()
    return response

@router.post("/session/{session_id}/activity")
@limiter.limit("15/minute", key_func=authenticated_limit_key)
async def save_activity(
    request: Request, response: Response, session_id: uuid.UUID, background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_async_session), current_user: AuthPrincipal = Depends(get_exam_user),
):
    payload = await exam_activity.read_batch(request)
    if not settings.EXAM_ANALYTICS_V2_ENABLED:
        payload.navigation = None
    attempt = await durable.owned_session(db, session_id, current_user.id)
    return await exam_activity.checkpoint(db, attempt, payload, background_tasks=background_tasks)


@router.get("/session/{session_id}/analysis")
@limiter.limit("30/minute", key_func=authenticated_limit_key)
async def get_analysis(
    request: Request, response: Response, session_id: uuid.UUID,
    db: AsyncSession = Depends(get_async_session), current_user: AuthPrincipal = Depends(get_exam_user),
    include_peers: bool = True,
):
    response.headers["Cache-Control"] = "private, no-store"
    attempt = await durable.owned_session(db, session_id, current_user.id)
    if attempt.status != "finished":
        raise HTTPException(403, "Analisis tersedia setelah penilaian selesai.")
    analysis = await exam_activity.report(db, attempt)
    if include_peers and analysis and attempt.revision_id:
        try:
            async with timeout(3):
                benchmarks = await item_analytics.get_peer_benchmarks(
                    db, attempt.revision_id, viewer_id=current_user.id,
                )
        except Exception as exc:
            # The optional benchmark cannot make a private report unavailable.
            logger.warning("Peer benchmark unavailable: %s", type(exc).__name__)
            benchmarks = {}
            await db.rollback()
        if benchmarks:
            analysis = {**analysis, "benchmarks": benchmarks}
    if analysis and not settings.EXAM_ANALYTICS_V2_ENABLED:
        # Present the expanded report without destroying the current cached format.
        analysis = {**analysis, "insights": {**analysis["insights"], "version": 1, "review_groups": []},
                    "questions": {key: {**item, "visit_details": []}
                                  for key, item in analysis["questions"].items()}}
        analysis.pop("menu", None)
    return {"analysis": analysis}


@router.get("/session/{session_id}/evaluation")
@limiter.limit("30/minute", key_func=authenticated_limit_key)
async def get_evaluation(
    request: Request, response: Response, session_id: uuid.UUID,
    db: AsyncSession = Depends(get_async_session), current_user: AuthPrincipal = Depends(get_exam_user),
):
    response.headers["Cache-Control"] = "private, no-store"
    attempt = await exam_evaluation.finished_attempt(db, session_id, current_user.id)
    return {"questions": await exam_evaluation.question_outcomes(db, attempt),
            "legacy": attempt.revision_id is None}


@router.get("/session/{session_id}/study")
@limiter.limit("30/minute", key_func=authenticated_limit_key)
async def get_study(
    request: Request, response: Response, session_id: uuid.UUID, history: bool = False,
    db: AsyncSession = Depends(get_async_session), current_user: AuthPrincipal = Depends(get_exam_user),
):
    response.headers["Cache-Control"] = "private, no-store"
    attempt = await exam_evaluation.finished_attempt(db, session_id, current_user.id)
    state = exam_study.as_dict(await db.get(ExamStudy, attempt.id))
    if history:
        state["previous"] = await exam_study.previous_attempts(db, attempt)
    return state


@router.post("/session/{session_id}/study")
@limiter.limit("120/minute", key_func=authenticated_limit_key)
async def update_study(
    request: Request, response: Response, session_id: uuid.UUID, change: exam_study.Change,
    db: AsyncSession = Depends(get_async_session), current_user: AuthPrincipal = Depends(get_exam_user),
):
    response.headers["Cache-Control"] = "private, no-store"
    attempt = await exam_evaluation.finished_attempt(db, session_id, current_user.id, lock=True)
    return await exam_study.save(db, attempt, change)


@router.post("/report-usage", status_code=204)
@limiter.limit("20/minute", key_func=authenticated_limit_key)
async def report_usage(
    request: Request, response: Response, payload: exam_navigation.ReportUsage,
    background_tasks: BackgroundTasks, current_user: AuthPrincipal = Depends(get_exam_user),
):
    if settings.EXAM_ANALYTICS_V2_ENABLED:
        background_tasks.add_task(exam_navigation.record_usage, payload)


@router.post("/autosave/{session_id}")
@limiter.limit("240/minute", key_func=authenticated_limit_key)
async def autosave_answer(
    request: Request,
    response: Response,
    session_id: uuid.UUID,
    question_id: uuid.UUID = Body(...),
    option_id: uuid.UUID = Body(...),
    mutation_id: str = Body(default="legacy", max_length=100),
    expected_revision: int = Body(default=0, ge=0),
    writer_epoch: int = Body(default=1, ge=1),
    writer_id: Optional[str] = Body(default=None, max_length=100),
    db: AsyncSession = Depends(get_async_session),
    current_user: AuthPrincipal = Depends(get_exam_user)
):
    attempt = await durable.owned_session(db, session_id, current_user.id, lock=True)
    if attempt.revision_id:
        return await durable.save(db, attempt, question_id, option_id, mutation_id,
                                  expected_revision, writer_epoch, writer_id)
    if not await db.scalar(select(QuestionOption.id).where(
        QuestionOption.id == option_id, QuestionOption.question_id == question_id)):
        raise HTTPException(400, "Pilihan tidak sesuai dengan soal.")
    # 1. Validation - Ownership & duplicate limit
    session_result = await db.execute(
        select(ExamSession).where(
            ExamSession.id == session_id,
            ExamSession.user_id == current_user.id,
            ExamSession.status == "ongoing"
        )
    )
    session = session_result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Sesi ujian tidak ditemukan.")

    # 2. Redis-based rate limiting (atomic with Lua-like logic in Python)
    rate_key = f"rate_limit:autosave:{current_user.id}"
    # Use redis pipeline for a bit more atomicity if needed, but current logic is actually okay if window is short
    # Better: Use a Lua script to ensure INCR + EXPIRE happen atomically if it's the first hit
    lua_rate_limit = """
    local current = redis.call('INCR', KEYS[1])
    if current == 1 then
        redis.call('EXPIRE', KEYS[1], ARGV[1])
    end
    return current
    """
    current_count = await redis_service.redis.eval(lua_rate_limit, 1, rate_key, 5)
    
    if current_count > 10:
        raise HTTPException(
            status_code=429,
            detail="Terlalu banyak permintaan. Coba lagi dalam beberapa detik."
        )

    # 3. Validasi Batas Waktu dari Redis
    session_meta_key = f"session_meta:{session_id}"
    end_time_ts = await redis_service.redis.get(session_meta_key)
    
    if not end_time_ts:
        # Session valid tapi Redis cache expired — restore dari DB
        if session.end_time:
            end_time_ts_val = session.end_time.replace(tzinfo=timezone.utc).timestamp()
            await redis_service.redis.setex(session_meta_key, 10800, str(end_time_ts_val))
            end_time_ts = str(end_time_ts_val)
        else:
            raise HTTPException(status_code=500, detail="Data waktu ujian tidak ditemukan")

    now_ts = datetime.now(timezone.utc).timestamp()
    if now_ts > float(end_time_ts):
        raise HTTPException(status_code=403, detail="Waktu ujian sudah habis. Jawaban baru tidak bisa disimpan.")

    # 4. Validation - Option integrity (Redis Set for Performance & Security)
    valid_options_key = f"valid_options:{session_id}"
    is_valid = await redis_service.redis.sismember(valid_options_key, str(option_id))
    
    if not is_valid:
        # HAPUS FALLBACK DB. Langsung tolak jika ID opsi ngawur.
        raise HTTPException(status_code=400, detail="Pilihan jawaban tidak valid atau bukan dari paket soal ini")

    # 4b. [SECURITY] Validate question_id belongs to the session's package
    # Without this, an attacker could save answers under arbitrary question_ids
    # from different packages, corrupting scoring data.
    valid_questions_key = f"valid_questions:{session_id}"
    has_valid_questions = await redis_service.redis.exists(valid_questions_key)
    
    if not has_valid_questions:
        # Populate valid questions set from DB (same pattern as valid_options)
        from backend.models.models import Question
        q_result = await db.execute(
            select(Question.id).where(Question.package_id == session.package_id)
        )
        question_ids = [str(row[0]) for row in q_result.fetchall()]
        if question_ids:
            await redis_service.redis.sadd(valid_questions_key, *question_ids)
            await redis_service.redis.expire(valid_questions_key, 10800)
    
    is_valid_question = await redis_service.redis.sismember(valid_questions_key, str(question_id))
    if not is_valid_question:
        raise HTTPException(status_code=400, detail="Soal tidak valid atau bukan dari paket ujian ini")

    # 5. Proses simpan jika waktu masih ada
    # Rule: Always save to Redis first for anti-lag
    # Key format: exam_answers:{user_id}:{session_id}
    # Using Hash to store question_id -> option_id mapping
    cache_key = f"exam_answers:{current_user.id}:{session_id}"
    
    await redis_service.redis.hset(cache_key, str(question_id), str(option_id))
    
    # Optional: Set expiry for the hash (e.g. 3 hours)
    await redis_service.redis.expire(cache_key, 10800)
    
    return {"status": "saved"}


@router.post("/finish/{session_id}")
@limiter.limit("12/minute", key_func=authenticated_limit_key)
async def finish_exam(
    request: Request,
    response: Response,
    session_id: uuid.UUID,
    submission: ExamSubmission | None = None,
    db: AsyncSession = Depends(get_async_session),
    current_user: AuthPrincipal = Depends(get_exam_user)
):
    attempt = await durable.owned_session(db, session_id, current_user.id, lock=True)
    if submission is None and attempt.revision_id and attempt.writer_id and attempt.status == "ongoing":
        raise HTTPException(409, {"code": "update_required", "message": "Muat ulang halaman untuk mengumpulkan ujian."})
    submission = submission or ExamSubmission()
    if attempt.revision_id:
        dispatch = await durable.submit(db, attempt, submission)
        # A durable job is already committed; periodic reconciliation survives broker failure.
        if dispatch:
            import asyncio
            try:
                await asyncio.to_thread(calculate_exam_score.delay, str(attempt.id), str(current_user.id), current_user.email)
            except Exception:
                logger.warning("Scoring dispatch deferred; durable job retained")
        return {"status": attempt.status}
    session = attempt
    
    if session.status == "finished":
        return {
            "status": "already finished",
            "total_score": session.total_score,
            "score_twk": session.score_twk,
            "score_tiu": session.score_tiu,
            "score_tkp": session.score_tkp
        }

    if session.status == "processing":
        return {"status": "processing", "message": "Result is being calculated"}

    durable.check_deadline(session, submission.mode, datetime.now(timezone.utc))

    # PREVENT DEADLOCK: Commit the 'processing' status and release the FOR UPDATE lock
    # BEFORE we execute calculate_exam_score or async_run_scoring
    session.status = "processing"
    await db.commit()

    # 2. Try Celery background task first, fallback to synchronous scoring
    try:
        calculate_exam_score.delay(
            str(session_id), 
            str(current_user.id),
            current_user.email
        )
        # Celery accepted the task
        return {
            "status": "processing",
            "message": "Jawaban sudah terkumpul. Kami sedang menghitung skormu.",
            "total_score": 0
        }
    except Exception as e:
        # Celery worker/broker not available — score synchronously as fallback
        logger.warning(f"Celery unavailable ({e}), falling back to synchronous scoring")
        try:
            await async_run_scoring(
                str(session_id), str(current_user.id), current_user.email
            )
            # Re-fetch session to get updated scores from the scoring function
            await db.refresh(session)
            return {
                "status": "finished",
                "package_id": str(session.package_id),
                "total_score": session.total_score or 0,
                "score_twk": session.score_twk or 0,
                "score_tiu": session.score_tiu or 0,
                "score_tkp": session.score_tkp or 0
            }
        except Exception:
            # Revert status agar user bisa retry
            try:
                session.status = "ongoing"
                await db.commit()
            except Exception as revert_err:
                logger.error(f"CRITICAL: Failed to revert session {session_id} to ongoing: {revert_err}")
                # Session stuck in 'processing' — manual intervention needed
            logger.error(traceback.format_exc())
            raise HTTPException(status_code=500, detail="Gagal menghitung nilai ujian. Silakan coba lagi.")

@router.get("/result/{session_id}")
@limiter.limit("60/minute", key_func=authenticated_limit_key)
async def get_exam_result(
    request: Request,
    response: Response,
    session_id: uuid.UUID,
    include_answers: bool = False,
    db: AsyncSession = Depends(get_async_session),
    current_user: AuthPrincipal = Depends(get_exam_user)
):
    # Fetch session without locking (pure read-only for polling)
    result = await db.execute(
        select(ExamSession, Package)
        .outerjoin(Package, Package.id == ExamSession.package_id)
        .where(
            ExamSession.id == session_id,
            ExamSession.user_id == current_user.id
        )
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Session not found")
    session, package = row

    # Fast polling path: skip PackageRevision JSONB, unlocked_package_ids, and validation_errors.
    if session.status == "processing":
        answers = None
        if include_answers and session.revision_id:
            rows = await db.execute(
                select(ExamResponse.question_id, ExamResponse.option_id)
                .where(ExamResponse.session_id == session.id)
            )
            answers = {str(question_id): str(option_id) for question_id, option_id in rows}
        return {
            **({"answers": answers} if answers is not None else {}),
            "passing_grades": dict(durable.PASSING_GRADE),
            "revision_id": session.revision_id,
            "status": session.status,
            "package_id": str(session.package_id),
            "package_title": package.title if package else None,
            "referral_tier": package.referral_tier if package else None,
            "can_repeat": False,
            "ranking_available": False,
            "total_score": 0,
            "score_twk": 0,
            "score_tiu": 0,
            "score_tkp": 0,
            "is_passed": None,
        }

    meta = await durable.get_revision_meta(db, session.revision_id) if session.revision_id else None
    package_title = (meta["title"] if meta and meta.get("title") else None) or (package.title if package else None)
    can_repeat = False
    if session.status == "finished" and not session.is_preview and package and not package.is_weekly:
        unlocked = (
            await unlocked_package_ids(db, current_user.id)
            if (package.is_premium and not current_user.is_pro_active)
            else ()
        )
        if durable.access_decision(package, current_user, unlocked_package_ids=unlocked)["has_access"]:
            if package.published_revision_id:
                pub_meta = (
                    meta
                    if (meta and session.revision_id == package.published_revision_id)
                    else await durable.get_revision_meta(db, package.published_revision_id)
                )
                can_repeat = bool(pub_meta and pub_meta["is_valid"])
            else:
                # Older packages can still start from their live questions until their first revision is published.
                current_package = await db.scalar(
                    select(Package).where(Package.id == session.package_id)
                    .options(selectinload(Package.questions).selectinload(Question.options))
                )
                can_repeat = current_package is not None and not durable.validation_errors(
                    durable.snapshot(current_package)
                )
    answers = None
    if include_answers and session.status == "finished":
        if meta:
            rows = await db.execute(select(ExamResponse.question_id, ExamResponse.option_id)
                                    .where(ExamResponse.session_id == session.id))
            answers = {str(question_id): str(option_id) for question_id, option_id in rows}
        else:
            from backend.models.models import Answer
            rows = await db.execute(select(Answer.question_id, Answer.option_id)
                                    .where(Answer.session_id == session.id, Answer.option_id.is_not(None)))
            answers = {str(question_id): str(option_id) for question_id, option_id in rows}
    return {
        **({"answers": answers} if answers is not None else {}),
        "passing_grades": meta["passing_grades"] if meta else dict(durable.PASSING_GRADE),
        "revision_id": session.revision_id,
        "status": session.status,
        "package_id": str(session.package_id),
        "package_title": package_title,
        "referral_tier": package.referral_tier if package else None,
        "can_repeat": can_repeat,
        "ranking_available": bool(session.status == "finished" and not session.is_preview and meta
                                  and package and package.is_active and package.is_published),
        "total_score": getattr(session, 'total_score', 0) or 0,
        "score_twk": getattr(session, 'score_twk', 0) or 0,
        "score_tiu": getattr(session, 'score_tiu', 0) or 0,
        "score_tkp": getattr(session, 'score_tkp', 0) or 0,
        "is_passed": session.is_passed
    }

@router.get("/session/{session_id}/review", response_model=ReviewSessionResponse)
async def get_exam_review(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_async_session),
    current_user: AuthPrincipal = Depends(get_exam_user)
):
    # 1. Fetch session with package and answers
    result = await db.execute(
        select(ExamSession)
        .options(
            selectinload(ExamSession.package),
            selectinload(ExamSession.answers)
        )
        .where(
            ExamSession.id == session_id,
            ExamSession.user_id == current_user.id
        )
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(status_code=404, detail="Sesi ujian tidak ditemukan")
    
    if session.status != "finished":
        raise HTTPException(
            status_code=403, 
            detail="Pembahasan hanya tersedia setelah ujian selesai"
        )

    if session.revision_id:
        revision = await db.get(PackageRevision, session.revision_id)
        rows = (await db.scalars(select(ExamResponse).where(ExamResponse.session_id == session.id))).all()
        answers = {str(r.question_id): r.option_id for r in rows}
        return {"session_id": session.id, "revision_id": session.revision_id, "package_title": revision.payload["title"],
                "total_score": session.total_score, "score_twk": session.score_twk,
                "score_tiu": session.score_tiu, "score_tkp": session.score_tkp,
                "questions": [{**q, "selected_option_id": answers.get(q["id"])}
                              for q in revision.payload["questions"]]}
    # 2. Fetch all questions for this package with their options
    q_result = await db.execute(
        select(Question)
        .options(selectinload(Question.options))
        .where(Question.package_id == session.package_id)
        .order_by(Question.number)
    )
    questions = q_result.scalars().all()

    # 3. Create a map of question_id -> selected_option_id
    user_answers = {str(a.question_id): a.option_id for a in session.answers}

    review_questions = []
    for q in questions:
        selected_option_id = user_answers.get(str(q.id))
        
        review_questions.append(ReviewQuestionResponse(
            id=q.id,
            content=q.content,
            image_url=q.image_url,
            discussion=q.discussion,
            segment=q.segment,
            sub_category=q.sub_category,
            number=q.number,
            options=q.options,
            selected_option_id=selected_option_id
        ))

    return ReviewSessionResponse(
        session_id=session.id,
        package_title=session.package.title,
        total_score=session.total_score,
        score_twk=session.score_twk,
        score_tiu=session.score_tiu,
        score_tkp=session.score_tkp,
        questions=review_questions
    )

@router.get("/leaderboard/{package_id}")
async def get_leaderboard(package_id: uuid.UUID, limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_async_session), current_user: User = Depends(get_current_user)):
    from backend.services.rankings import ranking
    data = await ranking(db, package_id, current_user.id, limit=limit)
    return [{"name": row['name'], "score": row['score'], "score_twk": row['twk'],
             "score_tiu": row['tiu'], "score_tkp": row['tkp']} for row in data['rows']]

@router.get("/sessions/me/stats")
async def get_my_stats(
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user)
):
    # Aggregated stats for dashboard to avoid over-fetching
    query = select(
        func.count(ExamSession.id).label("total"),
        func.max(ExamSession.total_score).label("best_score"),
        func.count(case((ExamSession.is_passed.is_(True), 1))).label("passed")
    ).where(
        ExamSession.user_id == current_user.id,
        ExamSession.status == "finished",
        ExamSession.is_preview.is_(False)
    )
    
    result = await db.execute(query)
    stats = result.one()
    
    return {
        "total_sessions": stats.total or 0,
        "best_score": stats.best_score or 0,
        "total_passed": stats.passed or 0
    }

@router.get("/my-rank/{package_id}")
async def get_my_rank(package_id: uuid.UUID, current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)):
    from backend.services.rankings import ranking
    data = await ranking(db, package_id, current_user.id)
    mine = data['current_user'] or {}
    total = data['total_participants']
    return {"rank": mine.get('rank'), "score": mine.get('score', 0), "score_twk": mine.get('twk', 0),
        "score_tiu": mine.get('tiu', 0), "score_tkp": mine.get('tkp', 0), "total_participants": total,
        "percentile": round((total - mine['rank'] + 1) / total * 100, 1) if mine and total else 0}

@router.get("/sessions/me", response_model=List[ExamSessionListItem])
async def get_my_sessions(
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_current_user)
):
    # Compute first attempts across the owner's full history, before pagination.
    # Match the same-package definition in behavior_analytics, excluding previews.
    first_attempt = func.min(
        case((ExamSession.status == "finished", ExamSession.start_time))
    ).over(partition_by=ExamSession.package_id)
    result = await db.execute(
        select(ExamSession, Package.title.label("package_title"), first_attempt)
        .join(Package, ExamSession.package_id == Package.id)
        .where(ExamSession.user_id == current_user.id, ExamSession.is_preview.is_(False))
        .order_by(ExamSession.start_time.desc(), ExamSession.id.desc())
        .offset(offset)
        .limit(limit)
    )
    rows = result.all()
    # Only project the immutable metadata for distinct revisions on this page.
    # Older attempts without a snapshot have no verifiable historical thresholds.
    revision_ids = {s.revision_id for s, _, _ in rows if s.revision_id}
    metadata = {}
    if revision_ids:
        revisions = await db.execute(
            select(
                PackageRevision.id,
                PackageRevision.payload["title"].as_string(),
                PackageRevision.payload["passing_grades"],
            ).where(PackageRevision.id.in_(revision_ids))
        )
        metadata = {key: (title, grades) for key, title, grades in revisions}

    sessions = []
    for session, package_title, first_start in rows:
        title, grades = metadata.get(session.revision_id, (None, None))
        sessions.append(ExamSessionListItem(
            id=session.id,
            package_id=session.package_id,
            package_title=title or package_title,
            passing_grades=grades,
            repeat=bool(first_start and session.start_time > first_start),
            start_time=session.start_time,
            end_time=session.end_time,
            total_score=session.total_score,
            score_twk=session.score_twk,
            score_tiu=session.score_tiu,
            score_tkp=session.score_tkp,
            status=session.status,
            is_passed=session.is_passed
        ))
    
    return sessions


@router.get("/session/{session_id}/state", response_model=StartExamResponse)
@limiter.limit("120/minute", key_func=authenticated_limit_key)
async def get_session_state(request: Request, response: Response, session_id: uuid.UUID, db: AsyncSession = Depends(get_async_session),
                            current_user: AuthPrincipal = Depends(get_exam_user)):
    attempt = await durable.owned_session(db, session_id, current_user.id)
    return await durable.session_payload(db, attempt)


@router.post("/session/{session_id}/claim", response_model=StartExamResponse)
async def claim_session(session_id: uuid.UUID, writer_id: str = Body(..., embed=True, min_length=1, max_length=100),
                        db: AsyncSession = Depends(get_async_session), current_user: AuthPrincipal = Depends(get_exam_user)):
    attempt = await durable.owned_session(db, session_id, current_user.id, lock=True)
    if not attempt.revision_id or attempt.status != "ongoing" or durable.utc(attempt.end_time) <= datetime.now(timezone.utc):
        raise HTTPException(409, "Sesi tidak dapat dilanjutkan.")
    attempt.writer_epoch += 1
    attempt.writer_id = writer_id
    response = await durable.session_payload(db, attempt)
    await db.commit()
    return response


@router.get("/ranking/{package_id}")
async def revision_ranking(package_id: uuid.UUID, revision_id: Optional[uuid.UUID] = None,
                           limit: int = Query(50, ge=1, le=50),
                           db: AsyncSession = Depends(get_async_session),
                           user: AuthPrincipal = Depends(get_exam_user)):
    from backend.services.rankings import ranking
    return await ranking(db, package_id, user.id, revision_id, limit=limit)
