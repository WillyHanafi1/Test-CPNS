"""Measure the Python work in identical requests without DB, queue or network."""

import gc
import gzip
import json
import random
import statistics
import sys
import time
import uuid

from backend.services.exam_activity import ActivityBatch, summarize

rng = random.Random(17122026)


def uid():
    return str(uuid.UUID(int=rng.getrandbits(128), version=4))


qs = []
answers = {}
events = []
t = 0
for n in range(1, 111):
    seg = "TWK" if n <= 30 else "TIU" if n <= 65 else "TKP"
    opts = [
        dict(id=uid(), label=k, score=5 - i if seg == "TKP" else 5 if i == 0 else 0)
        for i, k in enumerate("ABCDE")
    ]
    q = dict(id=uid(), number=n, segment=seg, sub_category="Numerik", options=opts)
    qs.append(q)
    x = 0 if rng.random() <= 0.67 else rng.randint(1, 4)
    if n % 17 == 0:
        events.append([t, t + 9000, n, "B"])
        t += 9000
    delay = rng.randint(5000, 87000)
    while delay > 15000:
        events.append([t, t + 15000, n, "view"])
        t += 15000
        delay -= 15000
    events.append([t, t + delay, n, "ABCDE"[x]])
    t += delay
    answers[q["id"]] = opts[x]["id"]
tag = sys.argv[1]
nav = dict(
    map_ms=9000,
    same=2,
    changed=8,
    samples=[["button", rng.randint(20, 150)] for _ in range(109)],
)
body = dict(
    version=1,
    writer_id="tab-a",
    writer_epoch=1,
    stream=uid(),
    offset=len(events) - 6,
    events=events[-6:],
    final=True,
)
if tag == "new":
    body.update(version=2, navigation=nav)
payload = json.dumps(body, separators=(",", ":")).encode()


def build():
    data = summarize(
        qs,
        answers,
        events,
        t + 9000,
        True,
        **(
            dict(passing_grades={"TWK": 65, "TIU": 80, "TKP": 166})
            if tag == "new"
            else {}
        ),
    )
    if tag == "new":
        data["menu"] = {k: v for k, v in nav.items() if k != "samples"}
    return json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode()


def measure(fn, n):
    for i in range(30):
        fn()
    samples = []
    gc.collect()
    for i in range(n):
        start = time.process_time_ns()
        fn()
        samples.append((time.process_time_ns() - start) / 1000)
    return [
        round(statistics.median(samples), 1),
        round(sorted(samples)[int(0.95 * n) - 1], 1),
    ]


data = build()
print(
    json.dumps(
        dict(
            version=tag,
            events=len(events),
            size=len(data),
            gzip=len(gzip.compress(data)),
            final_size=len(payload),
            parse_us=measure(lambda: ActivityBatch.model_validate_json(payload), 2000),
            report_us=measure(build, 500),
        )
    )
)
