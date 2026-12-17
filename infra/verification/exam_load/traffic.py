"""Virtual participants in a disposable integration stack. Invoked by run.py."""

import asyncio
import json
import os
import random
import sys
import traceback
from collections import Counter, defaultdict
from contextlib import AsyncExitStack
from datetime import datetime, timezone
from time import perf_counter
from uuid import UUID, uuid4

import asyncpg
import httpx
from exam_scenarios import PACKAGE, Participant

version, N, duration, live, label = sys.argv[1:]
recording = label != "off"
N, duration, live = int(N), float(duration) * 60, int(live)
Q0 = 110 - live
assert 10 <= live <= 110 and 1 <= N <= 1000
GROUPS = [
    "steady",
    "rapid",
    "mobile",
    "revision",
    "blanks",
    "offline",
    "reload",
    "handover",
    "lost_ack",
    "deadline",
]
begin = perf_counter()
counts = Counter()
current = Counter()
peak = Counter()


def log(kind, *fields):
    print(
        json.dumps(
            [kind, round(perf_counter() - begin, 3), *fields], separators=(",", ":")
        ),
        flush=True,
    )


async def until(t):
    await asyncio.sleep(max(0, t - perf_counter()))


class VU(Participant):
    def __init__(self, http, i):
        super().__init__(http, i)
        self.g = GROUPS[i % 10]
        self.r = random.Random(17122026 + i)
        self.lag = random.Random(7291 + i)
        self.pause = (
            self.r.uniform(0.28, 0.68)
            if self.g == "mobile"
            else self.r.uniform(0.015, 0.085)
        )
        self.revs = Counter()
        self.choices = {}
        self.intended = {}
        self.offset = 0
        self.last = 0
        self.events = []
        self.nav = []
        self.swaps = 0
        self.held = 0
        self.syncing = None
        self.first_score = None
        self.side = "normal"
        self.trace = self.g != "offline" or i % 40 != 5
        self.submitted = False
        self.visits = 0

    async def req(self, kind, path, body=None, tries=1, timeout=15):
        for n in range(tries):
            status = 0
            data = None
            size = 0
            wire = 0
            t = perf_counter()
            delay = self.pause * self.lag.uniform(0.7, 1.3)
            try:
                async with asyncio.timeout(timeout):
                    await asyncio.sleep(delay / 2)
                    tx = perf_counter()
                    current[kind] += 1
                    current["all"] += 1
                    for k in (kind, "all"):
                        peak[k] = max(peak[k], current[k])
                    try:
                        r = await self.http.request(
                            "GET" if body is None else "POST",
                            "/api/v1/exam/" + path,
                            headers=self.headers,
                            json=body,
                        )
                        wire = perf_counter() - tx
                        size = len(r.content)
                    finally:
                        current[kind] -= 1
                        current["all"] -= 1
                    await asyncio.sleep(delay / 2)
                    status = r.status_code
                    data = r.json() if r.content else {}
            except (httpx.TransportError, TimeoutError) as exc:
                status = type(exc).__name__
            dt = perf_counter() - t
            counts[kind] += 1
            log(
                "http",
                self.i,
                kind,
                status,
                round(dt * 1000, 1),
                round(wire * 1000, 1),
                size,
                n,
            )
            if status in (200, 204):
                return data
            if status in (403, 409, 410, 422, 429) or n + 1 == tries:
                if data:
                    log("rejected", self.i, kind, str(data.get("detail", ""))[:130])
                return None
            await asyncio.sleep(0.25 + 0.4 * n)
        return None

    async def open(self, when):
        await until(when)
        data = await self.req("start", f"start/{PACKAGE}?writer_id=tab-a", {}, 2)
        assert data and data["status"] == "ongoing"
        self.sid = data["session_id"]
        self.ver = data.get("activity_version", 1)
        assert self.ver == (2 if version == "new" else 1)
        self.questions = [
            (q["id"], [o["id"] for o in sorted(q["options"], key=lambda o: o["label"])])
            for q in data["package"]["questions"]
        ]
        assert len(self.questions) == 110

    def pick(self, j):
        return (
            0
            if self.r.random() < (0.48 if self.g == "rapid" else 0.69)
            else self.r.randint(1, 4)
        )

    def visit(self, j, x, ms):
        # Browser sampling records at most 15 s of visible time per interval.
        menu = self.r.random() < 0.12
        if self.visits:
            route = (
                "map"
                if menu
                else self.r.choice(["button", "keyboard", "button", "sidebar"])
            )
            self.nav.append(
                [route, None if self.r.random() < 0.013 else self.r.randrange(22, 120)]
            )
        self.visits += 1
        if menu:
            self.swaps += 1
            self.held += 800
            self.last += 800
        end = max(self.last + 1, ms)
        while self.last + 15000 < end:
            self.events.append([self.last, self.last + 15000, j + 1, "view"])
            self.last += 15000
        if self.r.random() < 0.12:
            self.events.append([self.last, self.last, j + 1, "flag"])
        self.events.append(
            [self.last, end, j + 1, "ABCDE"[x] if x is not None else "view"]
        )
        self.last = end

    def preload(self):
        rows = []
        for j in range(Q0):
            x = None if self.g == "blanks" and self.r.random() < 0.18 else self.pick(j)
            self.visit(j, x, (j + 1) * 40000)
            if x is None:
                continue
            qid, opts = self.questions[j]
            self.choices[j] = self.intended[j] = x
            self.revs[j] = 1
            rows.append(
                (
                    uuid4(),
                    UUID(self.sid),
                    UUID(qid),
                    UUID(opts[x]),
                    1,
                    str(uuid4()),
                    datetime.now(timezone.utc),
                )
            )
        return rows

    async def put(self, j, x, kind, queued=None, replay=False):
        self.intended[j] = x
        body = self.choice(j, x, self.revs[j])
        ts = perf_counter()
        # Deliberately leave the synchronised burst connected to observe the
        # distribution beyond 15 s. Retry transport errors and 503 separately.
        result = await self.req(
            kind, "autosave/" + self.sid, body, 3, 90 if kind == "burst" else 15
        )
        if result is not None:
            assert result["revision"] == self.revs[j] + 1
            self.choices[j] = x
            self.revs[j] += 1
            if replay:
                dup = await self.req("resend", "autosave/" + self.sid, body, 2)
                # An unverified duplicate stops this participant in the historical replay.
                assert dup and dup["revision"] == self.revs[j], "replay not confirmed"
        log(
            "save",
            self.i,
            kind,
            round((perf_counter() - ts) * 1000, 1),
            bool(result),
            round((perf_counter() - (queued or ts)) * 1000, 1),
        )

    async def sync(self, final=False):
        if not self.trace or not recording:
            return
        while self.offset < len(self.events) or final:
            chunk = self.events[self.offset : self.offset + 512]
            last = final and self.offset + len(chunk) == len(self.events)
            body = dict(
                self.writer,
                version=1,
                stream=self.stream,
                offset=self.offset,
                events=chunk,
                final=last,
            )
            if last and self.ver == 2:
                body.update(
                    version=2,
                    navigation=dict(
                        map_ms=self.held, same=0, changed=self.swaps, samples=self.nav
                    ),
                )
            ans = await self.req(
                "final" if last else "checkpoint",
                f"session/{self.sid}/activity",
                body,
                2 if last else 1,
                5,
            )
            if not ans:
                return
            self.offset = ans["offset"]
            if not final or last or ans["complete"]:
                return

    async def waitsync(self):
        if self.syncing:
            await self.syncing
            self.syncing = None

    async def play(self, start):
        await until(start)
        j = Q0
        x = self.pick(j)
        self.visit(j, x, Q0 * 40000 + 400)
        await self.put(j, x, "burst")
        # All VUs share one start barrier, then spread the remaining operations.
        tail = start + max(4, min(75, N * 0.075))
        spread = min(255, duration * 0.53)
        if self.g == "deadline" or self.i // 10 % 6 == 0:
            self.side = "deadline" if self.g == "deadline" else "last_wave"
            stop = (
                tail
                + duration
                - (
                    0
                    if self.g == "deadline"
                    else self.r.uniform(1, min(8, duration * 0.05))
                )
            )
        else:
            stop = tail + duration - self.r.uniform(0.10 * spread, spread)
        self.planned = stop
        pace = (stop - tail) / (live + 1)
        steps = list(range(j + 1, 110))
        if self.g == "rapid":
            self.r.shuffle(steps)
        next_sync = tail + self.r.uniform(1, min(65, duration * 0.33))
        queued = []
        for k, j in enumerate(steps, 1):
            scheduled = tail + (k + self.r.uniform(-0.94, -0.06)) * pace
            if self.g == "rapid":
                scheduled = tail + ((k - 1) // 3 * 3 + self.r.random() * 0.18) * pace
            await until(scheduled)
            if self.g in ("reload", "handover") and k == live // 2:
                if self.g == "reload":
                    resume = await self.req(
                        "resume", f"session/{self.sid}/state", tries=2
                    )
                else:
                    await self.waitsync()
                    await self.sync()
                    resume = await self.req(
                        "claim", f"session/{self.sid}/claim", dict(writer_id="tab-b")
                    )
                    if resume:
                        self.stream = str(uuid4())
                        self.writer = dict(
                            writer_id="tab-b", writer_epoch=resume["writer_epoch"]
                        )
                        self.offset = 0
                        self.events = []
                if resume:
                    assert all(
                        resume["answers"].get(self.questions[q][0])
                        == self.questions[q][1][v]
                        for q, v in self.choices.items()
                    )
            end = Q0 * 40000 + int((perf_counter() - start) * 1000)
            if self.g == "blanks" and (k % 4) == 0:
                self.visit(j, None, end)
                continue
            x = self.pick(j)
            self.visit(j, x, end)
            queued.append((j, x, perf_counter()))
            if self.g == "offline" and live // 3 <= k < live // 3 + min(3, live // 5):
                continue
            while queued:
                q, v, t = queued.pop(0)
                await self.put(
                    q, v, "autosave", t, replay=self.g == "lost_ack" and k == live // 2
                )
            if self.g == "revision" and k % 3 == 0:
                old = steps[k - 2]
                v = (self.choices.get(old, 0) + 1) % 5
                self.visit(old, v, Q0 * 40000 + int((perf_counter() - start) * 1000))
                await self.put(old, v, "revision")
            if perf_counter() >= next_sync and self.trace:
                await self.waitsync()
                self.syncing = asyncio.create_task(self.sync())
                next_sync = perf_counter() + self.r.uniform(60, 90)
        await until(stop + 0.1)
        await self.submit_trial()

    async def submit_trial(self):
        click = perf_counter()
        mode = "deadline" if self.g == "deadline" else "manual"
        reply = await self.req(
            "submit", "finish/" + self.sid, dict(self.writer, mode=mode), 3
        )
        if not reply and mode == "deadline":
            await asyncio.sleep(1)
            reply = await self.req(
                "submit", "finish/" + self.sid, dict(self.writer, mode=mode), 2
            )
        ack = perf_counter()
        if not reply:
            log("unconfirmed", self.i)
            return
        self.submitted = True
        first = await self.req("poll", "result/" + self.sid, tries=2)

        async def close_activity():
            await self.waitsync()
            await self.sync(True)

        uploading = asyncio.create_task(close_activity())
        data = first
        polls = 1
        manual = 0
        poll_start = perf_counter()
        while (
            not data or data["status"] != "finished"
        ) and perf_counter() - click < 420:
            if perf_counter() - poll_start > 60 or not data:
                manual += 1
                await asyncio.sleep(12)
            else:
                await until(poll_start + polls * 2.5)
            data = await self.req("poll", "result/" + self.sid, tries=1)
            polls += 1
        visible = perf_counter()
        if not data or data["status"] != "finished":
            await uploading
            log("unseen", self.i)
            return
        self.first_score = visible - click
        log(
            "result",
            self.i,
            self.side,
            round((click - self.planned) * 1000, 1),
            round((ack - click) * 1000, 1),
            round((visible - ack) * 1000, 1),
            round((visible - click) * 1000, 1),
            polls,
            manual,
            data["total_score"],
        )
        await uploading
        if not recording:
            return
        report = await self.req(
            "analysis", f"session/{self.sid}/analysis?include_peers=false", tries=2
        )
        ana = report.get("analysis") if report else None
        log(
            "ready",
            self.i,
            round((perf_counter() - visible) * 1000, 1),
            None if not ana else ana.get("quality", {}).get("usable", ana["complete"]),
            len(ana["questions"]) if ana else 0,
        )
        if version == "new" and self.i % 5 != 0:
            await self.req(
                "usage",
                "report-usage",
                dict(
                    priority_visible=bool(ana),
                    destination=self.r.choice(["other", "priority", "ordinary"]),
                    score_ms=min(120000, round(1000 * (visible - ack))),
                ),
            )


async def observe(db):
    while True:
        row = await db.fetchrow("""SELECT count(*) filter(where status='ongoing') AS live,
            count(*) filter(where status='processing') AS waiting,
            count(*) filter(where status='finished') AS scored,
            (select count(*) from exam_session_analytics where materialized_at is not null) AS reports
            FROM exam_sessions""")
        log("sample", dict(row), dict(counts), dict(current))
        await asyncio.sleep(5)


async def check(db, people):
    rows = await db.fetch("""SELECT s.id,s.status,s.total_score,j.status as job,
        extract(epoch from (j.completed_at-s.submitted_at))*1000 as score_ms,
        a.complete,a.version,a.materialized_at is not null as ready
        FROM exam_sessions s LEFT JOIN exam_jobs j ON j.session_id=s.id
        LEFT JOIN exam_session_analytics a ON a.session_id=s.id""")
    byid = {str(row["id"]): row for row in rows}
    checked = Counter()
    checked["sessions"] = len(rows)
    for off in range(0, len(people), 50):
        batch = people[off : off + 50]
        results = defaultdict(dict)
        for row in await db.fetch(
            "SELECT session_id,question_id,option_id FROM exam_responses WHERE session_id=ANY($1::uuid[])",
            [UUID(p.sid) for p in batch],
        ):
            results[str(row[0])][str(row[1])] = str(row[2])
        for p in batch:
            answers = results[p.sid]
            row = byid[p.sid]
            checked["answers"] += len(answers)
            checked["acked"] += len(p.choices)
            checked["intended"] += len(p.intended)
            checked["revisions"] += sum(p.revs.values()) - len(p.choices)
            checked["unacked"] += sum(
                1 for j, v in p.intended.items() if p.choices.get(j) != v
            )
            checked["missing_intended"] += sum(
                answers.get(p.questions[j][0]) != p.questions[j][1][v]
                for j, v in p.intended.items()
            )
            checked["wrong_acked"] += sum(
                answers.get(p.questions[j][0]) != p.questions[j][1][v]
                for j, v in p.choices.items()
            )
            expected = sum(
                5 - v if j >= 65 else 5 if v == 0 else 0 for j, v in p.choices.items()
            )
            checked["score_mismatch"] += int(row["total_score"] != expected)
            checked["job_ok"] += int(
                row["status"] == "finished" and row["job"] == "completed"
            )
            checked["shown"] += int(p.first_score is not None)
            checked["synced"] += int(bool(row["complete"]))
            checked["materialized"] += int(row["ready"])
            checked["intentional_no_activity"] += int(not p.trace)
            checked["v2"] += int(row["version"] == 2)
            log(
                "db",
                p.i,
                len(answers),
                round(float(row["score_ms"]), 1)
                if row["score_ms"] is not None
                else None,
                row["total_score"],
                expected,
            )
    checked["jobs"] = await db.fetchval("select count(*) from exam_jobs")
    # The seed creates a single revision. Score the stored option IDs separately
    # from the participant's ACK history, which can be incomplete on timeout.
    checked["wrong_stored_score"] = await db.fetchval("""
        WITH weights AS (
            SELECT (o->>'id')::uuid AS option_id, (o->>'score')::int AS points
            FROM package_revisions p
            CROSS JOIN LATERAL json_array_elements(p.payload->'questions') q
            CROSS JOIN LATERAL json_array_elements(q->'options') o
        ), actual AS (
            SELECT r.session_id, sum(w.points) AS total
            FROM exam_responses r JOIN weights w USING (option_id)
            GROUP BY r.session_id
        )
        SELECT count(*) FROM exam_sessions s LEFT JOIN actual a ON a.session_id=s.id
        WHERE s.status='finished' AND s.total_score IS DISTINCT FROM coalesce(a.total, 0)
    """)
    checked["details"] = await db.fetchval(
        "select count(*) from exam_question_analytics"
    )
    log("audit", dict(checked), dict(peak), dict(counts))


async def main():
    if not __debug__:
        raise RuntimeError("Assertions are required")
    assert (
        os.environ["DATABASE_URL"]
        == "postgresql+asyncpg://ujian_verify:verification-only@postgres:5432/ujian_verify"
    )
    assert os.environ["REDIS_URL"] == "redis://redis:6379/0"
    log("run", version, N, duration, live, GROUPS, recording)
    async with AsyncExitStack() as stack:
        con = await asyncpg.connect(
            "postgresql://ujian_verify:verification-only@postgres:5432/ujian_verify"
        )
        stack.push_async_callback(con.close)
        assert await con.fetchval("SELECT count(*) FROM exam_sessions") == 0
        clients = [
            await stack.enter_async_context(
                httpx.AsyncClient(
                    base_url="http://backend:8001",
                    timeout=35,
                    trust_env=False,
                    headers={"Host": "tocpns.my.id", "X-Exam-Protocol": "2"},
                    limits=httpx.Limits(
                        max_connections=98,
                        max_keepalive_connections=35,
                        keepalive_expiry=5,
                    ),
                )
            )
            for _ in range(31)
        ]
        people = [VU(clients[i % len(clients)], i) for i in range(N)]
        openat = perf_counter()
        await asyncio.gather(*(p.open(openat + i * 0.10) for i, p in enumerate(people)))
        assert len({p.sid for p in people}) == N
        assert (
            await con.fetchval(
                "select count(*) from exam_sessions where status='ongoing'"
            )
            == N
        )
        log("barrier", N)
        if Q0:
            for off in range(0, N, 40):
                rows = [row for p in people[off : off + 40] for row in p.preload()]
                await con.copy_records_to_table(
                    "exam_responses",
                    records=rows,
                    columns=[
                        "id",
                        "session_id",
                        "question_id",
                        "option_id",
                        "revision",
                        "mutation_id",
                        "saved_at",
                    ],
                )
        delay = 3
        span = duration + delay + max(4, min(75, N * 0.075))
        await con.execute(
            """UPDATE exam_sessions SET start_time=now()-make_interval(secs=>$1::double precision),
                 end_time=case when id=ANY($2::uuid[]) then now()+make_interval(secs=>$3::double precision)
                 else now()+interval '100 minutes'-make_interval(secs=>$1::double precision) end""",
            float(40 * Q0 + 1),
            [UUID(p.sid) for p in people if p.g == "deadline"],
            span,
        )
        log(
            "start",
            N,
            "preloaded",
            await con.fetchval("SELECT count(*) from exam_responses"),
        )
        monitor = asyncio.create_task(observe(con))

        async def run(p, t):
            try:
                await p.play(t)
            except Exception as exc:
                log(
                    "exception",
                    p.i,
                    type(exc).__name__,
                    str(exc)[:100],
                    traceback.extract_tb(exc.__traceback__)[-1].lineno,
                )

        start = perf_counter() + delay
        await asyncio.gather(*(run(p, start) for p in people))
        monitor.cancel()
        await asyncio.gather(monitor, return_exceptions=True)
        await check(con, people)


asyncio.run(main())
