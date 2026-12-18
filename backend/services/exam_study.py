"""Owner-scoped learning records. Kept out of the exam runner and scoring path."""

from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import func, select

from backend.models.models import (
    ExamResponse,
    ExamSession,
    ExamStudy,
    ExamSessionAnalytics,
    PackageRevision,
)
from backend.services.exam_evaluation import question_outcomes, summarize


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    note: str = Field(default="", max_length=1000)
    reason: (
        Literal["concept", "reading", "calculation", "rush", "doubt", "time", "guess"]
        | None
    ) = None
    saved: bool = False
    understood: bool = False
    reviewed: bool = False


class Goal(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    segment: Literal["TWK", "TIU", "TKP"]
    target: int = Field(ge=1, le=225)


class Change(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int = Field(ge=0, strict=True)
    question_id: UUID | None = None
    entry: Entry | None = None
    goal: Goal | None = None

    @model_validator(mode="after")
    def exactly_one_change(self):
        if self.model_fields_set not in (
            {"version", "goal"},
            {"version", "question_id", "entry"},
        ):
            raise ValueError("Pilih satu perubahan.")
        if "entry" in self.model_fields_set and self.question_id is None:
            raise ValueError("Soal diperlukan.")
        if self.entry and "\x00" in self.entry.note:
            raise ValueError("Catatan tidak valid.")
        return self


def as_dict(row):
    if not row:
        return dict(version=0, entries={}, goal=None)
    return dict(version=row.version, entries=row.entries, goal=row.goal)


async def save(db, attempt, change):
    # The caller locks only the already finished attempt, including on first write.
    row = await db.get(ExamStudy, attempt.id)
    if change.version != (row.version if row else 0):
        raise HTTPException(
            409, "Data belajar berubah di perangkat lain. Muat ulang sebelum menyimpan."
        )
    if row is None:
        row = ExamStudy(session_id=attempt.id, entries={}, version=0)
        db.add(row)
    if change.question_id:
        key = str(change.question_id)
        entries = row.entries.copy()
        removing = change.entry is None or change.entry == Entry()
        if removing and key in entries:
            # The owner can remove a note even if the legacy question is gone.
            del entries[key]
        else:
            questions = await question_outcomes(db, attempt)
            question = next((q for q in questions if q["id"] == key), None)
            if not question:
                raise HTTPException(404, "Soal tidak termasuk sesi ini.")
            if not removing:
                if change.entry.reason and question["points"] == question["max_points"]:
                    raise HTTPException(422, "Poin soal sudah maksimal.")
                entries[key] = change.entry.model_dump()
        row.entries = entries
    elif change.goal:
        questions = await question_outcomes(db, attempt)
        maximum = sum(
            q["max_points"] for q in questions if q["segment"] == change.goal.segment
        )
        if change.goal.target > maximum:
            raise HTTPException(422, "Target melebihi poin maksimal segmen.")
        row.goal = change.goal.model_dump()
    else:
        row.goal = None
    row.version += 1
    result = as_dict(row)
    await db.commit()
    return result


async def previous_attempts(db, attempt):
    # Load history on demand, without exposing any prior private note text.
    when = func.coalesce(ExamSession.submitted_at, ExamSession.start_time)
    history = (
        await db.execute(
            select(ExamSession, ExamStudy, ExamSessionAnalytics.summary)
            .outerjoin(ExamStudy, ExamStudy.session_id == ExamSession.id)
            .outerjoin(
                ExamSessionAnalytics, ExamSessionAnalytics.session_id == ExamSession.id
            )
            .where(
                ExamSession.user_id == attempt.user_id,
                ExamSession.status == "finished",
                ExamSession.is_preview.is_(False),
                ExamSession.id != attempt.id,
                when < (attempt.submitted_at or attempt.start_time),
            )
            .order_by(when.desc(), ExamSession.id.desc())
            .limit(5)
        )
    ).all()
    # One fetch per resource regardless of how many previous sessions share a package.
    modern = [session for session, _, _ in history if session.revision_id]
    revisions = {}
    selected = {session.id: {} for session in modern}
    if modern:
        revisions = dict(
            (
                await db.execute(
                    select(PackageRevision.id, PackageRevision.payload).where(
                        PackageRevision.id.in_(
                            {session.revision_id for session in modern}
                        )
                    )
                )
            ).all()
        )
        for sid, qid, oid in await db.execute(
            select(
                ExamResponse.session_id,
                ExamResponse.question_id,
                ExamResponse.option_id,
            ).where(
                ExamResponse.session_id.in_(selected.keys()),
                ExamResponse.option_id.is_not(None),
            )
        ):
            selected[sid][str(qid)] = str(oid)
    result = []
    for session, study, analysis in history:
        usable = analysis and analysis.get("quality", {}).get("usable", False)
        # Legacy packages may have changed. Compare official scores only.
        revision = revisions.get(session.revision_id)
        questions = (
            summarize(revision["questions"], selected[session.id]) if revision else []
        )
        topics = {}
        for q in questions:
            key = (q["segment"], q["topic"])
            t = topics.setdefault(
                key,
                dict(
                    segment=q["segment"], topic=q["topic"], total=0, earned=0, maximum=0
                ),
            )
            t["total"] += 1
            t["earned"] += q["points"] or 0
            t["maximum"] += q["max_points"]
        reasons = (
            [e["reason"] for e in study.entries.values() if e.get("reason")]
            if study
            else []
        )
        result.append(
            dict(
                id=session.id,
                date=session.submitted_at or session.start_time,
                same_package=session.package_id == attempt.package_id,
                same_revision=bool(
                    session.revision_id and session.revision_id == attempt.revision_id
                ),
                total_score=session.total_score,
                score_twk=session.score_twk,
                score_tiu=session.score_tiu,
                score_tkp=session.score_tkp,
                passing_grades=revision["passing_grades"] if revision else None,
                reasons=reasons,
                saved_count=sum(bool(e.get("saved")) for e in study.entries.values())
                if study
                else 0,
                goal=study.goal if study else None,
                blank=sum(q["points"] is None for q in questions)
                if questions
                else None,
                topics=list(topics.values()),
                revision_net=analysis["gains"] - analysis["losses"] if usable else None,
                median_ms={
                    key: value.get("median_ms")
                    for key, value in analysis["insights"]["time_by_segment"].items()
                }
                if usable and analysis.get("insights", {}).get("time_by_segment")
                else {},
            )
        )
    return result
