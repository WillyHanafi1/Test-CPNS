"""Small, owner-only study snapshots. Never called during scoring or polling."""

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.models.models import Answer, ExamResponse, PackageRevision, Question
from backend.services.exams import owned_session


async def finished_attempt(db, session_id, user_id, *, lock=False):
    attempt = await owned_session(db, session_id, user_id, lock=lock)
    if attempt.status != "finished":
        raise HTTPException(403, "Evaluasi tersedia setelah penilaian selesai.")
    return attempt


async def question_outcomes(db, attempt):
    """Read scored outcomes even when a session has no timing data."""
    if not attempt.revision_id:
        return await _legacy_outcomes(db, attempt)
    revision = await db.get(PackageRevision, attempt.revision_id)
    if not revision:
        raise HTTPException(404, "Versi soal tidak ditemukan.")
    selected = {
        str(q): str(o)
        for q, o in await db.execute(
            select(ExamResponse.question_id, ExamResponse.option_id).where(
                ExamResponse.session_id == attempt.id
            )
        )
        if o is not None
    }
    return summarize(revision.payload["questions"], selected)


async def _legacy_outcomes(db, attempt):
    # Option IDs may be gone and their scores may have changed since grading.
    # An Answer worth zero still represents an answered question.
    earned = dict(
        (
            await db.execute(
                select(Answer.question_id, Answer.points_earned).where(
                    Answer.session_id == attempt.id
                )
            )
        ).all()
    )
    rows = await db.scalars(
        select(Question)
        .options(selectinload(Question.options))
        .where(Question.package_id == attempt.package_id)
        .order_by(Question.number)
    )
    return [
        dict(
            id=str(q.id),
            number=q.number,
            segment=q.segment,
            topic=(q.sub_category or "").strip() or None,
            points=earned.get(q.id),
            max_points=max((o.score for o in q.options), default=5),
        )
        for q in rows
    ]


def summarize(questions, selected):
    outcomes = []
    for q in questions:
        key = q["id"]
        scores = {o["id"]: o["score"] for o in q["options"]}
        if key in selected and selected[key] not in scores:
            raise HTTPException(409, "Pilihan lama tidak lagi tersedia pada paket ini.")
        outcomes.append(
            dict(
                id=key,
                number=q["number"],
                segment=q["segment"],
                topic=(q.get("sub_category") or "").strip() or None,
                points=scores.get(selected.get(key)),
                max_points=max(scores.values(), default=5),
            )
        )
    return outcomes
