"""HTTP + database assertions for run_exam_scenarios.py. No external URLs."""
import asyncio
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
import json
import math
import os
import sys
from time import perf_counter
from uuid import UUID, uuid4

import httpx
from sqlalchemy import func, select
from backend.core.security import create_access_token
from backend.db.session import async_session_maker, engine
from backend.models.models import (
    ExamJob, ExamQuestionAnalytics, ExamResponse, ExamSession, ExamSessionAnalytics,
    Package, Question, QuestionOption, User,
)
from backend.services import exams

PACKAGE = UUID("00000000-0000-4000-aaaa-000000000001")
WRITER = {"writer_id": "tab-a", "writer_epoch": 1}
TIMES = defaultdict(list)
STATUS = Counter()
RETRIES = Counter()


def email(i):
    return f"drill-{i}@example.com"


async def seed(_, users, __):
    async with async_session_maker() as db:
        package = Package(id=PACKAGE, title="Exam drill", description="Synthetic", category="SKD",
                          is_published=True, questions=[])
        for i in range(110):
            segment = "TWK" if i < 30 else "TIU" if i < 65 else "TKP"
            package.questions.append(Question(
                id=uuid4(), number=i+1, segment=segment, content=f"Question {i+1}",
                discussion="Synthetic discussion", sub_category="Numerik", options=[
                    QuestionOption(id=uuid4(), label=label, content=f"Answer {label}",
                                   score=5-j if segment == "TKP" else 5 if j == 0 else 0)
                    for j, label in enumerate("ABCDE")
                ],
            ))
        db.add(package)
        await db.flush()
        await exams.publish_revision(db, package)
        db.add_all([User(email=email(i), hashed_password="disabled", role="participant", is_active=True)
                    for i in range(-15, users)])
        await db.commit()
    print("PASS seeded 110 published questions and synthetic users")


class Participant:
    def __init__(self, http, i):
        self.http = http
        self.i = i
        self.headers = {"Authorization": "Bearer " + create_access_token({"sub": email(i)})}
        self.stream = str(uuid4())
        self.sid = ""
        self.writer = dict(WRITER)
        self.questions = []

    async def request(self, name, path, body=None, expected=(200,)):
        t = perf_counter()
        deadline = 5 if name == "activity" else 15
        for attempt in range(2):
            try:
                async with asyncio.timeout(deadline):
                    r = await self.http.request("GET" if body is None else "POST", "/api/v1/exam/" + path,
                                                headers=self.headers, json=body)
                break
            except (httpx.TransportError, TimeoutError) as exc:
                # Only replay safe reads and idempotent mutations, with the same ID.
                if attempt or name not in {"autosave", "activity", "resume", "analysis", "finish"}:
                    raise
                RETRIES[(name, type(exc).__name__)] += 1
                await asyncio.sleep(0.25)
        TIMES[name].append((perf_counter()-t)*1000)
        STATUS[r.status_code] += 1
        assert r.status_code in expected, f"{name} user={self.i} expected {expected}, got {r.status_code}"
        if r.status_code != 200:
            return r.status_code
        assert "no-store" in r.headers.get("cache-control", ""), name
        return r.json()

    async def start(self):
        data = await self.request("start", f"start/{PACKAGE}?writer_id=tab-a", {})
        self.sid = data["session_id"]
        assert len(data["package"]["questions"]) == 110
        assert all("score" not in opt for q in data["package"]["questions"] for opt in q["options"])
        self.questions = [(q["id"], [o["id"] for o in q["options"]]) for q in data["package"]["questions"]]
        return data

    def choice(self, index=0, option=0, revision=0):
        qid, options = self.questions[index]
        return dict(self.writer, question_id=qid, option_id=options[option],
                    expected_revision=revision, mutation_id=str(uuid4()))

    async def save(self, data, expected=(200,)):
        return await self.request("autosave", f"autosave/{self.sid}", data, expected)

    async def state(self):
        return await self.request("resume", f"session/{self.sid}/state")

    async def activity(self, events, offset=0, final=False, expected=(200,), **fields):
        payload = dict(self.writer, version=1, stream=self.stream, offset=offset, events=events, final=final)
        return await self.request("activity", f"session/{self.sid}/activity", {**payload, **fields}, expected)

    async def finish(self, expected=(200,), mode="manual"):
        return await self.request("finish", f"finish/{self.sid}", dict(self.writer, mode=mode), expected)

    async def report(self):
        return (await self.request("analysis", f"session/{self.sid}/analysis?include_peers=false"))["analysis"]


async def existing(http, i):
    p = Participant(http, i)
    async with async_session_maker() as db:
        p.sid = str((await db.execute(select(ExamSession.id).join(User).where(User.email == email(i)))).scalar_one())
    return p


async def verify_scores(expected, timeout=90):
    limit = perf_counter() + timeout
    async with async_session_maker() as db:
        while True:
            rows = (await db.execute(select(ExamSession.id, ExamSession.total_score, ExamJob.status)
                    .join(ExamJob, ExamJob.session_id == ExamSession.id)
                    .where(ExamSession.status == "finished", ExamSession.id.in_([UUID(s) for s in expected])))).all()
            if len(rows) == len(expected):
                assert {str(sid) for sid, _, _ in rows} == set(expected)
                assert all(state == "completed" and score == expected[str(sid)] for sid, score, state in rows)
                return
            assert perf_counter() < limit, f"only {len(rows)}/{len(expected)} scored"
            await db.commit()
            await asyncio.sleep(0.5)


async def without_worker(http, *_):
    a, b = Participant(http, -1), Participant(http, -2)
    await asyncio.gather(a.start(), b.start())
    await a.save(a.choice())
    await b.save(b.choice(65, 1))
    await a.activity([[0, 10, 1, "A"]])
    assert (await a.finish())["status"] == "processing"
    assert (await a.activity([], offset=1, final=True))["complete"]
    await a.finish()
    async with async_session_maker() as db:
        assert await db.scalar(select(func.count()).select_from(ExamJob)) == 1
    print("PASS unavailable worker, final during scoring, double finish, durable job")


async def after_restart(http, *_):
    a, b = await existing(http, -1), await existing(http, -2)
    assert len((await b.state())["answers"]) == 1
    assert (await a.finish())["status"] == "processing"
    print("PASS API restart retained answers and pending job")


async def without_redis(http, *_):
    b = await existing(http, -2)
    readiness = await http.get("/health")
    assert readiness.status_code == 503 and readiness.json()["redis"] == "error"
    assert (await http.get("/api/v1/health/live")).status_code == 200
    await b.request("outage", f"session/{b.sid}/state", expected=(503,))
    failed = await http.post("/api/v1/exam/autosave/" + b.sid, headers=b.headers,
                             json=dict(WRITER, question_id=str(uuid4()), option_id=str(uuid4())))
    assert failed.status_code == 503 and failed.headers.get("retry-after") == "3"
    async with async_session_maker() as db:
        assert await db.scalar(select(func.count()).select_from(ExamResponse)) == 2
    print("PASS Redis offline: readiness + safe retry response")


async def recover(http, *_):
    from backend.core.tasks import async_reconcile_jobs
    a, b = await existing(http, -1), await existing(http, -2)
    async with async_session_maker() as db:
        job = await db.scalar(select(ExamJob).where(ExamJob.session_id == UUID(a.sid)))
        assert job and job.status == "pending"
    await async_reconcile_jobs()
    await verify_scores({a.sid: 5})
    assert (await a.report())["complete"]
    await b.start()
    await b.save(b.choice(65, 0, 1))
    await b.finish()
    await verify_scores({b.sid: 5})
    print("PASS reconcile lost queue, restore pending exam, score acknowledged revision")


async def tab_race(http):
    p, other = Participant(http, -3), Participant(http, -3)
    await asyncio.gather(p.start(), other.start())
    assert p.sid == other.sid
    await p.request("early", f"session/{p.sid}/analysis", expected=(403,))
    await p.finish((409,), mode="deadline")
    first = p.choice()
    acks = await asyncio.gather(*(p.save(first) for _ in range(8)))
    assert all(ack["revision"] == 1 for ack in acks)
    choices = [p.choice(0, i, 1) for i in [1, 2]]
    await p.save(dict(choices[0], mutation_id=first["mutation_id"]), (409,))
    writes = await asyncio.gather(*(p.save(c, (200, 409)) for c in choices))
    assert writes.count(409) == 1
    winner = choices[1 - writes.index(409)]
    assert (await p.state())["answers"] == {first["question_id"]: winner["option_id"]}
    await p.save(first, (409,))
    await p.save(dict(p.choice(1), option_id=first["option_id"]), (400,))
    foreign = Participant(http, -4)
    for path in ["state", "analysis"]:
        await foreign.request("other_account", f"session/{p.sid}/{path}", expected=(404,))
    await foreign.request("other_account", f"autosave/{p.sid}", p.choice(1), (404,))
    await foreign.request("other_account", f"finish/{p.sid}", p.writer, (404,))

    takeover = await other.request("claim", f"session/{p.sid}/claim", {"writer_id": "tab-b"})
    assert takeover["writer_epoch"] == 2 and takeover["answers"][first["question_id"]] == winner["option_id"]
    other.writer = dict(writer_id="tab-b", writer_epoch=2)
    await p.save(p.choice(0, 0, 2), (409,))
    await p.activity([[0, 1, 1, "B"]], expected=(409,))
    await p.finish((409,))
    final = other.choice(0, 0, 2)
    assert (await other.save(final))["revision"] == 3
    await asyncio.gather(*(other.finish() for _ in range(4)))
    assert (await other.save(final))["revision"] == 3
    await other.save(other.choice(1), (403,))
    await other.activity([[0, 1, 1, "A"]], final=True)
    await verify_scores({p.sid: 5})
    assert not (await other.report())["complete"]  # Earlier tab's history is unknown.
    print("PASS concurrent start, write conflicts, ownership, takeover, stale writer, retries after submit")


async def late_batch(http):
    p = Participant(http, -4)
    await p.start()
    await p.save(p.choice())
    batch = [[0, 10, 1, "B"]]
    await p.activity(batch, final=True, expected=(409,))
    await p.activity(batch, offset=1, expected=(409,))
    acks = await asyncio.gather(*(p.activity(batch) for _ in range(3)))
    assert all(ack["offset"] == 1 for ack in acks)
    await p.activity([[10, 20, 1, "flag"], [15, 25, 1, "A"]], offset=1, expected=(422,))
    await p.activity([[1, 8, 1, "view"]], offset=1, expected=(422,))
    await p.activity([[0, 10, 1, "C"], [10, 20, 1, "flag"]], expected=(409,))
    assert (await p.activity(batch + [[10, 20, 1, "flag"]]))["offset"] == 2
    await p.finish()
    await verify_scores({p.sid: 5})
    partial = await p.report()
    assert not partial["complete"] and partial["active_ms"] == 20
    assert (await p.activity([[20, 30, 1, "A"]], offset=2, final=True))["complete"]
    reports = await asyncio.gather(*(p.report() for _ in range(6)))
    assert all(report == reports[0] for report in reports)
    assert reports[0]["active_ms"] == 30 and reports[0]["gains"] == 5 and reports[0]["complete"]
    assert (await p.activity([[30, 40, 1, "B"]], offset=3, final=True))["offset"] == 3
    assert await p.report() == reports[0]
    print("PASS lost ACK, gaps, overlap, inconsistent replay, late final, concurrent report regeneration")


async def quotas(http):
    p = Participant(http, -5)
    await p.start()
    await p.activity([[0, 0, 1, "view"]] * 513, expected=(422,))
    await p.activity([], junk="x"*50000, expected=(413,))
    await p.activity([[1, 1, 111, "view"]], expected=(422,))
    await p.activity([[1, 1, 1, "unknown"]], expected=(422,))
    for offset in range(0, 4096, 512):
        ack = await p.activity([[0, 0, 1, "view"]] * 512, offset)
        assert ack["offset"] == offset + 512
    await p.activity([[0, 1, 1, "A"]], 4096, expected=(413,))
    for _ in range(2):
        await p.activity([], offset=4096)
    await p.activity([], offset=4096, expected=(429,))
    await p.save(p.choice(65, 4))
    await p.finish()
    await verify_scores({p.sid: 1})
    assert not (await p.report())["complete"]
    print("PASS event, byte and rate limits, TKP score independent of rejected activity")


async def deadlines(http):
    from backend.core.tasks import async_reconcile_jobs
    from backend.services.exam_activity import materialize_pending_analytics
    a, b = Participant(http, -6), Participant(http, -7)
    for p in (a, b):
        await p.start()
        await p.save(p.choice())
        await p.activity([[0, 5, 1, "A"]])
        async with async_session_maker() as db:
            session = await db.get(ExamSession, UUID(p.sid))
            session.end_time = datetime.now(timezone.utc) - timedelta(seconds=1 if p is a else 601)
            session.start_time = session.end_time - timedelta(minutes=100)
            await db.commit()
        await p.save(p.choice(0, 1, 1), (403,))
    await asyncio.gather(a.finish(mode="deadline"), async_reconcile_jobs())
    await verify_scores({a.sid: 5, b.sid: 5})
    await a.activity([], offset=1, final=True)
    await b.activity([], offset=1, final=True, expected=(410,))
    async with async_session_maker() as db:
        await materialize_pending_analytics(db)
        for p in (a, b):
            row = await db.get(ExamSessionAnalytics, UUID(p.sid))
            assert row.materialized_at and row.summary["complete"] == (p is a)
    print("PASS expiry, manual/automatic submit race, grace window, unseen report materialization")


async def full_exam(http):
    p = Participant(http, -8)
    await p.start()
    for i in range(110):
        await p.save(p.choice(i))
    await p.activity([[i*10, (i+1)*10, i+1, "A"] for i in range(110)])
    await asyncio.sleep(1.1)
    await p.finish()
    await p.activity([], offset=110, final=True)
    await verify_scores({p.sid: 550})
    report = await p.report()
    assert report["complete"] and len(report["questions"]) == 110
    assert report["segments"] == {"TWK": 300, "TIU": 350, "TKP": 450}
    assert sum(item["points"] for item in report["questions"].values()) == 550
    print("PASS all 110 questions, segment timings, maximum score 550")


async def cases(http, *_):
    await tab_race(http)
    await late_batch(http)
    await quotas(http)
    await deadlines(http)
    await full_exam(http)
    scores = {}
    for i in range(-15, -8):
        p = Participant(http, i)
        await p.start()
        save, _ = await asyncio.gather(p.save(p.choice(), (200, 403)), p.finish())
        scores[p.sid] = 0 if save == 403 else 5
    await verify_scores(scores)
    print("PASS save/submit races, exactly one job and score matches each accepted write")


async def verify_peers(people):
    # Every drill account has exactly one finished attempt on this revision.
    # Use raw DB counts, including any earlier fault/case fixtures, as the oracle.
    async with async_session_maker() as db:
        total = await db.scalar(select(func.count()).select_from(ExamSession)
                                .where(ExamSession.status == "finished"))
        qid, options = people[0].questions[0]
        correct = await db.scalar(select(func.count()).select_from(ExamResponse)
                                  .where(ExamResponse.option_id == UUID(options[0])))
        timed = await db.scalar(select(func.count()).select_from(ExamQuestionAnalytics).where(
            ExamQuestionAnalytics.question_id == UUID(qid),
            ExamQuestionAnalytics.is_complete.is_(True), ExamQuestionAnalytics.active_ms > 0))
    for p in people[:2]:  # Cold and warm cache, different answers.
        data = await p.request("peers", f"session/{p.sid}/analysis")
        peers = data["analysis"].get("benchmarks", {})
        if total - 1 < 20:
            assert not peers
            continue
        sample = peers[qid]
        assert sample["attempts"] == total - 1
        assert sample["correct_rate"] == round((correct - int(p.i % 2 == 0)) / (total - 1), 4)
        assert sample["sample_size"] == (timed - 1 if timed - 1 >= 20 else 0)
        assert sample["median_ms"] == (10 if timed - 1 >= 20 else None)
        assert peers[p.questions[1][0]]["median_ms"] is None  # Too few visits.
        assert set(sample) == {"attempts", "median_ms", "correct_rate", "sample_size"}
    print(f"PASS peer exclusion, sparse samples and privacy for {total} accounts")


async def load(http, users, concurrency):
    """Keep all sessions active; gate the number of concurrent HTTP requests."""
    people = [Participant(http, i) for i in range(users)]
    gate = asyncio.Semaphore(concurrency)

    async def wave(label, action):
        async def run(p):
            async with gate:
                await action(p)
        t = perf_counter()
        results = await asyncio.gather(*(run(p) for p in people), return_exceptions=True)
        errors = [error for error in results if isinstance(error, BaseException)]
        print(f"WAVE {label} users={users} concurrency={concurrency} failures={len(errors)} "
              f"seconds={perf_counter()-t:.2f}", flush=True)
        if errors:
            raise errors[0]

    async def open_exam(p):
        await p.start()

    async def first_save(p):
        p.first = p.choice(0, p.i % 2)
        assert (await p.save(p.first))["revision"] == 1
        if p.i % 10 == 0:  # Simulate losing a committed response.
            assert (await p.save(p.first))["revision"] == 1

    async def mixed(p):
        p.last = p.choice(65, 1)
        checkpoint = [[0, 10, 1, "AB"[p.i % 2]], [10, 20, 66, "C"]]
        if p.i % 2:
            await p.activity(checkpoint)
        assert (await p.save(p.choice(65, 2)))["revision"] == 1
        assert (await p.save(p.choice(65, 1, 1)))["revision"] == 2
        if not p.i % 2:
            await p.activity(checkpoint)

    async def resume(p):
        data = await p.state()
        assert data["answers"] == {m["question_id"]: m["option_id"] for m in (p.first, p.last)}
        assert data["revisions"][p.last["question_id"]] == 2

    async def submit(p):
        await p.finish()
        assert (await p.activity([[20, 30, 66, "B"]], offset=2, final=True))["complete"]
        if p.i % 10 == 0:
            await p.finish()

    async def check(p):
        report = await p.report()
        assert report["active_ms"] == 30 and report["complete"] and report["gains"] == 1
        assert report["questions"][p.last["question_id"]]["history"] == ["C", "B"]

    await wave("start", open_exam)
    assert len({p.sid for p in people}) == users
    await wave("autosave_retry", first_save)
    await wave("answers_activity", mixed)
    await wave("resume", resume)
    await asyncio.sleep(0.05)  # Even a single local client needs 30 ms of exam time.
    await wave("finish_final", submit)
    started = perf_counter()
    await verify_scores({p.sid: 4 if p.i % 2 else 9 for p in people}, timeout=180)
    print(f"PASS scores verified {perf_counter()-started:.2f}s after final wave")
    await wave("results", check)
    async with async_session_maker() as db:
        ids = [UUID(p.sid) for p in people]
        for model, n in ((ExamResponse, 2), (ExamJob, 1), (ExamSessionAnalytics, 1),
                         (ExamQuestionAnalytics, 2)):
            count = await db.scalar(select(func.count()).select_from(model).where(model.session_id.in_(ids)))
            assert count == users * n, f"{model.__name__} {count}"
    print(f"PASS {users} scored exams, {2*users} distinct answers and exact revision histories")
    await verify_peers(people)


async def main():
    if (not __debug__ or os.environ.get("DATABASE_URL") !=
            "postgresql+asyncpg://ujian_verify:verification-only@postgres:5432/ujian_verify"
            or os.environ.get("REDIS_URL") != "redis://redis:6379/0"):
        raise RuntimeError("Only the isolated exam drill may run this script")
    stage, users, concurrency = sys.argv[1:]
    try:
        async with httpx.AsyncClient(base_url="http://backend:8001", timeout=45, trust_env=False,
                                    headers={"Host": "tocpns.my.id", "X-Exam-Protocol": "2"},
                                    limits=httpx.Limits(max_connections=int(concurrency)+10,
                                                        keepalive_expiry=2)) as http:
            stages = (seed, without_worker, after_restart, without_redis, recover, cases, load)
            await {fn.__name__: fn for fn in stages}[stage](http, int(users), int(concurrency))
    finally:
        for name, samples in TIMES.items():
            samples.sort()
            threshold = 5000 if name == "activity" else 15000
            print(json.dumps({"request": name, "count": len(samples),
                              "over_client_timeout": sum(t >= threshold for t in samples),
                              **{f"p{p}_ms": round(samples[math.ceil(p*len(samples)/100)-1], 1)
                                 for p in (50, 95, 99)}}))
        print("HTTP", dict(STATUS), "transport retries", dict(RETRIES))
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
