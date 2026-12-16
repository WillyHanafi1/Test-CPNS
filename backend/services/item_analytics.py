"""Shared per-revision item psychometrics (Stage 8) and privacy-safe peer benchmarks (Stage 7)."""
from __future__ import annotations

from collections import defaultdict
import math
import statistics
from typing import Any
from uuid import UUID

from sqlalchemy import func, select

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
    cache_key = f"item_analysis:{revision_id}:v1"
    if use_cache:
        cached = await redis_service.get_cache(cache_key)
        if cached is not None:
            return cached

    revision = await db.get(PackageRevision, revision_id)
    if not revision or not revision.payload:
        return None

    questions = revision.payload.get("questions") or []
    sessions = (
        await db.execute(
            select(ExamSession.id, ExamSession.total_score)
            .where(
                ExamSession.revision_id == revision_id,
                ExamSession.status == "finished",
                ExamSession.is_preview.is_(False),
            )
            .order_by(ExamSession.total_score.desc())
        )
    ).all()

    attempts_count = len(sessions)
    session_ids = [row.id for row in sessions]

    # Kelley 27% upper/lower groups for discrimination index when attempts >= 10
    upper_ids: set[UUID] = set()
    lower_ids: set[UUID] = set()
    if attempts_count >= 10:
        group_size = max(1, round(attempts_count * 0.27))
        upper_ids = {row.id for row in sessions[:group_size]}
        lower_ids = {row.id for row in sessions[-group_size:]}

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

    if session_ids:
        resp_rows = (
            await db.execute(
                select(ExamResponse.session_id, ExamResponse.question_id, ExamResponse.option_id)
                .where(ExamResponse.session_id.in_(session_ids))
            )
        ).all()
        for sid, qid_uuid, oid_uuid in resp_rows:
            qid = str(qid_uuid)
            oid = str(oid_uuid)
            if qid not in question_max_map:
                continue
            answered_counts[qid] += 1
            option_counts[qid][oid] += 1
            pts = option_score_map.get((qid, oid), 0)
            points_sum[qid] += pts
            if pts >= question_max_map[qid] and question_max_map[qid] > 0:
                correct_counts[qid] += 1
            if sid in upper_ids:
                upper_points[qid] += pts
            if sid in lower_ids:
                lower_points[qid] += pts

    # 2. Timing & behavioral stats strictly from complete sessions with active_ms > 0
    timing_durations: dict[str, list[int]] = defaultdict(list)
    timing_revisions: dict[str, int] = defaultdict(int)
    timing_doubts: dict[str, int] = defaultdict(int)
    timing_skips: dict[str, int] = defaultdict(int)
    timing_deltas: dict[str, list[int]] = defaultdict(list)
    complete_timing_sessions: set[UUID] = set()

    if session_ids:
        qa_rows = (
            await db.execute(
                select(
                    ExamQuestionAnalytics.session_id,
                    ExamQuestionAnalytics.question_id,
                    ExamQuestionAnalytics.active_ms,
                    ExamQuestionAnalytics.changes,
                    ExamQuestionAnalytics.doubted,
                    ExamQuestionAnalytics.skipped,
                    ExamQuestionAnalytics.delta,
                ).where(
                    ExamQuestionAnalytics.revision_id == revision_id,
                    ExamQuestionAnalytics.is_complete.is_(True),
                    ExamQuestionAnalytics.active_ms > 0,
                    ExamQuestionAnalytics.session_id.in_(session_ids),
                )
            )
        ).all()
        for row in qa_rows:
            complete_timing_sessions.add(row.session_id)
            qid = str(row.question_id)
            timing_durations[qid].append(int(row.active_ms))
            if int(row.changes or 0) > 0:
                timing_revisions[qid] += 1
            if row.doubted:
                timing_doubts[qid] += 1
            if row.skipped:
                timing_skips[qid] += 1
            if row.delta is not None:
                timing_deltas[qid].append(int(row.delta))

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
        if upper_ids and lower_ids and max_pts > 0:
            p_upper = upper_points.get(qid, 0) / (len(upper_ids) * max_pts)
            p_lower = lower_points.get(qid, 0) / (len(lower_ids) * max_pts)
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
            weak_dist = segment in ("TWK", "TIU") and score_val == 0 and attempts_count >= 20 and pct < 5.0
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

        durations = sorted(timing_durations.get(qid, []))
        t_n = len(durations)
        median_ms = int(round(statistics.median(durations))) if t_n else None
        p75_ms = _percentile(durations, 0.75) if t_n else None
        avg_ms = int(round(statistics.mean(durations))) if t_n else None
        revision_rate = round(timing_revisions.get(qid, 0) / t_n, 4) if t_n else None
        doubt_rate = round(timing_doubts.get(qid, 0) / t_n, 4) if t_n else None
        skip_rate = round(timing_skips.get(qid, 0) / t_n, 4) if t_n else None
        deltas = timing_deltas.get(qid, [])
        avg_rev_delta = round(statistics.mean(deltas), 2) if deltas else None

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
        "complete_timing_sessions": len(complete_timing_sessions),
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


async def get_peer_benchmarks(
    db, revision_id: UUID, *, min_sample: int = MIN_PEER_SAMPLE, use_cache: bool = True
) -> dict[str, dict[str, Any]]:
    """Return privacy-safe aggregate peer timing and accuracy per question for Review UI."""
    analysis = await analyze_revision_items(db, revision_id, use_cache=use_cache)
    if not analysis:
        return {}
    benchmarks: dict[str, dict[str, Any]] = {}
    for item in analysis["items"]:
        has_timing = item["timing_sample_size"] >= min_sample and item["median_active_ms"] is not None
        has_accuracy = item["attempts_count"] >= min_sample and item["correct_rate"] is not None
        if not has_timing and not has_accuracy:
            continue
        benchmarks[item["question_id"]] = {
            "median_ms": item["median_active_ms"] if has_timing else None,
            "sample_size": item["timing_sample_size"] if has_timing else 0,
            "correct_rate": item["correct_rate"] if has_accuracy else None,
            "attempts": item["attempts_count"] if has_accuracy else 0,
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
