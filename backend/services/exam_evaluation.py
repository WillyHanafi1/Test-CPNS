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
    """Use the same source as review, including sessions without timing data."""
    if attempt.revision_id:
        revision = await db.get(PackageRevision, attempt.revision_id)
        if not revision:
            raise HTTPException(404, "Versi soal tidak ditemukan.")
        questions = revision.payload["questions"]
        source = ExamResponse
    else:
        # Pre-revision exams have no immutable snapshot. Mirror legacy review.
        rows = await db.scalars(
            select(Question)
            .options(selectinload(Question.options))
            .where(Question.package_id == attempt.package_id)
            .order_by(Question.number)
        )
        questions = [
            dict(
                id=str(q.id),
                segment=q.segment,
                number=q.number,
                sub_category=q.sub_category,
                options=[dict(id=str(o.id), score=o.score) for o in q.options],
            )
            for q in rows
        ]
        source = Answer
    selected = {
        str(q): str(o)
        for q, o in await db.execute(
            select(source.question_id, source.option_id).where(
                source.session_id == attempt.id
            )
        )
        if o is not None
    }
    return summarize(questions, selected)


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
