import uuid
import asyncio
import logging
import traceback
from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.exc import OperationalError
from celery.signals import worker_process_shutdown
import redis.asyncio as aioredis


from backend.core.celery_app import celery_app
from backend.models.models import ExamSession, Question, Answer, Package, User, ExamJob
from backend.services import exams as durable
from backend.core.constants import PASSING_GRADE
from backend.config import settings


# ====================================================================
# Helper: Persistent worker loop, pooled DB engine, & Redis client
# ====================================================================

_worker_loop: asyncio.AbstractEventLoop | None = None
_worker_engine = None
_worker_engine_key = None
_worker_session_factory = None
_worker_redis = None
_worker_redis_key = None


def _get_worker_loop() -> asyncio.AbstractEventLoop:
    global _worker_loop
    if _worker_loop is None or _worker_loop.is_closed():
        _worker_loop = asyncio.new_event_loop()
        asyncio.set_event_loop(_worker_loop)
    return _worker_loop


def _get_worker_engine():
    global _worker_engine, _worker_engine_key, _worker_session_factory
    loop = asyncio.get_running_loop()
    url = settings.DATABASE_URL
    key = (url, id(loop))
    if _worker_engine is not None and _worker_engine_key == key:
        return _worker_engine
    if url.startswith("postgresql"):
        engine = create_async_engine(
            url,
            echo=False,
            pool_size=2,
            max_overflow=2,
            pool_pre_ping=True,
            pool_recycle=1800,
            connect_args={"statement_cache_size": 0},  # Required: Supabase PgBouncer doesn't support prepared statements
        )
    else:
        engine = create_async_engine(url, echo=False)
    _worker_engine = engine
    _worker_engine_key = key
    _worker_session_factory = async_sessionmaker(engine, expire_on_commit=False)
    return engine


def _get_worker_session_factory():
    _get_worker_engine()
    return _worker_session_factory


def _get_worker_redis():
    global _worker_redis, _worker_redis_key
    loop = asyncio.get_running_loop()
    url = settings.REDIS_URL
    key = (url, id(loop))
    if _worker_redis is not None and _worker_redis_key == key:
        return _worker_redis
    _worker_redis = aioredis.from_url(
        url,
        decode_responses=True,
        socket_connect_timeout=3,
        socket_timeout=3,
    )
    _worker_redis_key = key
    return _worker_redis


@worker_process_shutdown.connect
def _shutdown_worker_resources(**_kwargs):
    global _worker_loop, _worker_engine, _worker_engine_key, _worker_session_factory, _worker_redis, _worker_redis_key
    loop = _worker_loop
    engine = _worker_engine
    redis_client = _worker_redis
    _worker_engine = None
    _worker_engine_key = None
    _worker_session_factory = None
    _worker_redis = None
    _worker_redis_key = None
    if loop is not None and not loop.is_closed():
        async def _close():
            if redis_client is not None:
                try:
                    await redis_client.aclose()
                except Exception:
                    pass
            try:
                from backend.core.redis_service import redis_service
                if getattr(redis_service, "_redis", None) is not None:
                    await redis_service._redis.aclose()
                    redis_service._redis = None
            except Exception:
                pass
            if engine is not None:
                try:
                    await engine.dispose()
                except Exception:
                    pass

        try:
            loop.run_until_complete(_close())
        except Exception:
            pass
        finally:
            try:
                loop.close()
            except Exception:
                pass
    _worker_loop = None


def run_async_task(coro_func):
    """Wrapper to run async function on the persistent worker event loop for Celery."""
    def wrapper(*args, **kwargs):
        loop = _get_worker_loop()
        asyncio.set_event_loop(loop)
        return loop.run_until_complete(coro_func(*args, **kwargs))
    return wrapper

# ====================================================================
# Loggers
# ====================================================================

logger_scoring = logging.getLogger("celery.tasks.scoring")
logger_beat = logging.getLogger("celery.beat.auto_finish")


# ====================================================================
# Scoring Task
# ====================================================================

async def async_run_scoring(session_id_str: str, user_id_str: str, user_email: str):
    logger_scoring.info(f"Starting scoring for session {session_id_str}")
    session_factory = _get_worker_session_factory()

    try:
        session_id = uuid.UUID(session_id_str)
        user_id = uuid.UUID(user_id_str)

        async with session_factory() as db:
            logger_scoring.info(f"Fetching session {session_id_str} from DB")
            result = await db.execute(
                select(ExamSession)
                .where(ExamSession.id == session_id, ExamSession.user_id == user_id).with_for_update()
            )
            session = result.scalar_one_or_none()
            if not session:
                logger_scoring.warning(f"Session {session_id_str} not found — aborting")
                return {"status": "error", "message": "session not found"}
            if session.status == "finished":
                logger_scoring.info(f"Session {session_id_str} already finished — skipping")
                return {"status": "skipped", "reason": "already finished"}

            if session.revision_id:
                await durable.score(db, session)
                return {"status": "success", "total_score": session.total_score}

            cache_key = f"exam_answers:{user_id_str}:{session_id_str}"
            redis_client = _get_worker_redis()

            # [DEFENSIVE] Initialize score vars before try block so no code path
            # can reference them uninitialized if the try block fails early
            score_twk = score_tiu = score_tkp = total_score = 0
            db_answers = []

            redis_answers = await redis_client.hgetall(cache_key)
            logger_scoring.info(f"Found {len(redis_answers)} answers in Redis for session {session_id_str}")

            result = await db.execute(
                select(Question)
                .options(selectinload(Question.options))
                .where(Question.package_id == session.package_id)
            )
            questions = result.scalars().all()
            logger_scoring.info(f"Found {len(questions)} questions for package {session.package_id}")

            for q in questions:
                q_id_str = str(q.id)
                selected_option_id_str = redis_answers.get(q_id_str)
                if not selected_option_id_str:
                    continue
                try:
                    selected_option_id = uuid.UUID(selected_option_id_str)
                except ValueError:
                    logger_scoring.warning(f"Invalid UUID in Redis for question {q_id_str}: {selected_option_id_str}")
                    continue

                selected_option = next(
                    (opt for opt in q.options if opt.id == selected_option_id), None
                )
                if not selected_option:
                    continue

                points = selected_option.score
                if q.segment == "TWK":
                    score_twk += points
                elif q.segment == "TIU":
                    score_tiu += points
                elif q.segment == "TKP":
                    score_tkp += points

                db_answers.append(Answer(
                    id=uuid.uuid4(),
                    session_id=session_id,
                    question_id=q.id,
                    option_id=selected_option.id,
                    selected_option=selected_option.label,
                    points_earned=points
                ))

            total_score = score_twk + score_tiu + score_tkp

            # Passing grade logic per BKN standard (thresholds defined in constants.py)
            is_passed = (
                score_twk >= PASSING_GRADE["TWK"] and
                score_tiu >= PASSING_GRADE["TIU"] and
                score_tkp >= PASSING_GRADE["TKP"]
            )

            session.score_twk = score_twk
            session.score_tiu = score_tiu
            session.score_tkp = score_tkp
            session.total_score = total_score
            session.is_passed = is_passed
            session.status = "finished"

            db.add_all(db_answers)
            logger_scoring.info(f"Committing {len(db_answers)} answers for session {session_id_str}")
            await db.commit()

            # Update leaderboard only for active weekly tryouts
            result_package = await db.execute(select(Package).where(Package.id == session.package_id))
            package_obj = result_package.scalar_one_or_none()

            if package_obj and not session.is_preview:
                # Composite tie-breaker: total → TKP → TIU → TWK
                # SAFETY NOTE: Redis ZSet scores are IEEE 754 doubles (53-bit mantissa).
                # Max safe integer is 2^53 ≈ 9,007,199,254,740,992.
                # With CPNS max total_score ~500, packed max ≈ 500_999_999_999 which is safe.
                # If scoring changes to allow total > 9,007,199, this packing WILL LOSE PRECISION.
                tie_breaker_score = (
                    (total_score * 1_000_000_000) +
                    (score_tkp  *     1_000_000) +
                    (score_tiu  *         1_000) +
                    score_twk
                )

                if package_obj.is_weekly:
                    now_utc = datetime.now(timezone.utc)
                    if package_obj.end_at and now_utc > package_obj.end_at:
                        logger_scoring.info(f"Tryout {session.package_id} expired at {package_obj.end_at} — skipping leaderboard update")
                    else:
                        lb_key = f"leaderboard:weekly:{session.package_id}"
                        await redis_client.zadd(lb_key, {user_email: tie_breaker_score}, gt=True)
                        logger_scoring.info(f"Leaderboard updated for user {user_email} on package {session.package_id}")
                else:
                    # Practice Package Leaderboard
                    lb_key = f"leaderboard:practice:{session.package_id}"
                    # Hanya update jika skor baru LEBIH TINGGI dari skor lama (gt=True)
                    await redis_client.zadd(lb_key, {user_email: tie_breaker_score}, gt=True)
                    # Set rolling expiry (30 hari) agar data lama terhapus otomatis jika tidak ada aktivitas
                    await redis_client.expire(lb_key, 30 * 24 * 3600)
                    logger_scoring.info(f"Practice Leaderboard updated for user {user_email} on package {session.package_id}")

            await redis_client.delete(cache_key)
            logger_scoring.info(f"Redis cache cleared for session {session_id_str}")

        logger_scoring.info(f"Scoring completed — session={session_id_str} total={total_score}")
        return {
            "session_id": session_id_str,
            "total_score": total_score,
            "score_twk": score_twk,
            "score_tiu": score_tiu,
            "score_tkp": score_tkp,
            "status": "success"
        }

    except (OperationalError, OSError):
        # Explicitly raise for Celery autoretry_for
        raise

    except Exception as e:
        logger_scoring.error(
            f"Scoring failed for session {session_id_str}: {e}\n{traceback.format_exc()}"
        )
        return {"status": "error", "message": str(e)}


@celery_app.task(
    name="backend.core.tasks.calculate_exam_score",
    autoretry_for=(OperationalError, OSError),
    max_retries=3,
    default_retry_delay=10,
)
def calculate_exam_score(session_id: str, user_id: str, user_email: str):
    return run_async_task(async_run_scoring)(session_id, user_id, user_email)


# ====================================================================
# Celery Beat Task: Auto-Finish Expired Exam Sessions
# ====================================================================

async def async_auto_finish_expired():
    session_factory = _get_worker_session_factory()

    grace_period = timedelta(minutes=5)
    cutoff_time = datetime.now(timezone.utc) - grace_period
    finished_count = 0
    error_count = 0

    try:
        async with session_factory() as db:
            result = await db.execute(
                select(ExamSession)
                .where(
                    ExamSession.status.in_(["ongoing", "processing"]),
                    ExamSession.revision_id.is_(None),
                    ExamSession.end_time.is_not(None),
                    ExamSession.end_time < cutoff_time
                )
            )
            expired_sessions = result.scalars().all()

            if not expired_sessions:
                logger_beat.info("Auto-finish: no expired sessions found")
                return {"status": "ok", "message": "No expired sessions found"}

            logger_beat.info(f"Auto-finish: found {len(expired_sessions)} expired session(s)")

            user_ids = list({s.user_id for s in expired_sessions})
            user_result = await db.execute(select(User).where(User.id.in_(user_ids)))
            users_map = {u.id: u.email for u in user_result.scalars().all()}

        for session in expired_sessions:
            user_email = users_map.get(session.user_id, "unknown@user.com")
            try:
                scoring_result = await async_run_scoring(
                    str(session.id), str(session.user_id), user_email
                )
                if scoring_result.get("status") in ("success", "skipped"):
                    finished_count += 1
                else:
                    await _mark_session_expired(session_factory, session.id)
                    error_count += 1
            except Exception as e:
                await _mark_session_expired(session_factory, session.id)
                error_count += 1
                logger_beat.error(f"Exception auto-finishing session {session.id}: {e}")

        logger_beat.info(
            f"Auto-finish complete — finished={finished_count} errors={error_count} total={len(expired_sessions)}"
        )
        return {
            "status": "ok",
            "finished": finished_count,
            "errors": error_count,
            "total_found": len(expired_sessions),
        }

    except (OperationalError, OSError):
        # Explicitly raise for Celery autoretry_for
        raise

    except Exception as e:
        logger_beat.error(f"Auto-finish task failed: {traceback.format_exc()}")
        return {"status": "error", "message": str(e)}


async def _mark_session_expired(session_factory, session_id: uuid.UUID):
    async with session_factory() as db:
        result = await db.execute(select(ExamSession).where(ExamSession.id == session_id))
        session = result.scalar_one_or_none()
        if session and session.status in ("ongoing", "processing"):
            session.status = "processing"
            await db.commit()
            logger_beat.warning(f"Session {session_id} marked as expired (fallback)")


@celery_app.task(
    name="backend.core.tasks.auto_finish_expired_sessions",
    autoretry_for=(OperationalError, OSError),
    max_retries=3,
    default_retry_delay=60,
)
def auto_finish_expired_sessions():
    return run_async_task(async_auto_finish_expired)()


async def async_reconcile_jobs():
    factory = _get_worker_session_factory()
    async with factory() as db:
        now = datetime.now(timezone.utc)
        expired = (await db.scalars(select(ExamSession).where(
            ExamSession.status.in_(("ongoing", "processing")), ExamSession.revision_id.is_not(None),
            ExamSession.end_time <= now,
            ~select(ExamJob.id).where(ExamJob.session_id == ExamSession.id).exists(),
        ).order_by(ExamSession.end_time).limit(50).with_for_update(skip_locked=True))).all()
        for attempt in expired:
            await durable.stage_submission(db, attempt, now)
        await db.commit()
        jobs = (await db.execute(select(ExamJob.session_id, ExamSession.user_id, User.email)
            .join(ExamSession, ExamSession.id == ExamJob.session_id)
            .join(User, User.id == ExamSession.user_id)
            .where(ExamJob.status == "pending",
                (ExamJob.next_attempt_at.is_(None)) | (ExamJob.next_attempt_at <= datetime.now(timezone.utc)))
            .order_by(ExamJob.created_at).limit(50))).all()
    for sid, uid, email in jobs:
        async with factory() as db:
            job = await db.scalar(select(ExamJob).where(ExamJob.session_id == sid).with_for_update())
            now = datetime.now(timezone.utc)
            if not job or job.status != 'pending' or (job.next_attempt_at and durable.utc(job.next_attempt_at) > now):
                continue
            job.attempts += 1
            job.next_attempt_at = now + timedelta(seconds=min(900, 10 * 2 ** min(job.attempts - 1, 7)))
            await db.commit()
        try:
            result = await async_run_scoring(str(sid), str(uid), email)
        except Exception as exc:
            result = {'status': 'error', 'code': type(exc).__name__}
        if result.get("status") in ("success", "skipped"):
            async with factory() as db:
                job = await db.scalar(select(ExamJob).where(ExamJob.session_id == sid))
                job.status = "completed"
                job.completed_at = datetime.now(timezone.utc)
                job.next_attempt_at, job.last_error = None, None
                await db.commit()
        else:
            async with factory() as db:
                job = await db.scalar(select(ExamJob).where(ExamJob.session_id == sid).with_for_update())
                if job and job.status != 'completed':
                    job.last_error = result.get('code', 'scoring_failed')[:100]
                    if job.attempts >= 8:
                        job.status = 'failed'
                    await db.commit()


@celery_app.task(name="backend.core.tasks.reconcile_exam_jobs")
def reconcile_exam_jobs():
    return run_async_task(async_reconcile_jobs)()


async def async_reconcile_payments():
    from backend.models.models import UserTransaction
    from backend.services.payments import reconcile_transaction
    from sqlalchemy import or_
    if not settings.doku_checkout_available:
        return
    factory = _get_worker_session_factory()
    async with factory() as db:
        now = datetime.now(timezone.utc)
        order_ids = (await db.scalars(select(UserTransaction.order_id).where(
            UserTransaction.payment_status == 'pending',
            UserTransaction.payment_environment == settings.DOKU_ENVIRONMENT,
            UserTransaction.payment_client_id == settings.DOKU_CLIENT_ID,
            UserTransaction.created_at < now - timedelta(seconds=90),
            or_(UserTransaction.payment_checked_at.is_(None),
                UserTransaction.payment_checked_at < now - timedelta(minutes=5)))
            .order_by(UserTransaction.payment_checked_at.asc().nullsfirst(), UserTransaction.created_at)
            .limit(25))).all()
        await db.commit()
        deadline = asyncio.get_running_loop().time() + 25
        for order_id in order_ids:
            if asyncio.get_running_loop().time() >= deadline:
                break  # Leave the rest pending for the next scheduled batch.
            await reconcile_transaction(db, order_id)


@celery_app.task(name="backend.core.tasks.reconcile_payments", soft_time_limit=45, time_limit=60)
def reconcile_payments():
    return run_async_task(async_reconcile_payments)()


@celery_app.task(name="backend.core.tasks.operational_heartbeat")
def operational_heartbeat():
    async def record():
        client = _get_worker_redis()
        await client.setex('ujian:worker_heartbeat', 180, datetime.now(timezone.utc).isoformat())
    return run_async_task(record)()


@celery_app.task(name="backend.core.tasks.payment_worker_heartbeat")
def payment_worker_heartbeat():
    async def record():
        client = _get_worker_redis()
        await client.setex('ujian:payment_worker_heartbeat', 180, datetime.now(timezone.utc).isoformat())
    return run_async_task(record)()


async def async_process_payment_events():
    from backend.models.models import PaymentEvent
    from backend.services.payments import process_payment_event
    factory = _get_worker_session_factory()
    async with factory() as db:
        ids = (await db.scalars(select(PaymentEvent.id).where(PaymentEvent.status == 'pending',
            (PaymentEvent.next_attempt_at.is_(None)) | (PaymentEvent.next_attempt_at <= datetime.now(timezone.utc)))
            .order_by(PaymentEvent.created_at).limit(25))).all()
        await db.commit()
        for event_id in ids:
            await process_payment_event(db, event_id)


@celery_app.task(name="backend.core.tasks.process_payment_events", soft_time_limit=30, time_limit=45)
def process_payment_events():
    return run_async_task(async_process_payment_events)()


async def async_materialize_exam_analytics():
    from backend.services.exam_activity import materialize_pending_analytics
    session_factory = _get_worker_session_factory()
    async with session_factory() as db:
        count = 0
        deadline = asyncio.get_running_loop().time() + 8
        for _ in range(4):
            has_pending_scoring = await db.scalar(
                select(ExamJob.id).where(ExamJob.status == "pending").limit(1)
            )
            if has_pending_scoring:
                break
            batch = await materialize_pending_analytics(db, limit=50)
            count += batch
            if batch < 50 or asyncio.get_running_loop().time() >= deadline:
                break
        if count:
            logger_beat.info(f"Materialized {count} pending exam analytics sessions")
        return {"materialized": count}


@celery_app.task(name="backend.core.tasks.materialize_exam_analytics", soft_time_limit=60, time_limit=90)
def materialize_exam_analytics():
    return run_async_task(async_materialize_exam_analytics)()
