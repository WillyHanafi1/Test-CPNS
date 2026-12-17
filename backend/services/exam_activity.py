"""Optional bounded timing data. No answer, scoring or ranking writes."""
import logging
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import HTTPException
from starlette.requests import ClientDisconnect
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from sqlalchemy import delete, insert, or_, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from backend.models.models import (
    ExamQuestionAnalytics, ExamResponse, ExamSession, ExamSessionAnalytics, PackageRevision,
)
from backend.services.exam_insights import INSIGHT_VERSION, build_session_insights
from backend.services.exams import require_writer, utc
from backend.services.exam_navigation import Navigation, record_samples

logger = logging.getLogger(__name__)
WINDOW = 600_000
MAX_EVENTS = 4096
MAX_BYTES = 48 * 1024
Millis = Annotated[int, Field(strict=True, ge=0, le=86_400_000)]
Number = Annotated[int, Field(strict=True, ge=1, le=110)]
# A visible interval ends in a choice, a flag change, or a timing sample.
Event = tuple[Millis, Millis, Number, Literal["view", "flag", "clear", "A", "B", "C", "D", "E"]]


class ActivityBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[1, 2]
    navigation: Navigation | None = None
    writer_id: str = Field(min_length=1, max_length=100)
    writer_epoch: int = Field(ge=1)
    stream: UUID
    offset: int = Field(ge=0, le=MAX_EVENTS)
    final: bool = False
    events: list[Event] = Field(max_length=512)

    @model_validator(mode="after")
    def validate_navigation(self):
        if self.navigation and (self.version != 2 or not self.final):
            raise ValueError("Navigation totals require a final v2 batch")
        return self


def _seal(events, navigation):
    if navigation is None:
        return events
    return {"intervals": events, "menu": navigation.menu()}


async def read_batch(request):
    body = bytearray()
    try:
        async for chunk in request.stream():
            if len(body) + len(chunk) > MAX_BYTES:
                raise HTTPException(413, "Catatan aktivitas terlalu besar.")
            body.extend(chunk)
    except ClientDisconnect:
        raise HTTPException(499, "Koneksi terputus sebelum data aktivitas selesai dikirim.") from None
    try:
        return ActivityBatch.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "Format aktivitas tidak valid.") from None


def elapsed_ms(attempt, now):
    stop = min(utc(attempt.end_time), utc(attempt.submitted_at) or now, now)
    return max(0, int((stop - utc(attempt.start_time)).total_seconds() * 1000))


async def checkpoint(db, attempt, batch, *, background_tasks=None):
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
    navigation = batch.navigation
    if navigation and navigation.map_ms > limit + 3000:
        navigation = None  # Keep valid question history even if menu timing is invalid.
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
            session_id=attempt.id, events=_seal(batch.events, navigation), version=2 if navigation else 1,
            cursors={stream: len(batch.events)}, complete=batch.final,
        ).on_conflict_do_nothing(index_elements=["session_id"]).returning(ExamSessionAnalytics.session_id))
        if created:
            await db.commit()
            if navigation and background_tasks is not None:
                background_tasks.add_task(record_samples, navigation.samples)
            return {"offset": len(batch.events), "complete": batch.final}
        record = await db.scalar(query)

    cursor = record.cursors.get(stream, 0)
    if record.complete:
        await db.commit()
        return {"offset": cursor, "complete": True}
    if batch.offset > cursor:
        raise HTTPException(409, "Urutan sinkronisasi aktivitas terlewat.")
    # A lost ACK may be replayed with a longer tail. Keep only its new suffix.
    extra = batch.events[cursor - batch.offset:]
    if not record.complete and cursor and len(record.cursors) == 1:
        # One stream has an exact offset -> event mapping. After a tab
        # takeover the log is interleaved and the report is always partial.
        overlap = min(cursor - batch.offset, len(batch.events))
        if any(tuple(record.events[batch.offset + i]) != batch.events[i] for i in range(overlap)):
            raise HTTPException(409, {"code": "activity_conflict",
                                      "message": "Riwayat aktivitas berbeda dari catatan tersimpan."})
        if extra and extra[0][0] < record.events[-1][1]:
            raise HTTPException(422, {"code": "activity_conflict",
                                      "message": "Urutan waktu aktivitas tidak valid."})
        if batch.final and batch.offset + len(batch.events) < cursor:
            raise HTTPException(409, {"code": "activity_conflict",
                                      "message": "Catatan akhir tertinggal dari catatan tersimpan."})
    if len(record.events) + len(extra) > MAX_EVENTS or (stream not in record.cursors and len(record.cursors) >= 32):
        raise HTTPException(413, "Batas aktivitas sesi tercapai.")
    if not record.complete and (extra or batch.final):
        cursor += len(extra)
        record.events = _seal([*record.events, *extra], navigation)
        record.version = 2 if navigation else 1
        record.cursors = {**record.cursors, stream: cursor}
        record.complete = batch.final
        record.summary = None
        record.materialized_at = None
    complete = record.complete
    await db.commit()
    if navigation and background_tasks is not None:
        background_tasks.add_task(record_samples, navigation.samples)
    return {"offset": cursor, "complete": complete}


def summarize(questions, answers, events, elapsed, complete, *, passing_grades=None, partial_reason=None):
    """Use only the immutable option weights and accepted responses for final points."""
    by_number = {q["number"]: q for q in questions}
    items = {}
    visits = []
    buckets = [{"start_ms": start, "end_ms": min(start + WINDOW, elapsed), "moves": 0, "first_answers": 0}
               for start in range(0, max(1, elapsed), WINDOW)]
    previous, last_end, detail = None, 0, None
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
            "visits": 0, "skipped": False, "doubted": False, "history": [], "visit_details": [],
        })
        if previous != number:
            if previous is not None:
                detail["next"] = number
                buckets[min(start // WINDOW, len(buckets) - 1)]["moves"] += 1
                prior = items[by_number[previous]["id"]]
                if not prior["history"]:
                    prior["skipped"] = True
            item["visits"] += 1
            visits.append([number, start, 0])
            detail = {"start_ms": start, "end_ms": end, "active_ms": 0,
                      "after_last_choice_ms": None, "next": None, "actions": []}
            item["visit_details"].append(detail)
            previous = number
        detail["end_ms"] = end
        detail["active_ms"] += end - start
        if detail["after_last_choice_ms"] is not None:
            detail["after_last_choice_ms"] += end - start
        if action != "view":
            detail["actions"].append([detail["active_ms"], action])
        visits[-1][2] += end - start
        item["active_ms"] += end - start
        if item["visits"] == 1:
            item["first_visit_ms"] += end - start
        if action == "flag":
            item["doubted"] = True
        if action in ("A", "B", "C", "D", "E"):
            detail["after_last_choice_ms"] = 0
            if not item["history"]:
                item["first_answer_ms"] = item["active_ms"]
                buckets[min(end // WINDOW, len(buckets) - 1)]["first_answers"] += 1
            if not item["history"] or item["history"][-1] != action:
                if item["history"]:
                    # Attribute the net delta once, at the last distinct choice.
                    item["last_change_ms"] = min(end, elapsed)
                    item["last_change_visit"] = item["visits"]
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
    matched = sum(bool(items.get(qid, {}).get("history")) and
                  items[qid]["history"][-1] == items[qid]["final"] for qid in answers)
    consistent = matched == len(answers) and all(
        not item["history"] or item["history"][-1] == item["final"] for item in items.values()
    )
    reasons = []
    if not complete:
        reasons.append(partial_reason or "unknown")
    if not consistent:
        reasons.append("answer_mismatch")
    # A late first observation can hide an earlier visit. Do not infer causality
    # from idle time or an arbitrary fraction of the official countdown.
    if not any(segments.values()):
        reasons.append("no_timing")
    elif visits[0][1] > 90_000:
        reasons.append("late_start")
    summary_payload = {
        "version": 1, "elapsed_ms": elapsed, "active_ms": sum(segments.values()),
        "complete": complete and consistent,
        "quality": {
            "usable": not reasons, "reasons": reasons,
            "observed": sum(q["active_ms"] > 0 for q in items.values()),
            "total": len(questions), "answered": len(answers), "matched": matched,
        },
        "segments": segments, "buckets": buckets, "visits": visits, "gains": gains, "losses": losses,
        "unchanged": unchanged,
    }
    summary_payload["insights"] = build_session_insights(
        summary_payload, items, revision=questions, answers=answers, passing_grades=passing_grades,
    )
    return {**summary_payload, "questions": items}


async def _load_cached(db, session_id, summary):
    rows = (await db.execute(select(ExamQuestionAnalytics.question_id, ExamQuestionAnalytics.metrics)
                             .where(ExamQuestionAnalytics.session_id == session_id))).all()
    questions = {str(key): metrics for key, metrics in rows}
    payload = dict(summary)
    return {**payload, "questions": questions}


def _current(summary):
    return bool(summary and (summary.get("insights") or {}).get("version") == INSIGHT_VERSION)


async def materialize_session(db, attempt, *, background=False):
    """Serialize only writers. Always refresh after waiting on another writer."""
    if not attempt.revision_id or attempt.is_preview or attempt.status != "finished":
        return None
    query = select(ExamSessionAnalytics).where(ExamSessionAnalytics.session_id == attempt.id)
    record = await db.scalar(
        query.with_for_update(skip_locked=background).execution_options(populate_existing=True)
    )
    if not record:
        return None
    if _current(record.summary) and record.materialized_at is not None:
        summary = record.summary
        await db.commit()
        return None if background else await _load_cached(db, attempt.id, summary)

    revision = await db.get(PackageRevision, attempt.revision_id)
    rows = (await db.execute(select(ExamResponse.question_id, ExamResponse.option_id)
                             .where(ExamResponse.session_id == attempt.id))).all()
    now = datetime.now(timezone.utc)
    single_writer = attempt.writer_epoch == 1 and len(record.cursors) == 1
    events = record.events if record.version == 1 else record.events["intervals"]
    result = summarize(revision.payload["questions"], {str(q): str(o) for q, o in rows},
                       events, elapsed_ms(attempt, now), record.complete and single_writer,
                       passing_grades=revision.payload.get("passing_grades"),
                       partial_reason="writer_changed" if not single_writer else "sync_incomplete")
    result["quality"]["synced"] = record.complete
    if record.version == 2:
        result["menu"] = record.events["menu"]
    record.summary = {key: value for key, value in result.items() if key != "questions"}
    record.materialized_at = now
    is_complete = result["quality"]["usable"]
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
    # Cached reads do not need the raw event log or a row lock.
    summary = await db.scalar(
        select(ExamSessionAnalytics.summary).where(
            ExamSessionAnalytics.session_id == attempt.id,
            ExamSessionAnalytics.materialized_at.is_not(None),
        )
    )
    if _current(summary):
        return await _load_cached(db, attempt.id, summary)
    return await materialize_session(db, attempt)


async def materialize_pending_analytics(db, limit=50, user_id=None):
    """Apply the grace cutoff before LIMIT so recent partial sessions can't starve ready work."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=10)
    stmt = (
        select(ExamSession.id)
        .join(ExamSessionAnalytics, ExamSessionAnalytics.session_id == ExamSession.id)
        .where(
            ExamSessionAnalytics.materialized_at.is_(None),
            ExamSession.status == "finished",
            ExamSession.is_preview.is_(False),
            ExamSession.revision_id.is_not(None),
            or_(ExamSessionAnalytics.complete.is_(True), ExamSession.submitted_at < cutoff,
                ExamSession.end_time < cutoff),
        )
        .order_by(ExamSession.submitted_at.asc().nullslast(), ExamSession.start_time.asc(), ExamSession.id)
        .limit(limit)
    )
    if user_id is not None:
        stmt = stmt.where(ExamSession.user_id == user_id)
    ids = (await db.scalars(stmt)).all()
    materialized = 0
    for sid in ids:
        try:
            attempt = await db.get(ExamSession, sid)
            if attempt and await materialize_session(db, attempt, background=True) is not None:
                materialized += 1
        except Exception:
            # One malformed historical session must not roll back earlier
            # reports or stop processing the rest of the batch.
            await db.rollback()
            logger.exception("Could not materialize exam analytics for %s", sid)
    return materialized
