"""One private, package-level leaderboard shared by current and legacy routes.

Ranking policy (CAT BKN best practice):
- Uses each participant's FIRST finished non-preview attempt per package across
  editorial revisions (or per specific revision when revision_id is explicitly
  requested) so editorial fixes never wipe out real participant rankings and
  repeat practice after reading discussions cannot inflate the leaderboard.
- Prioritizes participants who passed Passing Grade (is_passed=True) ahead of
  those who have not passed, then orders by total_score, TKP, TIU, and TWK.
- Caches the shared Top-50 snapshot in Redis with a short TTL and invalidates
  immediately whenever a new session finishes scoring.
"""
import hashlib
import logging
import re
import time
import redis.asyncio as aioredis
from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from backend.config import settings
from backend.core.redis_service import redis_service
from backend.models.models import ExamSession, Package, PackageRevision, UserProfile

logger = logging.getLogger(__name__)

RANKING_CACHE_PREFIX = "ranking:v3"
RANKING_CACHE_TTL = 45
MAX_RANKING_LIMIT = 50
RANKING_INVALIDATE_DEBOUNCE_SECONDS = 3.0
_last_ranking_invalidation: dict[tuple[str, str], float] = {}
RANKING_NOTICE = (
    "Peringkat dihitung dari percobaan pertama setiap peserta pada paket ini. "
    "Peserta yang lulus Passing Grade diurutkan lebih dahulu. Bukan peringkat seleksi resmi."
)

_FALLBACK_NAMES = (
    "Ilham P.", "Raka S.", "Nadia K.", "Dimas R.", "Aulia N.", "Bagus W.",
    "Citra M.", "Fajar H.", "Gita A.", "Hendra D.", "Intan L.", "Joko T.",
    "Kartika P.", "Lukman F.", "Mega S.", "Nanda B.", "Putri R.", "Rizky A.",
    "Siti N.", "Taufik H.", "Vina K.", "Wahyu P.", "Yuni S.", "Arif M.",
    "Bella O.", "Dwi C.", "Eka W.", "Farhan G.", "Hana Z.", "Irfan Y.",
    "Lestari D.", "Maulana R.", "Nisa F.", "Oktavia P.", "Pandu K.", "Qori A.",
    "Reza M.", "Salsa B.", "Tegar N.", "Utami W.", "Yoga S.", "Zahra L.",
)
_GENERIC_NAMES = frozenset({"kamu", "google user", "peserta", "user", "admin", "test", "testing"})
_WORD_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]+")


def ranking_cache_key(package_id, revision_id=None) -> str:
    scope = str(revision_id) if revision_id else "all"
    return f"{RANKING_CACHE_PREFIX}:{package_id}:{scope}"


async def invalidate_ranking_cache(package_id, revision_id=None) -> None:
    """Best-effort invalidation when a participant finishes an attempt.

    Invalidates both the package-wide leaderboard cache and (if provided) the
    revision-specific cache. Falls back to a loop-local Redis client if the
    shared singleton was bound to a previously closed Celery task event loop.
    """
    if not package_id:
        return
    keys = [ranking_cache_key(package_id, None)]
    if revision_id:
        keys.insert(0, ranking_cache_key(package_id, revision_id))
    if settings.ENV == "production":
        debounce_key = (str(package_id), str(revision_id or "all"))
        now = time.monotonic()
        last = _last_ranking_invalidation.get(debounce_key)
        if last is not None and (now - last) < RANKING_INVALIDATE_DEBOUNCE_SECONDS:
            return
        if len(_last_ranking_invalidation) >= 256:
            _last_ranking_invalidation.clear()
        _last_ranking_invalidation[debounce_key] = now
    try:
        for key in keys:
            await redis_service.delete_cache(key)
    except RuntimeError:
        client = None
        try:
            client = aioredis.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                socket_timeout=3,
                socket_connect_timeout=3,
            )
            for key in keys:
                await client.delete(key)
        except Exception as exc:
            logger.warning("Ranking cache fallback invalidation failed: %s", type(exc).__name__)
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass
    except Exception as exc:
        logger.warning("Ranking cache invalidation failed: %s", type(exc).__name__)


def public_display_name(full_name: str | None, package_id, participant_id) -> str:
    """Format a participant's public leaderboard name without exposing emails or IDs."""
    raw = (full_name or "").strip()
    if raw and "@" not in raw and raw.lower() not in _GENERIC_NAMES:
        words = _WORD_RE.findall(raw)
        # Skip single-letter initials at the start (e.g. "M. Rizky Pratama" -> "Rizky P.")
        if len(words) >= 2 and len(words[0]) == 1:
            words = words[1:]
        if words:
            first = words[0]
            if first.islower() or first.isupper():
                first = first.capitalize()
            if first.lower() not in _GENERIC_NAMES:
                if len(words) >= 2:
                    return f"{first[:18]} {words[-1][0].upper()}."
                return first[:22]
    digest = int(hashlib.sha256(f"{package_id}:{participant_id}".encode()).hexdigest()[:8], 16)
    return _FALLBACK_NAMES[digest % len(_FALLBACK_NAMES)]


def _present_entry(entry: dict, viewer_id_str: str) -> dict:
    return {
        "rank": entry["rank"],
        "name": "Kamu" if entry["user_id"] == viewer_id_str else entry["display_name"],
        "score": entry["score"],
        "twk": entry["twk"],
        "tiu": entry["tiu"],
        "tkp": entry["tkp"],
        "is_passed": bool(entry["is_passed"]),
    }


async def ranking(db, package_id, user_id, revision_id=None, limit=50):
    package = await db.scalar(select(Package).where(Package.id == package_id,
        Package.is_published.is_(True), Package.is_active.is_(True)))
    if not package:
        raise HTTPException(404, "Paket tidak ditemukan.")
    target = revision_id or package.published_revision_id
    empty = {'rows': [], 'current_user': None, 'total_participants': 0, 'revision_id': target,
             'notice': 'Peringkat tersedia setelah ada peserta yang menyelesaikan paket ini.'}
    if revision_id is not None:
        revision = await db.scalar(select(PackageRevision.id).where(
            PackageRevision.id == revision_id, PackageRevision.package_id == package.id))
        if not revision:
            raise HTTPException(404, "Versi latihan tidak ditemukan.")
    elif not target:
        return empty

    limit = max(1, min(limit, MAX_RANKING_LIMIT))
    viewer_id_str = str(user_id)
    cache_key = ranking_cache_key(package.id, revision_id)

    session_filters = [
        ExamSession.package_id == package.id,
        ExamSession.status == "finished",
        ExamSession.is_preview.is_(False),
    ]
    if revision_id is not None:
        session_filters.append(ExamSession.revision_id == revision_id)

    cached = await redis_service.get_cache(cache_key)
    if isinstance(cached, dict) and isinstance(cached.get("top"), list) and cached.get("total_participants", 0) > 0:
        top_entries = cached["top"]
        mine_entry = next((e for e in top_entries if e["user_id"] == viewer_id_str), None)
        if mine_entry is not None:
            return {
                "rows": [_present_entry(e, viewer_id_str) for e in top_entries[:limit]],
                "current_user": _present_entry(mine_entry, viewer_id_str),
                "total_participants": cached.get("total_participants", 0),
                "revision_id": target,
                "notice": RANKING_NOTICE,
            }
        # Viewer is not in Top 50: check quickly if they have any finished attempt at all.
        has_finished = await db.scalar(
            select(ExamSession.id)
            .where(*session_filters, ExamSession.user_id == user_id)
            .limit(1)
        )
        if not has_finished:
            return {
                "rows": [_present_entry(e, viewer_id_str) for e in top_entries[:limit]],
                "current_user": None,
                "total_participants": cached.get("total_participants", 0),
                "revision_id": target,
                "notice": RANKING_NOTICE,
            }

    # First finished attempt per participant for this package (or requested revision).
    # COALESCE prevents NULL scores from sorting ahead of real scores in PostgreSQL DESC order.
    first_attempt_order = [ExamSession.start_time.asc(), ExamSession.id.asc()]
    passed_rank = case((ExamSession.is_passed.is_(True), 1), else_=0)
    first = select(
        ExamSession.user_id,
        func.coalesce(ExamSession.total_score, 0).label("score"),
        func.coalesce(ExamSession.score_twk, 0).label("twk"),
        func.coalesce(ExamSession.score_tiu, 0).label("tiu"),
        func.coalesce(ExamSession.score_tkp, 0).label("tkp"),
        passed_rank.label("passed_rank"),
        func.row_number()
        .over(partition_by=ExamSession.user_id, order_by=first_attempt_order)
        .label("attempt_rank"),
    ).where(*session_filters).subquery()

    # Passing Grade priority, then total score -> TKP -> TIU -> TWK.
    scores = [
        first.c.passed_rank.desc(),
        first.c.score.desc(),
        first.c.tkp.desc(),
        first.c.tiu.desc(),
        first.c.twk.desc(),
    ]
    ranked = select(
        first.c.user_id,
        first.c.score,
        first.c.twk,
        first.c.tiu,
        first.c.tkp,
        first.c.passed_rank,
        func.rank().over(order_by=scores).label("rank"),
        func.row_number().over(order_by=[*scores, first.c.user_id]).label("position"),
        func.count().over().label("total"),
    ).where(first.c.attempt_rank == 1).subquery()

    rows = (await db.execute(
        select(ranked, UserProfile.full_name.label("full_name"))
        .outerjoin(UserProfile, UserProfile.user_id == ranked.c.user_id)
        .where(or_(ranked.c.position <= MAX_RANKING_LIMIT, ranked.c.user_id == user_id))
        .order_by(ranked.c.position)
    )).mappings().all()

    total_participants = int(rows[0]["total"]) if rows else 0
    top_entries = []
    mine_entry = None
    for row in rows:
        entry = {
            "user_id": str(row["user_id"]),
            "rank": int(row["rank"]),
            "display_name": public_display_name(row["full_name"], package_id, row["user_id"]),
            "score": int(row["score"] or 0),
            "twk": int(row["twk"] or 0),
            "tiu": int(row["tiu"] or 0),
            "tkp": int(row["tkp"] or 0),
            "is_passed": bool(row["passed_rank"]),
        }
        if row["position"] <= MAX_RANKING_LIMIT:
            top_entries.append(entry)
        if row["user_id"] == user_id:
            mine_entry = entry

    if total_participants > 0:
        await redis_service.set_cache(
            cache_key,
            {"total_participants": total_participants, "top": top_entries},
            expire=RANKING_CACHE_TTL,
        )

    return {
        "rows": [_present_entry(e, viewer_id_str) for e in top_entries[:limit]],
        "current_user": _present_entry(mine_entry, viewer_id_str) if mine_entry else None,
        "total_participants": total_participants,
        "revision_id": target,
        "notice": RANKING_NOTICE,
    }
