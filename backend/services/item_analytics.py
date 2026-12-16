"""Shared per-revision item psychometrics (Stage 8) and privacy-safe peer benchmarks (Stage 7)."""
from __future__ import annotations

import asyncio
import math
import statistics
from collections import defaultdict
from hashlib import sha256
from weakref import WeakValueDictionary
from typing import Any
from uuid import UUID

from sqlalchemy import JSON, Uuid, any_, bindparam, func, select
from sqlalchemy.dialects.postgresql import ARRAY

from backend.core.redis_service import redis_service
from backend.models.models import (
    ExamQuestionAnalytics,
    ExamResponse,
    ExamSession,
    Package,
    PackageRevision,
)

# Minimum completed samples required before exposing peer aggregates to participants.
MIN_PEER_SAMPLE = 20


def _durations(db):
    # Transfer one array of integers per question, not a UUID pair per visit.
    if db.get_bind().dialect.name == "sqlite":
        return func.json_group_array(ExamQuestionAnalytics.active_ms, type_=JSON)
    return func.array_agg(ExamQuestionAnalytics.active_ms)


def _percentile(sorted_vals: list[int], pct: float) -> int:
    if not sorted_vals:
        return 0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    idx = (len(sorted_vals) - 1) * pct
    lo = math.floor(idx)
    hi = math.ceil(idx)
    if lo == hi:
        return sorted_vals[lo]
    return int(round(sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (idx - lo)))


async def analyze_revision_items(db, revision_id: UUID, *, use_cache: bool = True) -> dict[str, Any] | None:
    """Compute item difficulty, discrimination, distractor stats (from ExamResponse)
    and timing/revision metrics (from complete ExamQuestionAnalytics) for one PackageRevision.
    """
    cache_key = f"item_analysis:{revision_id}:v2"
    if use_cache:
        cached = await redis_service.get_cache(cache_key)
        if cached is not None:
            return cached

    revision = await db.get(PackageRevision, revision_id)
    if not revision or not revision.payload:
        return None

    questions = revision.payload.get("questions") or []
    finished = (
        ExamSession.revision_id == revision_id,
        ExamSession.status == "finished",
        ExamSession.is_preview.is_(False),
    )
    # Expand tied boundary scores together. Never split an identical score
    # arbitrarily between the upper and lower groups.
    sessions = (await db.execute(
        select(ExamSession.id, ExamSession.total_score).where(*finished).order_by(ExamSession.total_score.desc())
    )).all()
    # Fix the denominator across grouped queries when new scores arrive
    # mid-report. A single PostgreSQL array avoids one bind per session.
    ids = [row.id for row in sessions]
    scores = [row.total_score for row in sessions]
    cohort = (
        ExamSession.id == any_(bindparam("cohort", ids, type_=ARRAY(Uuid())))
        if db.get_bind().dialect.name == "postgresql" else ExamSession.id.in_(ids)
    )
    attempts_count = len(sessions)
    upper_size = lower_size = 0
    upper_cut = lower_cut = 0
    if attempts_count >= 10:
        size = round(attempts_count * 0.27)
        upper_cut, lower_cut = scores[size - 1], scores[-size]
        if upper_cut > lower_cut:
            upper_size = sum(s >= upper_cut for s in scores)
            lower_size = sum(s <= lower_cut for s in scores)

    # 1. Official responses (never biased by missing telemetry or unopened questions)
    option_counts: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    points_sum: dict[str, int] = defaultdict(int)
    correct_counts: dict[str, int] = defaultdict(int)
    upper_points: dict[str, int] = defaultdict(int)
    lower_points: dict[str, int] = defaultdict(int)
    answered_counts: dict[str, int] = defaultdict(int)

    # Pre-build score lookup per (question_id, option_id)
    option_score_map: dict[tuple[str, str], int] = {}
    question_max_map: dict[str, int] = {}
    for q in questions:
        qid = str(q["id"])
        scores = [int(o.get("score", 0)) for o in q.get("options", [])]
        question_max_map[qid] = max(scores) if scores else 5
        for o in q.get("options", []):
            option_score_map[(qid, str(o["id"]))] = int(o.get("score", 0))

    if attempts_count:
        # Aggregate in SQL instead of fetching up to 110 answers per session.
        stmt = (
            select(
                ExamResponse.question_id, ExamResponse.option_id, func.count(),
                func.count().filter(ExamSession.total_score >= upper_cut),
                func.count().filter(ExamSession.total_score <= lower_cut),
            ).join(ExamSession, ExamResponse.session_id == ExamSession.id)
            .where(cohort)
            .group_by(ExamResponse.question_id, ExamResponse.option_id)
        )
        for qid_uuid, oid_uuid, count, upper, lower in (await db.execute(stmt)).all():
            qid, oid = str(qid_uuid), str(oid_uuid)
            if qid not in question_max_map:
                continue
            answered_counts[qid] += count
            option_counts[qid][oid] += count
            pts = option_score_map.get((qid, oid), 0)
            points_sum[qid] += pts * count
            if pts >= question_max_map[qid] and question_max_map[qid] > 0:
                correct_counts[qid] += count
            upper_points[qid] += pts * upper
            lower_points[qid] += pts * lower

    # 2. Timing & behavioral stats strictly from complete sessions with active_ms > 0
    timings = {}
    complete_timing_sessions = 0
    if attempts_count:
        qa = ExamQuestionAnalytics
        eligible = (cohort, qa.revision_id == revision_id, qa.is_complete.is_(True), qa.active_ms > 0)
        complete_timing_sessions = await db.scalar(
            select(func.count(func.distinct(qa.session_id)))
            .join(ExamSession, ExamSession.id == qa.session_id).where(*eligible)
        )
        stmt = (
            select(qa.question_id, _durations(db).label("durations"),
                   func.count().filter(qa.changes > 0).label("revisions"),
                   func.count().filter(qa.doubted).label("doubts"),
                   func.count().filter(qa.skipped).label("skips"),
                   func.avg(qa.delta).label("avg_delta"))
            .join(ExamSession, ExamSession.id == qa.session_id)
            .where(*eligible).group_by(qa.question_id)
        )
        timings = {str(row.question_id): row for row in await db.execute(stmt)}

    items: list[dict[str, Any]] = []
    flag_counts: dict[str, int] = defaultdict(int)
    difficulties: list[float] = []
    discriminations: list[float] = []

    for q in questions:
        qid = str(q["id"])
        segment = q["segment"]
        max_pts = question_max_map[qid]
        ans_cnt = answered_counts.get(qid, 0)
        blank_cnt = max(0, attempts_count - ans_cnt)
        blank_rate = round(blank_cnt / attempts_count, 4) if attempts_count else 0.0

        difficulty = (
            round(points_sum.get(qid, 0) / (attempts_count * max_pts), 4)
            if attempts_count and max_pts > 0
            else None
        )
        correct_rate = (
            round(correct_counts.get(qid, 0) / attempts_count, 4)
            if attempts_count
            else None
        )
        discrimination = None
        if upper_size and lower_size and max_pts > 0:
            p_upper = upper_points.get(qid, 0) / (upper_size * max_pts)
            p_lower = lower_points.get(qid, 0) / (lower_size * max_pts)
            discrimination = round(p_upper - p_lower, 3)

        if difficulty is not None:
            difficulties.append(difficulty)
        if discrimination is not None:
            discriminations.append(discrimination)

        opt_dist = []
        has_weak_distractor = False
        for o in q.get("options", []):
            oid = str(o["id"])
            score_val = int(o.get("score", 0))
            cnt = option_counts[qid].get(oid, 0)
            pct = round((cnt * 100.0) / attempts_count, 1) if attempts_count else 0.0
            is_key = score_val >= max_pts and max_pts > 0
            weak_dist = segment in ("TWK", "TIU") and score_val == 0 and attempts_count >= 20 and cnt * 20 < attempts_count
            if weak_dist:
                has_weak_distractor = True
            opt_dist.append({
                "label": o["label"],
                "score": score_val,
                "count": cnt,
                "pct": pct,
                "is_key": is_key,
                "is_weak_distractor": weak_dist,
            })

        timing = timings.get(qid)
        durations = sorted(timing.durations) if timing else []
        t_n = len(durations)
        median_ms = int(round(statistics.median(durations))) if t_n else None
        p75_ms = _percentile(durations, 0.75) if t_n else None
        avg_ms = int(round(statistics.mean(durations))) if t_n else None
        revision_rate = round(timing.revisions / t_n, 4) if t_n else None
        doubt_rate = round(timing.doubts / t_n, 4) if t_n else None
        skip_rate = round(timing.skips / t_n, 4) if t_n else None
        avg_rev_delta = round(float(timing.avg_delta), 2) if timing and timing.avg_delta is not None else None

        flags: list[str] = []
        if attempts_count >= 5 and difficulty is not None:
            if difficulty >= 0.90:
                flags.append("too_easy")
            elif difficulty <= 0.25:
                flags.append("too_hard")
        if attempts_count >= 10 and discrimination is not None and discrimination < 0.15:
            flags.append("low_discrimination")
        if t_n >= 5 and median_ms is not None and median_ms >= 110_000:
            flags.append("time_sink")
        if t_n >= 5 and revision_rate is not None and revision_rate >= 0.30:
            flags.append("high_revision")
        if has_weak_distractor:
            flags.append("weak_distractor")

        for fl in flags:
            flag_counts[fl] += 1

        items.append({
            "question_id": qid,
            "number": q["number"],
            "segment": segment,
            "topic": q.get("sub_category") or "Umum",
            "max_points": max_pts,
            "attempts_count": attempts_count,
            "answered_count": ans_cnt,
            "blank_rate": blank_rate,
            "difficulty_index": difficulty,
            "correct_rate": correct_rate,
            "discrimination_index": discrimination,
            "timing_sample_size": t_n,
            "median_active_ms": median_ms,
            "p75_active_ms": p75_ms,
            "avg_active_ms": avg_ms,
            "revision_rate": revision_rate,
            "doubt_rate": doubt_rate,
            "skip_rate": skip_rate,
            "avg_revision_delta": avg_rev_delta,
            "flags": flags,
            "option_distribution": opt_dist,
        })

    result = {
        "revision_id": str(revision_id),
        "package_id": str(revision.package_id),
        "package_title": revision.payload.get("title") or "Paket Soal",
        "attempts_count": attempts_count,
        "complete_timing_sessions": complete_timing_sessions,
        "summary": {
            "total_questions": len(items),
            "avg_difficulty": round(statistics.mean(difficulties), 3) if difficulties else None,
            "avg_discrimination": round(statistics.mean(discriminations), 3) if discriminations else None,
            "flagged_questions": sum(1 for item in items if item["flags"]),
            "flag_counts": dict(flag_counts),
        },
        "items": items,
    }
    if use_cache:
        await redis_service.set_cache(cache_key, result, expire=300)
    return result


# Only one cold-cache computation per revision in each API worker. A second
# request can still read the personal report while this optional data warms.
_peer_locks: WeakValueDictionary[str, asyncio.Lock] = WeakValueDictionary()


def _middle(durations: list[int]) -> list[int]:
    """The central 2 or 3 values suffice to remove any one participant."""
    n = len(durations)
    if n < 3:
        return sorted(durations)
    durations.sort()
    return durations[n // 2 - 1:n // 2 + 1 + n % 2]


def _other_median(middle: list[int], own: int | None) -> int:
    if own is None:
        value = middle[len(middle) // 2] if len(middle) % 2 else sum(middle) / 2
    elif len(middle) == 2:
        value = middle[1] if own <= middle[0] else middle[0]
    else:
        left, center, right = middle
        if own < center:
            left = center
        elif own > center:
            right = center
        value = (left + right) / 2
    return round(value)


def _member_key(revision_id: UUID, user_id: UUID) -> str:
    # Cache no account IDs. The fingerprint differs across package revisions.
    return sha256(revision_id.bytes + user_id.bytes).hexdigest()[:32]


async def _peer_snapshot(db, revision_id: UUID) -> dict:
    # First finished attempt per person, independent of telemetry availability.
    ranked = select(
        ExamSession.id, ExamSession.user_id,
        func.row_number().over(
            partition_by=ExamSession.user_id, order_by=(ExamSession.start_time, ExamSession.id)
        ).label("position"),
    ).where(
        ExamSession.revision_id == revision_id, ExamSession.status == "finished",
        ExamSession.is_preview.is_(False),
    ).subquery()
    qa = ExamQuestionAnalytics
    has_time = select(qa.session_id).where(
        qa.session_id == ranked.c.id, qa.revision_id == revision_id,
        qa.is_complete.is_(True), qa.active_ms > 0,
    ).exists()
    first = select(ranked.c.id, ranked.c.user_id, has_time).where(ranked.c.position == 1)
    members = {}
    ids, timed = [], []
    for sid, uid, has_timing in await db.execute(first):
        members[_member_key(revision_id, uid)] = (sid.hex, has_timing)
        ids.append(sid)
        if has_timing:
            timed.append(sid)
    if len(members) < MIN_PEER_SAMPLE:
        return {}
    revision = await db.get(PackageRevision, revision_id)
    if not revision:
        return {}
    items = {}
    for q in revision.payload["questions"]:
        maximum = max(int(o["score"]) for o in q["options"])
        items[q["id"]] = {
            "optimal": [o["id"] for o in q["options"] if o["score"] == maximum],
            "correct": 0, "n": 0, "middle": [],
        }
    # Restrict both reads to exactly the same snapshot of session IDs even
    # when other participants finish during this computation. Bound SQL params.
    for start in range(0, len(ids), 1000):
        chunk = ids[start:start + 1000]
        stmt = select(ExamResponse.question_id, ExamResponse.option_id, func.count()).where(
            ExamResponse.session_id.in_(chunk)
        ).group_by(ExamResponse.question_id, ExamResponse.option_id)
        for qid, option, count in (await db.execute(stmt)).all():
            item = items.get(str(qid))
            if item and str(option) in item["optimal"]:
                item["correct"] += count
    durations = defaultdict(list)
    for start in range(0, len(timed), 1000):
        stmt = (
            select(qa.question_id, _durations(db))
            .where(qa.session_id.in_(timed[start:start + 1000]), qa.revision_id == revision_id,
                   qa.is_complete.is_(True), qa.active_ms > 0)
            .group_by(qa.question_id)
        )
        for qid, times in await db.execute(stmt):
            durations[str(qid)].extend(times)
    for qid, item in items.items():
        n = len(durations[qid])
        item.update(n=n, middle=_middle(durations[qid]) if n >= MIN_PEER_SAMPLE else [])
    # Keep membership internal. No individual response history or durations
    # are returned to a client. Membership is frozen for the cache lifetime.
    return {"members": members, "items": items}


async def get_peer_benchmarks(
    db, revision_id: UUID, *, viewer_id: UUID, use_cache: bool = True,
) -> dict[str, dict[str, Any]]:
    """Exclude the viewer before applying both independent disclosure thresholds."""
    key = f"peer_snapshot:{revision_id}:v1"
    snapshot = await redis_service.get_cache(key) if use_cache else None
    if snapshot is None:
        lock = _peer_locks.setdefault(key, asyncio.Lock())
        if lock.locked():
            return {}
        async with lock:
            snapshot = await _peer_snapshot(db, revision_id)
            if use_cache:
                await redis_service.set_cache(key, snapshot, expire=300 if snapshot else 60)
    if not snapshot:
        return {}
    member = snapshot["members"].get(_member_key(revision_id, viewer_id))
    sid, has_timing = member or (None, False)
    count = len(snapshot["members"]) - int(sid is not None)
    if count < MIN_PEER_SAMPLE:
        return {}
    choices, times = {}, {}
    if sid:
        choices = {str(q): str(o) for q, o in (await db.execute(
            select(ExamResponse.question_id, ExamResponse.option_id).where(ExamResponse.session_id == UUID(sid))
        )).all()}
        if has_timing:
            qa = ExamQuestionAnalytics
            times = {str(q): ms for q, ms in (await db.execute(
                select(qa.question_id, qa.active_ms)
                .where(qa.session_id == UUID(sid), qa.is_complete.is_(True), qa.active_ms > 0)
            )).all()}

    benchmarks = {}
    for qid, item in snapshot["items"].items():
        n = item["n"] - int(qid in times)
        correct = item["correct"] - int(choices.get(qid) in item["optimal"])
        benchmarks[qid] = {
            "median_ms": _other_median(item["middle"], times.get(qid)) if n >= MIN_PEER_SAMPLE else None,
            "sample_size": n if n >= MIN_PEER_SAMPLE else 0,
            "correct_rate": round(correct / count, 4),
            "attempts": count,
        }
    return benchmarks


async def list_packages_for_item_analysis(db) -> list[dict[str, Any]]:
    """List packages with modern finished attempt counts and latest revision IDs for admin selector."""
    rows = (
        await db.execute(
            select(
                Package.id,
                Package.title,
                Package.published_revision_id,
                func.count(ExamSession.id).label("attempts"),
            )
            .outerjoin(
                ExamSession,
                (ExamSession.package_id == Package.id)
                & (ExamSession.status == "finished")
                & (ExamSession.is_preview.is_(False))
                & (ExamSession.revision_id.is_not(None)),
            )
            .where(Package.is_active.is_(True))
            .group_by(Package.id, Package.title, Package.published_revision_id)
            .order_by(func.count(ExamSession.id).desc(), Package.title.asc())
        )
    ).all()
    return [
        {
            "package_id": str(row.id),
            "title": row.title,
            "published_revision_id": str(row.published_revision_id) if row.published_revision_id else None,
            "attempts_count": int(row.attempts or 0),
        }
        for row in rows
    ]


async def list_package_revisions_with_attempts(db, package_id: UUID) -> list[dict[str, Any]]:
    rows = (
        await db.execute(
            select(
                PackageRevision.id,
                PackageRevision.created_at,
                func.count(ExamSession.id).label("attempts"),
            )
            .outerjoin(
                ExamSession,
                (ExamSession.revision_id == PackageRevision.id)
                & (ExamSession.status == "finished")
                & (ExamSession.is_preview.is_(False)),
            )
            .where(PackageRevision.package_id == package_id)
            .group_by(PackageRevision.id, PackageRevision.created_at)
            .order_by(PackageRevision.created_at.desc())
        )
    ).all()
    return [
        {
            "revision_id": str(row.id),
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "attempts_count": int(row.attempts or 0),
        }
        for row in rows
    ]
