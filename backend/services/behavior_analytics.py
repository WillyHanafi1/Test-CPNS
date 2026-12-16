"""Cross-session behavioral analytics (Stage 6) and personalized practice plan (Stage 9)."""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
import statistics
from typing import Any

from sqlalchemy import select

from backend.core.redis_service import redis_service
from backend.models.models import (
    ExamQuestionAnalytics,
    ExamSession,
    ExamSessionAnalytics,
    Package,
)
from backend.services import exam_activity, referrals
from backend.services.exams import access_decision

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
    cache_key = f"behavior_analytics:{user.id}:v1"
    cached = await redis_service.get_cache(cache_key)
    if cached is not None:
        return cached

    # Ensure recent finished sessions for this participant are materialized.
    await exam_activity.materialize_pending_analytics(
        db, limit=5, user_id=user.id, include_grace_window=True
    )

    session_rows = (
        await db.execute(
            select(ExamSession, ExamSessionAnalytics, Package.title)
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
    complete_sessions = 0
    for session, analytics, pkg_title in reversed(session_rows[:10]):
        summary = analytics.summary or {}
        is_complete = bool(summary.get("complete", False))
        if is_complete:
            complete_sessions += 1
        q_count = len(questions_by_session.get(session.id, []))
        active_ms = int(summary.get("active_ms", 0) or 0)
        elapsed_ms = int(summary.get("elapsed_ms", 0) or 0)
        gains = int(summary.get("gains", 0) or 0)
        losses = int(summary.get("losses", 0) or 0)
        avg_sec = round((active_ms / 1000) / q_count, 1) if q_count else 0.0
        session_trend.append({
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

    # Count complete across all up to 20 analyzed sessions
    complete_sessions = sum(
        1 for _, analytics, _ in session_rows if bool((analytics.summary or {}).get("complete", False))
    )
    sessions_analyzed = len(session_rows)
    confidence = "recurring" if sessions_analyzed >= 3 else "initial"

    # 2. Aggregate per (segment, topic) for 4-Quadrant Speed x Mastery matrix
    topic_buckets: dict[tuple[str, str], dict[str, Any]] = defaultdict(
        lambda: {"durations": [], "points": 0, "maximum": 0, "count": 0}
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

    for qr in q_rows:
        metrics = qr.metrics or {}
        seg = qr.segment or metrics.get("segment") or ""
        topic = (qr.topic or metrics.get("topic") or "Umum").strip() or "Umum"
        max_pts = int(qr.max_points or metrics.get("max_points") or 5)
        pts = int(qr.points or 0)
        active_ms = int(qr.active_ms or 0)

        if seg in SEGMENTS:
            tb = topic_buckets[(seg, topic)]
            tb["points"] += pts
            tb["maximum"] += max_pts
            tb["count"] += 1
            if active_ms > 0:
                tb["durations"].append(active_ms)
                total_timed_questions += 1

            if active_ms >= 120_000:
                slow_trap_count += 1
            if active_ms > 0 and active_ms <= 20_000:
                is_wrong = pts <= 3 if seg == "TKP" else pts < max_pts
                if is_wrong and metrics.get("final") is not None:
                    fast_wrong_count += 1

        delta = qr.delta if qr.delta is not None else metrics.get("delta")
        if delta is not None:
            d = int(delta)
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
        prefix = f"Dalam {sessions_analyzed} tryout teranalisis" if sessions_analyzed > 1 else "Pada tryout teranalisis"
        if parts:
            rev_note = f"{prefix}, " + " sedangkan ".join(parts) + "."
        else:
            rev_note = f"{prefix}, total dampak bersih revisi adalah {_signed(total_rev['net'])} poin."

    revisit_rate_pct = round(revisited_skipped * 100.0 / skipped_count, 1) if skipped_count else 0.0

    # 3. Cross-session behavioral profiles
    profiles: list[dict[str, Any]] = []
    is_recurring = confidence == "recurring"
    if total_rev["changed"] >= 3 and total_rev["net"] >= 5:
        profiles.append({
            "code": "review_produktif",
            "label": "Review produktif",
            "tone": "positive",
            "is_recurring": is_recurring,
            "detail": f"Perubahan jawaban memberi dampak bersih {_signed(total_rev['net'])} poin ({total_rev['improved']} naik vs {total_rev['worsened']} turun).",
        })
    elif total_rev["changed"] >= 3 and total_rev["net"] <= -5:
        profiles.append({
            "code": "sering_merevisi_rugi",
            "label": "Revisi cenderung mengurangi poin",
            "tone": "warning",
            "is_recurring": is_recurring,
            "detail": f"Dari {total_rev['changed']} revisi, dampak bersihnya {_signed(total_rev['net'])} poin.",
        })

    if skipped_count >= 4 and answered_skipped / skipped_count >= 0.65:
        profiles.append({
            "code": "strategis_skip",
            "label": "Strategis melewati soal",
            "tone": "positive",
            "is_recurring": is_recurring,
            "detail": f"{answered_skipped} dari {skipped_count} soal yang dilewati berhasil dijawab kembali ({revisit_rate_pct}% dikunjungi ulang).",
        })

    if slow_trap_count >= max(3, sessions_analyzed * 2):
        profiles.append({
            "code": "sering_tertahan",
            "label": "Sering tertahan di sebagian soal",
            "tone": "warning",
            "is_recurring": is_recurring,
            "detail": f"Tercatat {slow_trap_count} kali durasi >2 menit pada satu soal lintas sesi.",
        })

    if total_timed_questions >= 20 and fast_wrong_count / total_timed_questions >= 0.08:
        profiles.append({
            "code": "cepat_kurang_teliti",
            "label": "Cepat dengan kesalahan baca",
            "tone": "warning",
            "is_recurring": is_recurring,
            "detail": f"{fast_wrong_count} soal dijawab ≤20 detik tetapi belum mencapai poin optimal.",
        })

    slow_accurate_topics = [t for t in quadrant_topics if t["quadrant"] == "slow_accurate" and t["timed_count"] >= 2]
    if slow_accurate_topics and not any(p["code"] == "cepat_kurang_teliti" for p in profiles):
        profiles.append({
            "code": "teliti_tapi_lambat",
            "label": "Teliti tetapi lambat",
            "tone": "neutral",
            "is_recurring": is_recurring,
            "detail": f"{len(slow_accurate_topics)} sub-topik berakurasi ≥70% namun median waktunya di atas batas target.",
        })

    if not profiles:
        profiles.append({
            "code": "stabil",
            "label": "Pola pengerjaan stabil",
            "tone": "positive",
            "is_recurring": is_recurring,
            "detail": "Kecepatan dan ketepatan terjaga seimbang pada sesi yang telah dianalisis.",
        })

    # 4. Stage 9: Personalized Practice Recommendations (grounded in quadrants + catalog)
    recommendations = await _build_personal_recommendations(
        db, user, quadrant_topics, rev_by_seg, session_rows
    )

    payload = {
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
    session_rows: list[Any],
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
            .limit(40)
        )
    ).all()
    if packages:
        unlocks = await referrals.unlocked_package_ids(db, user.id)
        accessible = [
            pkg for pkg in packages
            if access_decision(pkg, user, now, unlocks)["has_access"]
        ]
        attempted_scores: dict[Any, int] = {}
        for session, _, _ in session_rows:
            prev = attempted_scores.get(session.package_id)
            score_val = int(session.total_score or 0)
            if prev is None or score_val > prev:
                attempted_scores[session.package_id] = score_val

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

    return recs[:4]
