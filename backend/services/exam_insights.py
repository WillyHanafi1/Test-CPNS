"""Deterministic rule-based strategy evaluation for a single exam session (Stage 5)."""
from __future__ import annotations

from typing import Any

SEGMENTS = ("TWK", "TIU", "TKP")
GUIDE_LINKS = {
    "TWK": "/panduan/cara-cepat-twk",
    "TIU": "/panduan/cara-cepat-tiu",
    "TKP": "/panduan/cara-cepat-tkp",
}
SLOW_THRESHOLDS_MS = {"TWK": 75_000, "TIU": 110_000, "TKP": 75_000}


def _fmt_duration(ms: int) -> str:
    if ms <= 0:
        return "0 dtk"
    if ms < 1000:
        return "<1 dtk"
    seconds = round(ms / 1000)
    if seconds < 60:
        return f"{seconds} dtk"
    minutes, rem = divmod(seconds, 60)
    return f"{minutes} mnt {rem} dtk"


def _signed(value: int) -> str:
    if value > 0:
        return f"+{value}"
    if value < 0:
        return f"−{abs(value)}"
    return "0"


def _is_wrong_or_suboptimal(item: dict[str, Any]) -> bool:
    segment = item.get("segment")
    points = int(item.get("points", 0) or 0)
    max_points = int(item.get("max_points", 5) or 5)
    if segment == "TKP":
        return points <= 3
    return points < max_points


def build_session_insights(summary: dict[str, Any], questions: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Compute transparent, deterministic strategy insights from a session's activity summary."""
    q_list = list(questions.values())

    # 1. Time sunk on wrong / suboptimal / blank questions per segment
    time_by_segment: dict[str, dict[str, int]] = {
        seg: {
            "total_ms": 0,
            "wrong_count": 0,
            "wrong_ms": 0,
            "blank_count": 0,
            "blank_ms": 0,
            "slow_wrong_count": 0,
            "fast_wrong_count": 0,
        }
        for seg in SEGMENTS
    }
    slow_questions = []
    fast_wrong_questions = []
    for item in q_list:
        seg = item.get("segment")
        if seg not in time_by_segment:
            continue
        bucket = time_by_segment[seg]
        active_ms = int(item.get("active_ms", 0) or 0)
        bucket["total_ms"] += active_ms
        final = item.get("final")
        if final is None:
            bucket["blank_count"] += 1
            bucket["blank_ms"] += active_ms
        elif _is_wrong_or_suboptimal(item):
            bucket["wrong_count"] += 1
            bucket["wrong_ms"] += active_ms
            if active_ms >= SLOW_THRESHOLDS_MS[seg]:
                bucket["slow_wrong_count"] += 1
            if 0 < active_ms <= 20_000:
                bucket["fast_wrong_count"] += 1
                fast_wrong_questions.append(item)
        if active_ms >= 120_000:
            slow_questions.append(item)

    # 2. Pace & acceleration comparison (navigation speed vs first-answer completion speed)
    buckets = summary.get("buckets") or []
    full_buckets = [b for b in buckets if (b.get("end_ms", 0) - b.get("start_ms", 0)) == 600_000]
    pace: dict[str, Any] = {
        "has_comparison": False,
        "nav_start_rpm": None,
        "nav_end_rpm": None,
        "nav_delta_rpm": None,
        "nav_pct_change": None,
        "answer_start_rpm": None,
        "answer_end_rpm": None,
        "answer_delta_rpm": None,
        "answer_pct_change": None,
        "pattern": "insufficient",
    }
    if len(full_buckets) >= 2:
        earlier = full_buckets[:-1] if len(full_buckets) >= 3 else [full_buckets[0]]
        last = full_buckets[-1]
        nav_start = sum(b["moves"] for b in earlier) / (len(earlier) * 10.0)
        nav_end = last["moves"] / 10.0
        ans_start = sum(b["first_answers"] for b in earlier) / (len(earlier) * 10.0)
        ans_end = last["first_answers"] / 10.0
        nav_delta = round(nav_end - nav_start, 2)
        ans_delta = round(ans_end - ans_start, 2)
        nav_pct = round(((nav_end - nav_start) / nav_start) * 100) if nav_start > 0 else None
        ans_pct = round(((ans_end - ans_start) / ans_start) * 100) if ans_start > 0 else None

        if nav_pct is not None and nav_pct >= 35 and ans_delta < 0:
            pattern = "late_rush_review"
        elif nav_pct is not None and nav_pct >= 35:
            pattern = "late_acceleration"
        elif nav_pct is not None and nav_pct <= -25:
            pattern = "slowdown"
        else:
            pattern = "steady"

        pace = {
            "has_comparison": True,
            "nav_start_rpm": round(nav_start, 2),
            "nav_end_rpm": round(nav_end, 2),
            "nav_delta_rpm": nav_delta,
            "nav_pct_change": nav_pct,
            "answer_start_rpm": round(ans_start, 2),
            "answer_end_rpm": round(ans_end, 2),
            "answer_delta_rpm": ans_delta,
            "answer_pct_change": ans_pct,
            "pattern": pattern,
        }

    # 3. Revision breakdown by segment & context
    rev_by_segment: dict[str, dict[str, int]] = {
        seg: {"changed": 0, "improved": 0, "worsened": 0, "unchanged": 0, "gains": 0, "losses": 0, "net": 0}
        for seg in SEGMENTS
    }
    rev_on_revisit = {"count": 0, "improved": 0, "worsened": 0, "net": 0}
    rev_immediate = {"count": 0, "improved": 0, "worsened": 0, "net": 0}
    rev_on_doubted = {"count": 0, "improved": 0, "worsened": 0, "net": 0}

    rev_last_ten = {"count": 0, "improved": 0, "worsened": 0, "net": 0}
    elapsed_ms = int(summary.get("elapsed_ms") or 0)
    total_scored_revisions = 0
    total_improved = 0
    total_worsened = 0
    total_unchanged = 0
    total_gains = 0
    total_losses = 0

    for item in q_list:
        delta = item.get("delta")
        if delta is None:
            continue
        delta_int = int(delta)
        total_scored_revisions += 1
        if delta_int > 0:
            total_improved += 1
            total_gains += delta_int
        elif delta_int < 0:
            total_worsened += 1
            total_losses += abs(delta_int)
        else:
            total_unchanged += 1

        seg = item.get("segment")
        if seg in rev_by_segment:
            sb = rev_by_segment[seg]
            sb["changed"] += 1
            if delta_int > 0:
                sb["improved"] += 1
                sb["gains"] += delta_int
            elif delta_int < 0:
                sb["worsened"] += 1
                sb["losses"] += abs(delta_int)
            else:
                sb["unchanged"] += 1
            sb["net"] = sb["gains"] - sb["losses"]

        # A later read-only visit does not change the context of a revision.
        # Do not guess the context for historical rows with no timestamps.
        contexts = []
        visit = item.get("last_change_visit")
        if visit is not None:
            contexts.append(rev_on_revisit if visit > 1 else rev_immediate)
        change_ms = item.get("last_change_ms")
        if elapsed_ms >= 600_000 and change_ms is not None and change_ms >= elapsed_ms - 600_000:
            contexts.append(rev_last_ten)
        if item.get("doubted"):
            contexts.append(rev_on_doubted)
        for ctx in contexts:
            ctx["count"] += 1
            ctx["net"] += delta_int
            ctx["improved"] += int(delta_int > 0)
            ctx["worsened"] += int(delta_int < 0)

    net_revision = total_gains - total_losses

    # 4. Skip & return effectiveness
    skipped_items = [q for q in q_list if q.get("skipped")]
    skipped_count = len(skipped_items)
    revisited_skipped = sum(1 for q in skipped_items if int(q.get("visits", 0) or 0) > 1)
    answered_skipped = sum(1 for q in skipped_items if q.get("final") is not None)
    optimal_skipped = sum(
        1 for q in skipped_items
        if int(q.get("points", 0) or 0) >= int(q.get("max_points", 5) or 5)
    )
    skip_strategy = {
        "skipped_count": skipped_count,
        "revisited_count": revisited_skipped,
        "answered_count": answered_skipped,
        "optimal_count": optimal_skipped,
        "unrevisited_count": max(0, skipped_count - revisited_skipped),
    }

    # 5. Session traits (transparently framed as single-session observations)
    traits: list[dict[str, str]] = []
    if total_scored_revisions >= 2 and net_revision >= 5:
        traits.append({
            "code": "revisi_produktif",
            "label": "Revisi produktif",
            "tone": "positive",
            "evidence": f"Revisi menambah {_signed(net_revision)} poin bersih dari {total_scored_revisions} soal.",
        })
    elif total_scored_revisions >= 2 and net_revision <= -5:
        traits.append({
            "code": "revisi_merugikan",
            "label": "Revisi mengurangi poin",
            "tone": "warning",
            "evidence": f"Revisi berdampak {_signed(net_revision)} poin bersih ({total_worsened} soal berkurang poin).",
        })

    active_total = int(summary.get("active_ms", 0) or 0)
    top5_ms = sum(sorted((int(q.get("active_ms", 0) or 0) for q in q_list), reverse=True)[:5])
    if len(slow_questions) >= 3 or (len(q_list) >= 20 and active_total > 0 and top5_ms / active_total >= 0.25):
        traits.append({
            "code": "sering_tertahan",
            "label": "Tertahan di sebagian soal",
            "tone": "warning",
            "evidence": (
                f"{len(slow_questions)} soal menyita lebih dari 2 menit."
                if len(slow_questions) >= 3
                else f"Lima soal terlama menyerap {round(top5_ms * 100 / active_total)}% waktu aktif."
            ),
        })

    if pace["pattern"] in ("late_rush_review", "late_acceleration"):
        pct_text = f"{pace['nav_pct_change']}%" if pace["nav_pct_change"] is not None else "tajam"
        traits.append({
            "code": "lonjakan_navigasi_akhir",
            "label": "Navigasi meningkat di akhir",
            "tone": "neutral" if pace["pattern"] == "late_acceleration" else "warning",
            "evidence": f"Laju perpindahan soal naik {pct_text} pada interval 10 menit penuh terakhir.",
        })

    if skipped_count >= 3 and answered_skipped / skipped_count >= 0.65:
        traits.append({
            "code": "strategis_melewati",
            "label": "Strategis melewati soal",
            "tone": "positive",
            "evidence": f"{answered_skipped} dari {skipped_count} soal yang dilewati berhasil dijawab kembali.",
        })

    if len(fast_wrong_questions) >= 3:
        traits.append({
            "code": "cepat_kurang_teliti",
            "label": "Jawaban cepat dengan poin rendah",
            "tone": "warning",
            "evidence": f"{len(fast_wrong_questions)} soal dijawab ≤20 detik namun belum meraih poin optimal.",
        })

    if not traits and pace["pattern"] == "steady" and pace["nav_pct_change"] is not None:
        traits.append({
            "code": "ritme_stabil",
            "label": "Ritme stabil",
            "tone": "positive",
            "evidence": "Laju perpindahan soal terjaga konsisten sepanjang sesi.",
        })

    # 6. Concise, data-grounded narrative highlights
    highlights: list[str] = []
    worst_seg = max(SEGMENTS, key=lambda s: time_by_segment[s]["wrong_ms"])
    worst_data = time_by_segment[worst_seg]
    if worst_data["wrong_count"] > 0 and worst_data["wrong_ms"] >= 30_000:
        label = "belum optimal (≤3 poin)" if worst_seg == "TKP" else "berakhir salah"
        highlights.append(
            f"Kamu menghabiskan {_fmt_duration(worst_data['wrong_ms'])} untuk "
            f"{worst_data['wrong_count']} soal {worst_seg} yang {label}."
        )

    if pace["has_comparison"] and pace["nav_pct_change"] is not None:
        if pace["pattern"] == "late_rush_review":
            highlights.append(
                f"Pada 10 menit penuh terakhir, laju perpindahan soal naik {pace['nav_pct_change']}%, "
                f"tetapi laju jawaban baru justru turun dari {pace['answer_start_rpm']:.1f} menjadi "
                f"{pace['answer_end_rpm']:.1f} soal/menit."
            )
        elif abs(pace["nav_pct_change"]) >= 20:
            arah = "meningkat" if pace["nav_pct_change"] > 0 else "melambat"
            highlights.append(
                f"Menjelang akhir sesi, laju perpindahan soal {arah} {abs(pace['nav_pct_change'])}% "
                f"(dari {pace['nav_start_rpm']:.1f} menjadi {pace['nav_end_rpm']:.1f} kali/menit)."
            )

    if total_scored_revisions > 0:
        highlights.append(
            f"Dari {total_scored_revisions} jawaban yang direvisi, {total_improved} bertambah poin "
            f"dan {total_worsened} berkurang poin. Dampak bersih revisimu {_signed(net_revision)} poin."
        )

    if skipped_count >= 2:
        highlights.append(
            f"Kamu sempat melewati {skipped_count} soal: {revisited_skipped} dikunjungi ulang, "
            f"{answered_skipped} akhirnya dijawab ({optimal_skipped} meraih poin maksimal)."
        )

    # 7. Concrete next-practice priorities (max 3)
    priorities: list[dict[str, str]] = []
    if worst_data["wrong_count"] >= 2 and worst_data["wrong_ms"] >= 60_000:
        limit_hint = "90 detik" if worst_seg == "TIU" else "60 detik"
        priorities.append({
            "title": f"Kelola batas waktu pada {worst_seg}",
            "detail": (
                f"{worst_data['wrong_count']} soal {worst_seg} menyita {_fmt_duration(worst_data['wrong_ms'])} "
                f"tanpa poin optimal. Coba tandai ragu dan lewati jika melewati {limit_hint} pada latihan berikutnya."
            ),
            "segment": worst_seg,
            "href": GUIDE_LINKS[worst_seg],
        })

    worst_rev_seg = min(SEGMENTS, key=lambda s: rev_by_segment[s]["net"])
    if rev_by_segment[worst_rev_seg]["net"] < 0 and rev_by_segment[worst_rev_seg]["changed"] >= 2:
        rb = rev_by_segment[worst_rev_seg]
        priorities.append({
            "title": f"Perketat revisi jawaban {worst_rev_seg}",
            "detail": (
                f"Revisi {worst_rev_seg} berdampak {_signed(rb['net'])} poin "
                f"({rb['worsened']} soal berkurang dari {rb['changed']} revisi). "
                f"Ubah jawaban hanya jika menemukan kesalahan hitung atau kata kunci yang jelas."
            ),
            "segment": worst_rev_seg,
            "href": GUIDE_LINKS[worst_rev_seg],
        })

    if len(fast_wrong_questions) >= 3:
        fast_seg = max(SEGMENTS, key=lambda s: time_by_segment[s]["fast_wrong_count"])
        priorities.append({
            "title": f"Tambah ketelitian baca di {fast_seg}",
            "detail": (
                f"{len(fast_wrong_questions)} soal dijawab dalam ≤20 detik tetapi belum optimal. "
                f"Luangkan 5–10 detik ekstra untuk memeriksa kata kunci negatif/pengecoh sebelum memilih."
            ),
            "segment": fast_seg,
            "href": GUIDE_LINKS[fast_seg],
        })

    if not priorities and skipped_count >= 3 and skip_strategy["unrevisited_count"] >= 2:
        priorities.append({
            "title": "Sisakan waktu khusus untuk soal yang dilewati",
            "detail": (
                f"{skip_strategy['unrevisited_count']} dari {skipped_count} soal yang dilewati "
                f"belum sempat dibuka ulang. Targetkan menyisakan 10–15 menit akhir untuk menyisir soal ragu."
            ),
            "segment": "ALL",
            "href": "/tips",
        })

    return {
        "version": 1,
        "time_by_segment": time_by_segment,
        "pace": pace,
        "revisions": {
            "total": total_scored_revisions,
            "improved": total_improved,
            "worsened": total_worsened,
            "unchanged": total_unchanged,
            "gains": total_gains,
            "losses": total_losses,
            "net": net_revision,
            "by_segment": rev_by_segment,
            "on_revisit": rev_on_revisit,
            "immediate": rev_immediate,
            "on_doubted": rev_on_doubted,
            "last_ten_minutes": rev_last_ten,
        },
        "skip_strategy": skip_strategy,
        "traits": traits if summary.get("complete") else [],
        "highlights": highlights if summary.get("complete") else [],
        "priorities": priorities[:3] if summary.get("complete") else [],
    }
