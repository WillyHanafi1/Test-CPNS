"""Optional bounded timing data. No answer, scoring or ranking writes."""
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import delete, insert, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from backend.models.models import (
    ExamQuestionAnalytics, ExamResponse, ExamSession, ExamSessionAnalytics, PackageRevision,
)
from backend.services.exam_insights import build_session_insights
from backend.services.exams import require_writer, utc

WINDOW = 600_000
MAX_EVENTS = 4096
MAX_BYTES = 48 * 1024
Millis = Annotated[int, Field(strict=True, ge=0, le=86_400_000)]
Number = Annotated[int, Field(strict=True, ge=1, le=110)]
# A visible interval ends in a choice, a flag change, or a timing sample.
Event = tuple[Millis, Millis, Number, Literal["view", "flag", "clear", "A", "B", "C", "D", "E"]]


class ActivityBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[1]
    writer_id: str = Field(min_length=1, max_length=100)
    writer_epoch: int = Field(ge=1)
    stream: UUID
    offset: int = Field(ge=0, le=MAX_EVENTS)
    final: bool = False
    events: list[Event] = Field(max_length=512)


async def read_batch(request):
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "Catatan aktivitas terlalu besar.")
        body.extend(chunk)
    try:
        return ActivityBatch.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "Format aktivitas tidak valid.") from None


def elapsed_ms(attempt, now):
    stop = min(utc(attempt.end_time), utc(attempt.submitted_at) or now, now)
    return max(0, int((stop - utc(attempt.start_time)).total_seconds() * 1000))


async def checkpoint(db, attempt, batch):
    now = datetime.now(timezone.utc)
    if not attempt.revision_id or attempt.is_preview or not attempt.end_time:
        raise HTTPException(409, "Sesi ini tidak mendukung pencatatan aktivitas.")
    require_writer(attempt, batch.writer_epoch, batch.writer_id)
    cutoff = min(utc(attempt.submitted_at) or utc(attempt.end_time), utc(attempt.end_time))
    if now > cutoff + timedelta(minutes=10):
        raise HTTPException(410, "Masa sinkronisasi aktivitas telah habis.")
    if batch.final and attempt.status == "ongoing":
        raise HTTPException(409, "Ujian masih berjalan.")
    limit = elapsed_ms(attempt, now)
    previous = 0
    for start, end, _, _ in batch.events:
        if not previous <= start <= end <= limit + 3000:
            raise HTTPException(422, "Urutan waktu aktivitas tidak valid.")
        previous = end

    # Never take the SELECT FOR UPDATE lock used by autosave on ExamSession.
    stream = f"{batch.writer_epoch}:{batch.stream}"
    query = select(ExamSessionAnalytics).where(ExamSessionAnalytics.session_id == attempt.id).with_for_update()
    record = await db.scalar(query)
    if record is None:
        if batch.offset or not batch.events:
            raise HTTPException(409, "Catatan awal belum diterima.")
        dialect_insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert
        # Finish the first insert immediately to release the FK check as soon
        # as possible. Only a concurrent first checkpoint needs another read.
        created = await db.scalar(dialect_insert(ExamSessionAnalytics).values(
            session_id=attempt.id, events=batch.events,
            cursors={stream: len(batch.events)}, complete=batch.final,
        ).on_conflict_do_nothing(index_elements=["session_id"]).returning(ExamSessionAnalytics.session_id))
        if created:
            await db.commit()
            return {"offset": len(batch.events), "complete": batch.final}
        record = await db.scalar(query)

    cursor = record.cursors.get(stream, 0)
    if batch.offset > cursor:
        raise HTTPException(409, "Urutan sinkronisasi aktivitas terlewat.")
    # A lost ACK may be replayed with a longer tail. Keep only its new suffix.
    extra = batch.events[cursor - batch.offset:]
    if len(record.events) + len(extra) > MAX_EVENTS or (stream not in record.cursors and len(record.cursors) >= 32):
        raise HTTPException(413, "Batas aktivitas sesi tercapai.")
    if not record.complete and (extra or batch.final):
        cursor += len(extra)
        record.events = [*record.events, *extra]
        record.cursors = {**record.cursors, stream: cursor}
        record.complete = batch.final
        record.summary = None
        record.materialized_at = None
    complete = record.complete
    await db.commit()
    return {"offset": cursor, "complete": complete}


def summarize(questions, answers, events, elapsed, complete):
    """Use only the immutable option weights and accepted responses for final points."""
    by_number = {q["number"]: q for q in questions}
    items = {}
    visits = []
    buckets = [{"start_ms": start, "end_ms": min(start + WINDOW, elapsed), "moves": 0, "first_answers": 0}
               for start in range(0, max(1, elapsed), WINDOW)]
    previous, last_end = None, 0
    for start, end, number, action in sorted(events, key=lambda event: event[0]):
        q = by_number.get(number)
        if not q or start > elapsed:
            continue
        # Reconnects and clock corrections can overlap. Count each millisecond once.
        start, end = max(last_end, start), min(elapsed, end)
        if end < start:
            continue
        last_end = end
        item = items.setdefault(q["id"], {
            "number": number, "segment": q["segment"], "topic": q.get("sub_category"),
            "active_ms": 0, "first_open_ms": start, "first_visit_ms": 0, "first_answer_ms": None,
            "visits": 0, "skipped": False, "doubted": False, "history": [],
        })
        if previous != number:
            if previous is not None:
                buckets[min(start // WINDOW, len(buckets) - 1)]["moves"] += 1
                prior = items[by_number[previous]["id"]]
                if not prior["history"]:
                    prior["skipped"] = True
            item["visits"] += 1
            visits.append([number, start, 0])
            previous = number
        visits[-1][2] += end - start
        item["active_ms"] += end - start
        if item["visits"] == 1:
            item["first_visit_ms"] += end - start
        if action == "flag":
            item["doubted"] = True
        if action in ("A", "B", "C", "D", "E"):
            if not item["history"]:
                item["first_answer_ms"] = item["active_ms"]
                buckets[min(end // WINDOW, len(buckets) - 1)]["first_answers"] += 1
            if not item["history"] or item["history"][-1] != action:
                item["history"].append(action)

    segments = {key: 0 for key in ("TWK", "TIU", "TKP")}
    gains, losses, unchanged = 0, 0, 0
    for qid, item in items.items():
        q = by_number[item["number"]]
        scores = {o["label"]: o["score"] for o in q["options"]}
        final = next((o["label"] for o in q["options"] if o["id"] == answers.get(qid)), None)
        history = item["history"]
        changes = max(0, len(history) - 1)
        # An unsent local selection is never counted as a scored revision.
        delta = None
        if changes and history[-1] == final and history[0] in scores:
            delta = scores[final] - scores[history[0]]
            gains += max(delta, 0)
            losses += max(-delta, 0)
            unchanged += int(delta == 0)
        item.update(
            final=final, changes=changes, points=scores.get(final, 0),
            max_points=max(scores.values()) if scores else 5,
            delta=delta,
            review_ms=item["active_ms"] - item["first_visit_ms"],
            after_answer_ms=item["active_ms"] - item["first_answer_ms"] if history else None,
        )
        segments[q["segment"]] += item["active_ms"]
    summary_payload = {
        "version": 1, "elapsed_ms": elapsed, "active_ms": sum(segments.values()),
        "complete": complete and all(items.get(qid, {}).get("history") for qid in answers)
        and all(not item["history"] or item["history"][-1] == item["final"] for item in items.values()),
        "segments": segments, "buckets": buckets, "visits": visits, "gains": gains, "losses": losses,
        "unchanged": unchanged,
    }
    summary_payload["insights"] = build_session_insights(summary_payload, items)
    return {**summary_payload, "questions": items}


async def _load_cached(db, session_id, record):
    rows = (await db.execute(select(ExamQuestionAnalytics.question_id, ExamQuestionAnalytics.metrics)
                             .where(ExamQuestionAnalytics.session_id == session_id))).all()
    questions = {str(key): metrics for key, metrics in rows}
    payload = dict(record.summary)
    if "insights" not in payload:
        payload["insights"] = build_session_insights(payload, questions)
    return {**payload, "questions": questions}


async def materialize_session(db, attempt):
    """Materialize summary and structured per-question rows under a row lock."""
    if not attempt.revision_id or attempt.is_preview or attempt.status != "finished":
        return None
    query = select(ExamSessionAnalytics).where(ExamSessionAnalytics.session_id == attempt.id)
    record = await db.scalar(query.with_for_update())
    if not record:
        return None
    if record.summary is not None:
        return await _load_cached(db, attempt.id, record)

    revision = await db.get(PackageRevision, attempt.revision_id)
    rows = (await db.execute(select(ExamResponse.question_id, ExamResponse.option_id)
                             .where(ExamResponse.session_id == attempt.id))).all()
    now = datetime.now(timezone.utc)
    result = summarize(revision.payload["questions"], {str(q): str(o) for q, o in rows},
                       record.events, elapsed_ms(attempt, now),
                       record.complete and attempt.writer_epoch == 1 and len(record.cursors) == 1)
    record.summary = {key: value for key, value in result.items() if key != "questions"}
    record.materialized_at = now
    is_complete = bool(result["complete"])
    # A last delayed batch after server-side expiry invalidates the cached summary.
    await db.execute(delete(ExamQuestionAnalytics).where(ExamQuestionAnalytics.session_id == attempt.id))
    details = [{
        "session_id": attempt.id,
        "question_id": UUID(key),
        "revision_id": attempt.revision_id,
        "segment": item["segment"],
        "topic": item.get("topic"),
        "active_ms": item["active_ms"],
        "visits": item["visits"],
        "changes": item["changes"],
        "points": item["points"],
        "max_points": item.get("max_points", 5),
        "delta": item.get("delta"),
        "skipped": bool(item.get("skipped", False)),
        "doubted": bool(item.get("doubted", False)),
        "first_answer_ms": item.get("first_answer_ms"),
        "review_ms": int(item.get("review_ms", 0) or 0),
        "is_complete": is_complete,
        "metrics": item,
    } for key, item in result["questions"].items()]
    if details:
        await db.execute(insert(ExamQuestionAnalytics), details)
    await db.commit()
    return result


async def report(db, attempt):
    if not attempt.revision_id or attempt.is_preview or attempt.status != "finished":
        return None
    # Lock-free fast path for already materialized reports.
    record = await db.scalar(
        select(ExamSessionAnalytics).where(ExamSessionAnalytics.session_id == attempt.id)
    )
    if not record:
        return None
    if record.summary is not None:
        return await _load_cached(db, attempt.id, record)
    return await materialize_session(db, attempt)


async def materialize_pending_analytics(db, limit=50, user_id=None, include_grace_window=False):
    """Materialize finished sessions whose results were never opened by the participant."""
    now = datetime.now(timezone.utc)
    stmt = (
        select(ExamSession)
        .join(ExamSessionAnalytics, ExamSessionAnalytics.session_id == ExamSession.id)
        .where(
            ExamSessionAnalytics.materialized_at.is_(None),
            ExamSession.status == "finished",
            ExamSession.is_preview.is_(False),
            ExamSession.revision_id.is_not(None),
        )
        .order_by(ExamSession.submitted_at.asc().nullslast(), ExamSession.start_time.asc())
        .limit(limit)
    )
    if user_id is not None:
        stmt = stmt.where(ExamSession.user_id == user_id)
    sessions = (await db.scalars(stmt)).all()
    if not sessions:
        return 0
    # Fetch complete flags in one query to decide whether to wait for the 10m grace window.
    session_ids = [s.id for s in sessions]
    flags = dict(
        (await db.execute(
            select(ExamSessionAnalytics.session_id, ExamSessionAnalytics.complete)
            .where(ExamSessionAnalytics.session_id.in_(session_ids))
        )).all()
    )
    materialized = 0
    for session in sessions:
        if not include_grace_window and not flags.get(session.id, False):
            cutoff = min(utc(session.submitted_at) or utc(session.end_time), utc(session.end_time))
            if cutoff and now <= cutoff + timedelta(minutes=10):
                continue
        result = await materialize_session(db, session)
        if result is not None:
            materialized += 1
    return materialized
