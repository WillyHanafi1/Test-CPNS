from collections import Counter
import asyncio
from datetime import date, timedelta
from uuid import uuid4

import pytest

from backend.services import adaptive
from backend.tests.conftest import login_and_get_cookies
from backend.tests.test_durable_exams import start
from backend.tests.test_exam_evaluation import finish

PLAN = "/api/v1/exam/learning/plan"
BENCH = "/api/v1/exam/learning/benchmark"


async def test_concurrent_first_attempt_and_answer_on_postgres(
    client, test_user, db_session
):
    if db_session.bind.dialect.name != "postgresql":
        pytest.skip("Requires PostgreSQL row locks")
    await login_and_get_cookies(client, test_user.email, "TestPassword123")
    responses = await asyncio.gather(
        client.post(PLAN, json={"action": "start", "version": 0}),
        client.post(PLAN, json={"action": "start", "version": 0}),
        client.put(BENCH, json={"profile": "286-60-2026"}),
    )
    assert sorted(r.status_code for r in responses[:2]) == [200, 409]
    assert responses[2].status_code == 200
    plan = (await client.get(PLAN)).json()
    question = plan["run"]["questions"][0]["id"]
    attempts = await asyncio.gather(
        *[
            client.post(
                PLAN,
                json={
                    "action": "answer",
                    "question": question,
                    "version": 1,
                    "choice": i,
                },
            )
            for i in range(2)
        ]
    )
    assert sorted(r.status_code for r in attempts) == [200, 409]
    assert (await client.get(PLAN)).json()["daily"]["answered"] == 1
    assert (await client.get(BENCH)).json()["profile"] == "286-60-2026"


def test_next_set_targets_another_gap_before_random_questions():
    day = date(2026, 12, 18)
    focus = {
        "segment": "TIU",
        "topic": "Deret angka",
        "weak_topics": [("TIU", "Silogisme")],
    }
    progress = {}
    uid = uuid4()
    keys = adaptive.choose(progress, focus, day, uid)
    adaptive.start(progress, keys)
    for key in keys:
        adaptive.answer(progress, key, 0, day)
    next_keys = adaptive.choose(progress, focus, day, uid)
    assert len(next_keys) == 3
    assert all(adaptive.bank()[key]["topic"] == "Silogisme" for key in next_keys)
    assert not set(keys).intersection(next_keys)
    newcomer = {"segment": None, "topic": None}
    missed = keys[0]
    weak = {
        "items": {missed: {"score": 0, "last": day.isoformat(), "due": "2026-12-20"}}
    }
    next_new = adaptive.choose(weak, newcomer, day, uid)
    assert all(adaptive.bank()[key]["topic"] == "Deret Angka" for key in next_new[:2])


def test_bank_and_schedule():
    items = adaptive.bank()
    assert len(items) >= 72
    assert len(set(q["prompt"] for q in items.values())) == len(items)
    counts = Counter()
    for key, q in items.items():
        assert q["id"] == key and key.startswith(q["segment"].lower() + "-")
        assert q["principle"].strip() and q["prompt"].strip()
        assert len(q["options"]) == 5
        assert len({o["text"].strip() for o in q["options"]}) == 5
        assert all(o["text"].strip() and o["why"].strip() for o in q["options"])
        assert sorted(o["score"] for o in q["options"]) == (
            [1, 2, 3, 4, 5] if q["segment"] == "TKP" else [0, 0, 0, 0, 5]
        )
        counts[(q["segment"], q["topic"])] += 1
    for segment, topics in adaptive.ALIASES.items():
        for topic in topics:
            assert counts[(segment, topic)] >= 3
            assert adaptive.canonical(segment, topic) == topic
    assert adaptive.canonical("TKP", "Etika jabatan") is None
    today = date(2026, 12, 18)
    focus = {"segment": "TIU", "topic": "Numerik - Deret Angka"}
    uid = uuid4()
    keys = adaptive.choose({}, focus, today, uid)
    assert len(keys) == 3 and all(items[k]["topic"] == "Deret Angka" for k in keys)
    progress = {}
    for offset in [0, 2, 7]:
        day = today + timedelta(days=offset)
        queue = adaptive.choose(progress, focus, day, uid)
        assert set(queue) == set(keys)
        adaptive.start(progress, queue)
        for key in queue:
            i = next(i for i, o in enumerate(items[key]["options"]) if o["score"] == 5)
            adaptive.answer(progress, key, i, day)
        assert adaptive.status(progress, day)["daily"]["answered"] == 3
        assert not set(keys).intersection(adaptive.choose(progress, focus, day, uid))
    assert not adaptive.due_dates(progress)
    adaptive.start(progress, [keys[0]])
    wrong = next(i for i, o in enumerate(items[keys[0]]["options"]) if o["score"] == 0)
    adaptive.answer(progress, keys[0], wrong, day)
    assert (
        adaptive.due_dates(progress)[keys[0]] == (day + timedelta(days=2)).isoformat()
    )


async def test_saved_practice_conflicts_and_owner_scope(
    client, test_user, admin_user, monkeypatch
):
    day = date(2026, 12, 18)
    monkeypatch.setattr(adaptive, "today", lambda: day)
    await login_and_get_cookies(client, test_user.email, "TestPassword123")
    assert (await client.get(BENCH)).json() == {"profile": "package"}
    assert (await client.put(BENCH, json={"profile": "other"})).status_code == 422
    assert (await client.put(BENCH, json={"profile": "311-85-2026"})).status_code == 200
    initial = await client.get(PLAN)
    assert initial.headers["cache-control"] == "private, no-store"
    assert initial.json()["focus"]["source"] is None
    assert {row["segment"] for row in initial.json()["preview"]} == {
        "TWK",
        "TIU",
        "TKP",
    }
    assert (await client.post(PLAN, json={"action": "defer", "version": 0})).json()[
        "deferred"
    ]
    day += timedelta(days=1)
    assert not (await client.get(PLAN)).json()["deferred"]
    result = await client.post(PLAN, json={"action": "start", "version": 1})
    assert result.status_code == 200, result.text
    current = result.json()
    assert current["run"]["size"] == 3
    assert len(current["run"]["questions"]) == 1
    for index in range(3):
        q = current["run"]["questions"][-1]
        assert q["choice"] is None and q["principle"] is None
        assert all(set(o) == {"text"} for o in q["options"])
        change = dict(
            action="answer", version=current["version"], question=q["id"], choice=0
        )
        assert (await client.post(PLAN, json=dict(change, choice=5))).status_code == 422
        assert (await client.post(PLAN, json=dict(change, score=5))).status_code == 422
        assert (
            await client.post(PLAN, json=dict(change, question="unknown"))
        ).status_code == 409
        response = await client.post(PLAN, json=change)
        assert response.status_code == 200, response.text
        assert (await client.post(PLAN, json=change)).status_code == 409
        current = (await client.get(PLAN)).json()
        done = current["run"]["questions"][index]
        assert done["choice"] == 0 and done["principle"] and done["options"][0]["why"]
        assert current["daily"]["answered"] == index + 1
    assert current["run"]["completed"]
    assert (await client.get(BENCH)).json() == {"profile": "311-85-2026"}
    day += timedelta(days=2)
    plan = (await client.get(PLAN)).json()
    assert plan["due"] == 3 and not plan["daily"]["answered"]
    assert all(i["kind"] == "due" for i in plan["preview"])
    await login_and_get_cookies(client, admin_user.email, "AdminPassword123")
    assert (await client.get(BENCH)).json() == {"profile": "package"}
    assert (await client.get(PLAN)).json()["run"] is None


async def test_focus_requires_finished_owned_attempt_and_no_official_writes(
    client, test_user, admin_user, test_package_with_questions, db_session
):
    data = await start(client, test_package_with_questions)
    sid = data["session_id"]
    url = PLAN + "?source=" + sid
    assert (await client.get(url)).status_code == 403
    await finish(client, db_session, data)
    exam = f"/api/v1/exam/session/{sid}"
    before = (await client.get(exam + "/evaluation")).json()
    goal = {"segment": "TIU", "target": 95}
    assert (
        await client.post(exam + "/study", json={"version": 0, "goal": goal})
    ).status_code == 200
    plan = (await client.get(url)).json()
    assert plan["focus"]["segment"] == "TKP"
    assert plan["focus"]["goal"] == goal and plan["focus"]["pending"] == 109
    await client.put(BENCH, json={"profile": "311-85-2026"})
    plan = (await client.get(PLAN)).json()
    assert plan["focus"]["segment"] == "TIU"
    assert plan["focus"]["deficit"] == 85 and plan["focus"]["total_gap"] == 306
    assert all(q["segment"] == "TIU" for q in plan["preview"])
    body = {"action": "start", "source": sid, "version": 0}
    first = (await client.post(PLAN, json=body)).json()
    key = first["run"]["questions"][0]["id"]
    assert (
        await client.post(
            PLAN, json=dict(action="answer", version=1, choice=2, question=key)
        )
    ).status_code == 200
    assert (await client.get(exam + "/evaluation")).json() == before
    assert (await client.get(exam + "/study")).json()["goal"] == goal
    await login_and_get_cookies(client, admin_user.email, "AdminPassword123")
    assert (await client.get(url)).status_code == 404
    assert (await client.post(PLAN, json=body)).status_code == 404
