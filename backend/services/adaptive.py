"""Practice with a dedicated item bank. No package keys or leaderboard writes."""

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re

from fastapi import HTTPException
from sqlalchemy import select

from backend.models.models import ExamSession, ExamStudy, PackageRevision
from backend.services.exam_evaluation import finished_attempt, question_outcomes

DAILY_SIZE = 3
WIB = timezone(timedelta(hours=7))
BANK_PATH = Path(__file__).resolve().parents[1] / "learning_bank"


def today():
    return datetime.now(WIB).date()


@lru_cache(maxsize=1)
def bank():
    items = {}
    for segment in ("TWK", "TIU", "TKP"):
        path = BANK_PATH / f"{segment.lower()}-adaptive.json"
        for q in json.loads(path.read_text(encoding="utf-8")):
            if q["id"] in items:
                raise ValueError("Duplicate practice ID")
            items[q["id"]] = {**q, "segment": segment}
    return items


# Conservative aliases. Unknown tags fall back to the same segment, explicitly.
ALIASES = {
    "TWK": {
        "Nasionalisme": ("nasionalisme", "cinta tanah air", "identitas nasional"),
        "Integritas": ("integritas", "antikorupsi", "anti korupsi"),
        "Bela Negara": ("bela negara", "pertahanan"),
        "Empat Konsensus Kebangsaan": (
            "pancasila",
            "konsensus",
            "pilar",
            "uud",
            "nkri",
            "bhinneka",
            "konstitusi",
        ),
        "Bahasa Indonesia": ("bahasa", "kalimat", "ejaan", "paragraf", "bacaan"),
        "Evaluasi Argumen": ("argumen", "penalaran kritis"),
    },
    "TIU": {
        "Ketidaksamaan Gambar": ("ketidaksamaan", "berbeda", "odd one"),
        "Penalaran Matriks": ("matriks", "matrix"),
        "Analogi Gambar": ("analogi gambar", "analogi figural", "figural analogi"),
        "Serial Gambar": ("serial", "seri gambar", "deret gambar", "figural"),
        "Analogi Verbal": ("analogi", "padanan"),
        "Silogisme": ("silogisme", "silogistik", "deduktif"),
        "Penalaran Induktif": ("induktif",),
        "Penalaran Analitis": ("analitis", "analitik", "logika", "analisis"),
        "Deret Angka": ("deret", "barisan", "pola bilangan"),
        "Perbandingan Kuantitatif": ("perbandingan", "kuantitatif", "rasio"),
        "Soal Cerita": ("cerita", "jarak", "kecepatan"),
        "Berhitung": ("hitung", "aritmetika", "aritmatika", "pecahan", "numerik"),
    },
    "TKP": {
        "Pelayanan Publik": ("pelayanan", "layanan publik"),
        "Jejaring Kerja": ("jejaring", "kolaborasi", "kerja sama"),
        "Sosial Budaya": ("sosial", "sosio", "budaya", "keberagaman"),
        "Adaptasi terhadap Perkembangan TIK": ("teknologi", "digital", "tik"),
        "Profesionalisme": ("profesional", "profesionalisme"),
        "Anti Radikalisme": ("radikal", "radikalisme", "antiradikalisme"),
    },
}


def canonical(segment, label):
    normalized = " ".join(re.findall(r"[a-z0-9]+", (label or "").lower()))
    for name, aliases in ALIASES.get(segment, {}).items():
        if normalized == name.lower() or any(
            (x in normalized.split() if len(x) <= 3 else x in normalized)
            for x in aliases
        ):
            return name
    return None


async def focus_for(db, user_id, source=None, profile="package"):
    """The official attempt is read only when showing or starting a set."""
    if source:
        session = await finished_attempt(db, source, user_id)
        if session.is_preview:
            raise HTTPException(403, "Pratinjau tidak masuk rencana belajar.")
    else:
        session = await db.scalar(
            select(ExamSession)
            .where(
                ExamSession.user_id == user_id,
                ExamSession.status == "finished",
                ExamSession.is_preview.is_(False),
            )
            .order_by(ExamSession.start_time.desc(), ExamSession.id.desc())
            .limit(1)
        )
    if session is None:
        return {
            "source": None,
            "segment": None,
            "topic": None,
            "goal": None,
            "pending": 0,
            "deficit": 0,
        }

    study = await db.get(ExamStudy, session.id)
    entries = study.entries if study else {}
    goal = study.goal if study else None
    revision = (
        await db.get(PackageRevision, session.revision_id)
        if session.revision_id
        else None
    )
    # A legacy attempt has no reliable package threshold. Its point gaps are
    # still useful, but only an explicit alternative can set a benchmark.
    grades = (revision.payload.get("passing_grades") or {}) if revision else {}
    # An alternative benchmark changes recommendations only, never the grade.
    alternatives = {
        "general-2026": {"TWK": 65, "TIU": 80, "TKP": 166},
        "311-85-2026": {"TIU": 85},
        "286-60-2026": {"TIU": 60},
        "relative-2026": {},
    }
    grades = alternatives.get(profile, grades)
    total_threshold = {"311-85-2026": 311, "286-60-2026": 286}.get(profile)
    scores = {
        "TIU": session.score_tiu,
        "TWK": session.score_twk,
        "TKP": session.score_tkp,
    }
    pending = 0
    gaps = defaultdict(int)
    totals = defaultdict(int)
    maxima = defaultdict(int)
    for q in await question_outcomes(db, session):
        seg = q["segment"]
        maxima[(seg, q["topic"])] += q["max_points"]
        gap = q["max_points"] - (q["points"] or 0)
        entry = entries.get(q["id"], {})
        if (gap > 0 or entry.get("saved")) and not entry.get("understood"):
            pending += 1
        if gap > 0 and seg in scores:
            key = (seg, q["topic"])
            gaps[key] += gap
            totals[seg] += gap

    segment = None
    topic = None
    if totals:
        # With no unmet threshold, focus on the largest recoverable topic gap.
        largest = {
            s: max(v for (category, _), v in gaps.items() if category == s)
            for s in totals
        }
        segment = max(
            totals,
            key=lambda s: (
                max(0, grades.get(s, 0) - scores[s]),
                bool(goal and goal["segment"] == s and scores[s] < goal["target"]),
                totals[s] if scores[s] < grades.get(s, 0) else largest[s],
            ),
        )
        topic = max(
            (t for s, t in gaps if s == segment),
            key=lambda t: (gaps[segment, t], gaps[segment, t] / maxima[segment, t]),
        )
    return {
        "source": str(session.id),
        "segment": segment,
        "topic": topic,
        "goal": goal,
        "pending": pending,
        "profile": profile if grades or profile != "package" else None,
        "total_gap": max(0, total_threshold - session.total_score)
        if total_threshold
        else 0,
        "deficit": max(0, grades.get(segment, 0) - scores.get(segment, 0)),
        # Map different package labels to the same learning objective.
        "weak_topics": [
            (seg, mapped)
            for seg, label in sorted(gaps, key=gaps.get, reverse=True)
            if (mapped := canonical(seg, label))
        ],
    }


def due_dates(progress):
    return {
        key: value["due"]
        for key, value in progress.get("items", {}).items()
        if key in bank() and value.get("due")
    }


def choose(progress, focus, day, user_id):
    """Due first, then unseen in the closest topic. Never mark repeat as new."""
    items = bank()
    seen = progress.get("items", {})
    due = due_dates(progress)
    segment = focus["segment"]
    target = canonical(segment, focus["topic"])
    today_key = day.isoformat()
    weak = {}
    for topic in focus.get("weak_topics", []):
        weak.setdefault(tuple(topic), len(weak))
    # Without a tryout, a missed practice item can also direct the next set.
    missed = defaultdict(int)
    for key, value in seen.items():
        if key in items:
            q = items[key]
            missed[q["segment"], q["topic"]] += 5 - value["score"]

    def rank(key):
        q = items[key]
        jitter = hashlib.sha256(f"{user_id}/{day}/{key}".encode()).hexdigest()
        if key in due and due[key] <= today_key:
            return (0, due[key], seen[key]["score"], jitter)
        topic = q["segment"], q["topic"]
        if topic == (segment, target):
            tier = 1
        elif q["segment"] == segment and topic in weak:
            tier = 2
        elif q["segment"] == segment:
            tier = 3
        elif topic in weak:
            tier = 4
        else:
            tier = 5
        return (tier, weak.get(topic, len(weak)), -missed[topic], jitter)

    if not segment and not seen:
        # First visit includes one example of each segment.
        return [
            min((k for k, v in items.items() if v["segment"] == s), key=rank)
            for s in ("TWK", "TIU", "TKP")
        ]
    candidates = [
        k for k in items if k not in seen or (k in due and due[k] <= today_key)
    ]
    selected = sorted(candidates, key=rank)[:DAILY_SIZE]
    if not selected:
        # Respect spaced intervals while cards are still due in the future.
        mastered = [k for k in seen if k in items and k not in due]
        selected = sorted(mastered, key=lambda k: (seen[k]["last"], rank(k)))[
            :DAILY_SIZE
        ]
    return selected


def description(key, progress):
    item = bank()[key]
    record = progress.get("items", {}).get(key)
    kind = ("due" if record.get("due") else "repeat") if record else "new"
    return {"segment": item["segment"], "topic": item["topic"], "kind": kind}


def status(progress, day):
    today_key = day.isoformat()
    daily = progress.get("daily", {})
    if daily.get("date") != today_key:
        daily = {"date": today_key, "answered": 0, "points": 0}
    due = list(due_dates(progress).values())
    return {
        "daily": daily,
        "target": DAILY_SIZE,
        "due": sum(d <= today_key for d in due),
        "next_due": min((d for d in due if d > today_key), default=None),
        "deferred": progress.get("defer_until", "") > today_key,
        "run": public_run(progress.get("run")),
    }


def public_run(run):
    if not run:
        return None
    questions = []
    for i, key in enumerate(run["ids"]):
        item = bank()[key]
        answered = i < len(run["answers"])
        # Future questions and unearned explanations never leave the server.
        questions.append(
            {
                "id": key,
                "segment": item["segment"],
                "topic": item["topic"],
                "kind": run["kinds"][i],
                "prompt": item["prompt"],
                "options": item["options"]
                if answered
                else [{"text": o["text"]} for o in item["options"]],
                "choice": run["answers"][i] if answered else None,
                "principle": item["principle"] if answered else None,
            }
        )
        if not answered:
            break
    return {
        "size": len(run["ids"]),
        "questions": questions,
        "completed": len(run["answers"]) == len(run["ids"]),
    }


def start(progress, keys):
    if not keys:
        raise HTTPException(409, "Belum ada soal baru atau terjadwal.")
    if progress.get("run") and not public_run(progress["run"])["completed"]:
        raise HTTPException(409, "Selesaikan latihan yang sedang berjalan.")
    progress["run"] = {
        "ids": keys,
        "kinds": [description(k, progress)["kind"] for k in keys],
        "answers": [],
    }
    progress.pop("defer_until", None)


def answer(progress, key, choice, day):
    run = progress.get("run")
    if (
        not run
        or len(run["answers"]) >= len(run["ids"])
        or run["ids"][len(run["answers"])] != key
    ):
        raise HTTPException(409, "Soal sudah dijawab atau urutan latihan berubah.")
    q = bank()[key]
    score = q["options"][choice]["score"]
    items = progress.setdefault("items", {})
    prior = items.get(key, {})
    # A first answer, then retrieval on day 2 and day 7. A miss restarts the cycle.
    stage = min(2, prior.get("stage", 0) + 1) if prior and score == 5 else 0
    interval = (2, 5, None)[stage]
    items[key] = {
        "stage": stage,
        "score": score,
        "last": day.isoformat(),
        "due": (day + timedelta(days=interval)).isoformat() if interval else None,
    }
    run["answers"].append(choice)
    daily = progress.get("daily", {})
    if daily.get("date") != day.isoformat():
        daily = {"date": day.isoformat(), "answered": 0, "points": 0}
    daily["answered"] += 1
    daily["points"] += score
    progress["daily"] = daily
    progress.pop("defer_until", None)
