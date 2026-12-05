"""One private, version-aware leaderboard shared by current and legacy routes."""
import hashlib
import re
from fastapi import HTTPException
from sqlalchemy import func, or_, select
from backend.models.models import ExamSession, Package, PackageRevision, UserProfile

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


async def ranking(db, package_id, user_id, revision_id=None, limit=50):
    package = await db.scalar(select(Package).where(Package.id == package_id,
        Package.is_published.is_(True), Package.is_active.is_(True)))
    if not package:
        raise HTTPException(404, "Paket tidak ditemukan.")
    target = revision_id or package.published_revision_id
    empty = {'rows': [], 'current_user': None, 'total_participants': 0, 'revision_id': target,
             'notice': 'Peringkat tersedia setelah ada hasil pada versi latihan ini.'}
    if not target:
        return empty
    revision = await db.scalar(select(PackageRevision.id).where(
        PackageRevision.id == target, PackageRevision.package_id == package.id))
    if not revision:
        raise HTTPException(404, "Versi latihan tidak ditemukan.")
    order = [ExamSession.total_score.desc(), ExamSession.score_tkp.desc(),
        ExamSession.score_tiu.desc(), ExamSession.score_twk.desc(), ExamSession.start_time.asc(), ExamSession.id]
    best = select(ExamSession.user_id, ExamSession.total_score.label('score'),
        ExamSession.score_twk.label('twk'), ExamSession.score_tiu.label('tiu'), ExamSession.score_tkp.label('tkp'),
        func.row_number().over(partition_by=ExamSession.user_id, order_by=order).label('attempt_rank')).where(
            ExamSession.package_id == package.id, ExamSession.revision_id == target,
            ExamSession.status == 'finished', ExamSession.is_preview.is_(False)).subquery()
    scores = [best.c.score.desc(), best.c.tkp.desc(), best.c.tiu.desc(), best.c.twk.desc()]
    ranked = select(best.c.user_id, best.c.score, best.c.twk, best.c.tiu, best.c.tkp,
        func.rank().over(order_by=scores).label('rank'),
        func.row_number().over(order_by=[*scores, best.c.user_id]).label('position'),
        func.count().over().label('total')).where(best.c.attempt_rank == 1).subquery()
    limit = min(limit, 50)
    rows = (await db.execute(
        select(ranked, UserProfile.full_name.label('full_name'))
        .outerjoin(UserProfile, UserProfile.user_id == ranked.c.user_id)
        .where(or_(ranked.c.position <= limit, ranked.c.user_id == user_id))
        .order_by(ranked.c.position)
    )).mappings().all()
    mine = next((row for row in rows if row['user_id'] == user_id), None)
    def public(row):
        return {'rank': row['rank'], 'name': 'Kamu' if row['user_id'] == user_id else
            public_display_name(row['full_name'], package_id, row['user_id']),
            **{key: row[key] for key in ('score', 'twk', 'tiu', 'tkp')}}
    return {'rows': [public(row) for row in rows if row['position'] <= limit], 'current_user': public(mine) if mine else None,
        'total_participants': rows[0]['total'] if rows else 0, 'revision_id': target,
        'notice': 'Satu hasil terbaik per peserta pada versi yang sama. Bukan peringkat seleksi resmi.'}
