"""Cross-session behavioral analytics (Stage 6) and personalized practice plan (Stage 9)."""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
import statistics
from typing import Any

from sqlalchemy import func, select

from backend.core.redis_service import redis_service
from backend.models.models import (
    ExamQuestionAnalytics,
    ExamSession,
    ExamSessionAnalytics,
    Package,
)
from backend.services import referrals
from backend.services.exams import access_decision, utc

SEGMENTS = ("TWK", "TIU", "TKP")
SPEED_THRESHOLD_MS = {"TWK": 45_000, "TIU": 65_000, "TKP": 45_000}
MASTERY_THRESHOLD_PCT = 70.0
GUIDE_ROUTES = {
    "TWK": ("/panduan/cara-cepat-twk", "Panduan Cara Cepat TWK"),
    "TIU": ("/panduan/cara-cepat-tiu", "Panduan Cara Cepat TIU"),
    "TKP": ("/panduan/cara-cepat-tkp", "Panduan Cara Cepat TKP"),
}
QUADRANT_LABELS = {
    "mastered": "Cepat & tepat",
    "slow_accurate": "Paham, perlu efisiensi",
    "fast_inaccurate": "Cepat, perlu ketelitian",
    "priority_focus": "Prioritas latihan",
}


def _signed(value: int) -> str:
    if value > 0:
        return f"+{value}"
    if value < 0:
        return f"−{abs(value)}"
    return "0"


def _fmt_sec(ms: int) -> str:
    sec = round(ms / 1000)
    if sec < 60:
        return f"{sec} dtk"
    mins, rem = divmod(sec, 60)
    return f"{mins} mnt {rem} dtk"


async def get_user_behavior_analytics(db, user) -> dict[str, Any]:
    cache_key = f"behavior_analytics:{user.id}:v3"
    # A just-materialized session must be visible even if a previous visit
    # cached an empty or partial chart. Keep one bounded cache key per user.
    latest, pending = (await db.execute(
        select(func.max(ExamSessionAnalytics.materialized_at),
               func.count().filter(ExamSessionAnalytics.materialized_at.is_(None)))
        .join(ExamSession, ExamSession.id == ExamSessionAnalytics.session_id)
        .where(ExamSession.user_id == user.id, ExamSession.status == "finished",
               ExamSession.is_preview.is_(False))
    )).one()
    freshness = {"updated_at": latest.isoformat() if latest else None, "pending": pending}
    cached = await redis_service.get_cache(cache_key)
    if cached is not None and cached.get("freshness") == freshness:
        return cached

    session_rows = (
        await db.execute(
            select(ExamSession, ExamSessionAnalytics.summary, Package.title)
            .join(ExamSessionAnalytics, ExamSessionAnalytics.session_id == ExamSession.id)
            .outerjoin(Package, Package.id == ExamSession.package_id)
            .where(
                ExamSession.user_id == user.id,
                ExamSession.status == "finished",
                ExamSession.is_preview.is_(False),
                ExamSessionAnalytics.summary.is_not(None),
            )
            .order_by(ExamSession.start_time.desc())
            .limit(20)
        )
    ).all()

    if not session_rows:
        empty = {
            "freshness": freshness,
            "sessions_analyzed": 0,
            "complete_sessions": 0,
            "confidence": "none",
            "speed_thresholds_ms": SPEED_THRESHOLD_MS,
            "mastery_threshold_pct": MASTERY_THRESHOLD_PCT,
            "session_trend": [],
            "quadrant_topics": [],
            "revision_summary": {
                "total_changed": 0,
                "improved": 0,
                "worsened": 0,
                "unchanged": 0,
                "gains": 0,
                "losses": 0,
                "net": 0,
                "by_segment": {
                    seg: {"changed": 0, "improved": 0, "worsened": 0, "gains": 0, "losses": 0, "net": 0}
                    for seg in SEGMENTS
                },
                "note": None,
            },
            "skip_summary": {
                "skipped_count": 0,
                "revisited_count": 0,
                "answered_count": 0,
                "revisit_rate_pct": 0.0,
            },
            "profiles": [],
            "recommendations": [],
        }
        await redis_service.set_cache(cache_key, empty, expire=60)
        return empty

    session_ids = [session.id for session, _, _ in session_rows]
    q_rows = (
        await db.scalars(
            select(ExamQuestionAnalytics).where(
                ExamQuestionAnalytics.session_id.in_(session_ids)
            )
        )
    ).all()

    questions_by_session: dict[Any, list[ExamQuestionAnalytics]] = defaultdict(list)
    for qr in q_rows:
        questions_by_session[qr.session_id].append(qr)

    # 1. Chronological trend (up to 10 most recent analyzed sessions)
    session_trend: list[dict[str, Any]] = []
    complete_ids = {session.id for session, summary, _ in session_rows
                    if summary.get("complete") and summary.get("quality", {}).get("usable", True)}
    first_attempts = dict((await db.execute(
        select(ExamSession.package_id, func.min(ExamSession.start_time))
        .where(ExamSession.user_id == user.id, ExamSession.status == "finished",
               ExamSession.is_preview.is_(False))
        .group_by(ExamSession.package_id)
    )).all())
    complete_sessions = len(complete_ids)
    for session, summary, pkg_title in reversed(session_rows[:10]):
        is_complete = session.id in complete_ids
        timed = [q.active_ms for q in questions_by_session[session.id] if q.active_ms > 0]
        q_count = len(timed)
        active_ms = sum(timed)
        elapsed_ms = int(summary.get("elapsed_ms", 0) or 0)
        gains = int(summary.get("gains", 0) or 0)
        losses = int(summary.get("losses", 0) or 0)
        avg_sec = round((active_ms / 1000) / q_count, 1) if q_count else None
        session_trend.append({
            "repeat": bool(session.start_time and first_attempts.get(session.package_id)
                           and utc(session.start_time) > utc(first_attempts[session.package_id])),
            "session_id": str(session.id),
            "package_id": str(session.package_id),
            "package_title": pkg_title or "Paket Latihan",
            "date": session.start_time.isoformat() if session.start_time else None,
            "total_score": int(session.total_score or 0),
            "score_twk": int(session.score_twk or 0),
            "score_tiu": int(session.score_tiu or 0),
            "score_tkp": int(session.score_tkp or 0),
            "is_passed": bool(session.is_passed),
            "active_ms": active_ms,
            "elapsed_ms": elapsed_ms,
            "question_count": q_count,
            "avg_sec_per_question": avg_sec,
            "net_revision_delta": gains - losses,
            "complete": is_complete,
        })

    sessions_analyzed = len(session_rows)
    confidence = "recurring" if complete_sessions >= 3 else "initial" if complete_sessions else "none"

    # 2. Aggregate per (segment, topic) for 4-Quadrant Speed x Mastery matrix
    topic_buckets: dict[tuple[str, str], dict[str, Any]] = defaultdict(
        lambda: {"durations": [], "points": 0, "maximum": 0, "count": 0, "sessions": set()}
    )
    rev_by_seg: dict[str, dict[str, int]] = {
        seg: {"changed": 0, "improved": 0, "worsened": 0, "gains": 0, "losses": 0, "net": 0}
        for seg in SEGMENTS
    }
    total_rev = {"changed": 0, "improved": 0, "worsened": 0, "unchanged": 0, "gains": 0, "losses": 0, "net": 0}
    skipped_count = 0
    revisited_skipped = 0
    answered_skipped = 0
    slow_trap_count = 0
    fast_wrong_count = 0
    total_timed_questions = 0

    evidence = defaultdict(set)
    revision_net = defaultdict(int)
    for qr in q_rows:
        if qr.session_id not in complete_ids or not qr.is_complete or qr.active_ms <= 0:
            continue
        metrics = qr.metrics or {}
        seg = qr.segment or metrics.get("segment") or ""
        topic = (qr.topic or metrics.get("topic") or "Umum").strip() or "Umum"
        max_pts = int(qr.max_points or metrics.get("max_points") or 5)
        pts = int(qr.points or 0)
        active_ms = int(qr.active_ms or 0)

        if seg in SEGMENTS:
            tb = topic_buckets[(seg, topic)]
            tb["sessions"].add(qr.session_id)
            tb["points"] += pts
            tb["maximum"] += max_pts
            tb["count"] += 1
            if active_ms > 0:
                tb["durations"].append(active_ms)
                total_timed_questions += 1

            if active_ms >= 120_000:
                slow_trap_count += 1
                evidence["sering_tertahan"].add(qr.session_id)
            if active_ms > 0 and active_ms <= 20_000:
                is_wrong = pts <= 3 if seg == "TKP" else pts < max_pts
                if is_wrong and metrics.get("final") is not None:
                    fast_wrong_count += 1
                    evidence["cepat_kurang_teliti"].add(qr.session_id)

        delta = qr.delta if qr.delta is not None else metrics.get("delta")
        if delta is not None:
            d = int(delta)
            revision_net[qr.session_id] += d
            total_rev["changed"] += 1
            if d > 0:
                total_rev["improved"] += 1
                total_rev["gains"] += d
            elif d < 0:
                total_rev["worsened"] += 1
                total_rev["losses"] += abs(d)
            else:
                total_rev["unchanged"] += 1
            total_rev["net"] = total_rev["gains"] - total_rev["losses"]
            if seg in rev_by_seg:
                sb = rev_by_seg[seg]
                sb["changed"] += 1
                if d > 0:
                    sb["improved"] += 1
                    sb["gains"] += d
                elif d < 0:
                    sb["worsened"] += 1
                    sb["losses"] += abs(d)
                sb["net"] = sb["gains"] - sb["losses"]

        is_skipped = bool(qr.skipped or metrics.get("skipped"))
        if is_skipped:
            skipped_count += 1
            if int(qr.visits or 0) > 1:
                revisited_skipped += 1
            if metrics.get("final") is not None:
                answered_skipped += 1
                evidence["strategis_skip"].add(qr.session_id)

    quadrant_topics: list[dict[str, Any]] = []
    for (seg, topic), tb in sorted(topic_buckets.items()):
        if not tb["durations"] or tb["maximum"] <= 0:
            continue
        mastery_pct = round(tb["points"] * 100.0 / tb["maximum"], 1)
        median_ms = int(round(statistics.median(tb["durations"])))
        avg_ms = int(round(statistics.mean(tb["durations"])))
        threshold_ms = SPEED_THRESHOLD_MS[seg]
        is_fast = median_ms <= threshold_ms
        is_accurate = mastery_pct >= MASTERY_THRESHOLD_PCT
        if is_accurate and is_fast:
            quadrant = "mastered"
        elif is_accurate and not is_fast:
            quadrant = "slow_accurate"
        elif not is_accurate and is_fast:
            quadrant = "fast_inaccurate"
        else:
            quadrant = "priority_focus"
        quadrant_topics.append({
            "segment": seg,
            "topic": topic,
            "question_count": tb["count"],
            "timed_count": len(tb["durations"]),
            "session_count": len(tb["sessions"]),
            "points": tb["points"],
            "maximum": tb["maximum"],
            "mastery_percentage": mastery_pct,
            "median_ms": median_ms,
            "avg_ms": avg_ms,
            "threshold_ms": threshold_ms,
            "quadrant": quadrant,
            "quadrant_label": QUADRANT_LABELS[quadrant],
        })

    # Revision narrative note across sessions
    rev_note = None
    if total_rev["changed"] > 0:
        best_seg = max(SEGMENTS, key=lambda s: rev_by_seg[s]["net"])
        worst_seg = min(SEGMENTS, key=lambda s: rev_by_seg[s]["net"])
        parts = []
        if rev_by_seg[best_seg]["net"] > 0:
            parts.append(f"revisi {best_seg} menambah {_signed(rev_by_seg[best_seg]['net'])} poin")
        if rev_by_seg[worst_seg]["net"] < 0:
            parts.append(f"revisi {worst_seg} mengurangi {abs(rev_by_seg[worst_seg]['net'])} poin")
        prefix = f"Dalam {complete_sessions} sesi lengkap" if complete_sessions > 1 else "Pada sesi lengkap ini"
        if parts:
            rev_note = f"{prefix}, " + " sedangkan ".join(parts) + "."
        else:
            rev_note = f"{prefix}, total dampak bersih revisi adalah {_signed(total_rev['net'])} poin."

    revisit_rate_pct = round(revisited_skipped * 100.0 / skipped_count, 1) if skipped_count else 0.0

    # 3. Cross-session behavioral profiles
    profiles: list[dict[str, Any]] = []
    for sid, net in revision_net.items():
        if net:
            evidence["review_produktif" if net > 0 else "sering_merevisi_rugi"].add(sid)
    if total_rev["changed"] >= 3 and total_rev["net"] >= 5:
        profiles.append({
            "code": "review_produktif",
            "label": "Review produktif",
            "tone": "positive",
            "detail": f"Perubahan jawaban memberi dampak bersih {_signed(total_rev['net'])} poin ({total_rev['improved']} naik vs {total_rev['worsened']} turun).",
        })
    elif total_rev["changed"] >= 3 and total_rev["net"] <= -5:
        profiles.append({
            "code": "sering_merevisi_rugi",
            "label": "Revisi cenderung mengurangi poin",
            "tone": "warning",
            "detail": f"Dari {total_rev['changed']} revisi, dampak bersihnya {_signed(total_rev['net'])} poin.",
        })

    if skipped_count >= 4 and answered_skipped / skipped_count >= 0.65:
        profiles.append({
            "code": "strategis_skip",
            "label": "Kembali ke soal yang dilewati",
            "tone": "neutral",
            "detail": f"{answered_skipped} dari {skipped_count} soal yang dilewati berhasil dijawab kembali ({revisit_rate_pct}% dikunjungi ulang).",
        })

    if slow_trap_count >= max(3, complete_sessions * 2):
        profiles.append({
            "code": "sering_tertahan",
            "label": "Sering tertahan di sebagian soal",
            "tone": "warning",
            "detail": f"Tercatat {slow_trap_count} soal dengan waktu aktif minimal 2 menit.",
        })

    if total_timed_questions >= 20 and fast_wrong_count / total_timed_questions >= 0.08:
        profiles.append({
            "code": "cepat_kurang_teliti",
            "label": "Jawaban cepat dengan poin rendah",
            "tone": "warning",
            "detail": f"{fast_wrong_count} soal dijawab ≤20 detik tetapi belum mencapai poin optimal.",
        })

    slow_accurate_topics = [t for t in quadrant_topics if t["quadrant"] == "slow_accurate" and t["timed_count"] >= 2]
    if slow_accurate_topics:
        profiles.append({
            "code": "teliti_tapi_lambat",
            "label": "Teliti tetapi lambat",
            "tone": "neutral",
            "detail": f"{len(slow_accurate_topics)} sub-topik berakurasi ≥70% namun median waktunya di atas batas target.",
        })

        topics = {(t["segment"], t["topic"]) for t in slow_accurate_topics}
        for qr in q_rows:
            if (qr.session_id in complete_ids and qr.is_complete and
                    (qr.segment, (qr.topic or "Umum").strip() or "Umum") in topics and
                    qr.active_ms > SPEED_THRESHOLD_MS[qr.segment] and qr.points >= qr.max_points * 0.7):
                evidence["teliti_tapi_lambat"].add(qr.session_id)
    profiles = [p for p in profiles if evidence[p["code"]]]
    for profile in profiles:
        profile["session_count"] = len(evidence[profile["code"]])
        profile["is_recurring"] = profile["session_count"] >= 3

    # Never infer stable habits from missing data.
    recommendations = await _build_personal_recommendations(
        db, user, [t for t in quadrant_topics if t["timed_count"] >= 5 and t["session_count"] >= 2], rev_by_seg
    ) if total_timed_questions else []

    payload = {
        "freshness": freshness,
        "sessions_analyzed": sessions_analyzed,
        "complete_sessions": complete_sessions,
        "confidence": confidence,
        "speed_thresholds_ms": SPEED_THRESHOLD_MS,
        "mastery_threshold_pct": MASTERY_THRESHOLD_PCT,
        "session_trend": session_trend,
        "quadrant_topics": quadrant_topics,
        "revision_summary": {
            "total_changed": total_rev["changed"],
            "improved": total_rev["improved"],
            "worsened": total_rev["worsened"],
            "unchanged": total_rev["unchanged"],
            "gains": total_rev["gains"],
            "losses": total_rev["losses"],
            "net": total_rev["net"],
            "by_segment": rev_by_seg,
            "note": rev_note,
        },
        "skip_summary": {
            "skipped_count": skipped_count,
            "revisited_count": revisited_skipped,
            "answered_count": answered_skipped,
            "revisit_rate_pct": revisit_rate_pct,
        },
        "profiles": profiles,
        "recommendations": recommendations,
    }
    await redis_service.set_cache(cache_key, payload, expire=60)
    return payload


async def _build_personal_recommendations(
    db,
    user,
    quadrant_topics: list[dict[str, Any]],
    rev_by_seg: dict[str, dict[str, int]],
) -> list[dict[str, Any]]:
    recs: list[dict[str, Any]] = []

    # Priority 1: Slow & inaccurate sub-topic (worst mastery first)
    priority_focus = sorted(
        [t for t in quadrant_topics if t["quadrant"] == "priority_focus"],
        key=lambda t: (t["mastery_percentage"], -t["median_ms"]),
    )
    if priority_focus:
        top = priority_focus[0]
        href, cta = GUIDE_ROUTES[top["segment"]]
        recs.append({
            "kind": "priority_focus",
            "badge": f"Prioritas · {top['segment']}",
            "title": f"Perkuat konsep & kecepatan: {top['topic']}",
            "reason": (
                f"Perolehan poin {top['mastery_percentage']}% dengan median waktu "
                f"{_fmt_sec(top['median_ms'])} (target ≤{_fmt_sec(top['threshold_ms'])})."
            ),
            "action_label": cta,
            "href": href,
        })

    # Priority 2: Accurate but slow (needs speed drills!)
    slow_acc = sorted(
        [t for t in quadrant_topics if t["quadrant"] == "slow_accurate"],
        key=lambda t: -t["median_ms"],
    )
    if slow_acc:
        top = slow_acc[0]
        href, cta = GUIDE_ROUTES[top["segment"]]
        recs.append({
            "kind": "speed_drill",
            "badge": f"Efisiensi · {top['segment']}",
            "title": f"Latih cara cepat pada {top['topic']}",
            "reason": (
                f"Penguasaan sudah kuat ({top['mastery_percentage']}% poin), namun median waktu "
                f"{_fmt_sec(top['median_ms'])} masih di atas target ≤{_fmt_sec(top['threshold_ms'])}."
            ),
            "action_label": cta,
            "href": href,
        })

    # Priority 3: Fast but inaccurate (carelessness / distractors)
    fast_bad = sorted(
        [t for t in quadrant_topics if t["quadrant"] == "fast_inaccurate"],
        key=lambda t: t["mastery_percentage"],
    )
    if fast_bad:
        top = fast_bad[0]
        href = "/panduan/latihan-twk" if top["segment"] == "TWK" else GUIDE_ROUTES[top["segment"]][0]
        cta = "Latihan Terarah TWK" if top["segment"] == "TWK" else GUIDE_ROUTES[top["segment"]][1]
        recs.append({
            "kind": "accuracy_check",
            "badge": f"Ketelitian · {top['segment']}",
            "title": f"Kurangi kesalahan cepat di {top['topic']}",
            "reason": (
                f"Dijawab cepat (median {_fmt_sec(top['median_ms'])}), tetapi perolehan poin "
                f"baru {top['mastery_percentage']}%. Cek kembali kata kunci pengecoh."
            ),
            "action_label": cta,
            "href": href,
        })

    # Priority 4: Recurring negative revision habit
    worst_rev = min(SEGMENTS, key=lambda s: rev_by_seg[s]["net"])
    if rev_by_seg[worst_rev]["net"] <= -5 and rev_by_seg[worst_rev]["changed"] >= 3:
        rb = rev_by_seg[worst_rev]
        href, cta = GUIDE_ROUTES[worst_rev]
        recs.append({
            "kind": "revision_discipline",
            "badge": f"Strategi · {worst_rev}",
            "title": f"Tahan revisi impulsif pada {worst_rev}",
            "reason": (
                f"Revisi {worst_rev} lintas sesi berdampak {_signed(rb['net'])} poin "
                f"({rb['worsened']} kali merugikan dari {rb['changed']} revisi)."
            ),
            "action_label": cta,
            "href": href,
        })

    # Priority 5: Recommend an accessible catalog package (prefer unattempted, else lowest-scoring repeatable)
    now = datetime.now(timezone.utc)
    packages = (
        await db.scalars(
            select(Package)
            .where(Package.is_published.is_(True), Package.is_active.is_(True))
            .order_by(Package.is_premium.asc(), Package.title.asc())
        )
    ).all()
    if packages:
        unlocks = await referrals.unlocked_package_ids(db, user.id)
        accessible = [
            pkg for pkg in packages
            if access_decision(pkg, user, now, unlocks)["has_access"]
        ]
        # History includes older sessions without telemetry and attempts
        # outside the 20-session chart window. Weekly attempts cannot repeat.
        history = (await db.execute(
            select(ExamSession.package_id, ExamSession.status, func.max(ExamSession.total_score))
            .where(ExamSession.user_id == user.id, ExamSession.is_preview.is_(False),
                   ExamSession.status.in_(("ongoing", "processing", "finished")))
            .group_by(ExamSession.package_id, ExamSession.status)
        )).all()
        attempted_scores = {pid: score for pid, status, score in history if status == "finished"}
        in_progress = {pid for pid, status, _ in history if status != "finished"}
        accessible = [pkg for pkg in accessible if pkg.id not in in_progress]
        unattempted = [pkg for pkg in accessible if pkg.id not in attempted_scores]
        if unattempted:
            target_pkg = unattempted[0]
            recs.append({
                "kind": "next_package",
                "badge": "Latihan Berikutnya",
                "title": f"Uji strategi barumu di {target_pkg.title}",
                "reason": "Paket ini belum pernah kamu kerjakan dan siap dipakai untuk menguji perbaikan manajemen waktumu.",
                "action_label": "Buka paket soal",
                "href": f"/catalog/{target_pkg.id}",
            })
        else:
            repeatable = [pkg for pkg in accessible if not pkg.is_weekly and pkg.id in attempted_scores]
            if repeatable:
                target_pkg = min(repeatable, key=lambda p: attempted_scores[p.id])
                recs.append({
                    "kind": "repeat_package",
                    "badge": "Latihan Ulang",
                    "title": f"Ulangi {target_pkg.title}",
                    "reason": (
                        f"Skor terbaikmu di paket ini masih {attempted_scores[target_pkg.id]}/550. "
                        "Kerjakan ulang untuk mengukur kenaikan kecepatan dan ketepatan."
                    ),
                    "action_label": "Buka paket soal",
                    "href": f"/catalog/{target_pkg.id}",
                })

    if len(recs) > 4 and recs[-1]["kind"] in {"next_package", "repeat_package"}:
        return [*recs[:3], recs[-1]]
    return recs[:4]
