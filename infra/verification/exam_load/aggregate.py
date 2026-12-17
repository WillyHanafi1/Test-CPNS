import csv
import json
import re
import sys
from collections import Counter, defaultdict

from diagnostics import export
from stats import H, hist, perc, stat

names = [
    "Semua peserta",
    "Ritme stabil",
    "Menjawab cepat",
    "Jaringan seluler",
    "Sering merevisi",
    "Melewati soal",
    "Terputus sementara",
    "Muat ulang",
    "Berganti tab",
    "Konfirmasi hilang",
    "Habis waktu",
    "Submit tersebar",
    "8 detik terakhir",
    "Tepat tenggat",
]


def profile(i):
    return i % 10 + 1


def target(g, i, side):
    return (
        not g
        or profile(i) == g
        or (g > 10 and side.get(i) == ["normal", "last_wave", "deadline"][g - 11])
    )


def pack(v):
    return [perc(v, p) for p in (50, 95, 99)] if v else [None] * 3


def read(label):
    d = hist(label)
    if not d["audit"]:
        return None
    audit, peak, number = d["audit"][0][2:]
    first = d["start"][0][1]
    users, duration, live = d["run"][0][3:6]
    finish = first + 3 + max(4, min(75, users * 0.075)) + duration
    completed = {r[2]: r for r in d["db"]}
    side = {
        i: "deadline" if i % 10 == 9 else "last_wave" if i // 10 % 6 == 0 else "normal"
        for i in completed
    }
    assert all(side[r[2]] == r[3] for r in d["result"])
    bad = Counter()
    status = defaultdict(Counter)
    for r in d["http"]:
        status[r[3]][r[4]] += 1
        if r[4] not in (200, 204):
            bad[r[3]] += 1
    initial = [r for r in d["http"] if r[3] == "burst" and r[8] == 0]
    statuses = Counter(r[4] for r in initial)
    groups = []
    firstsubmit = min(
        [r[1] - r[5] / 1000 for r in d["http"] if r[3] == "submit"] or [finish]
    )
    if d["exception"]:
        print(label, "exceptions", d["exception"][:3])
    print(
        label,
        "groups",
        Counter(side.values()),
        "audit",
        audit,
        "peak",
        peak,
        "phase",
        first,
        finish,
        firstsubmit,
    )
    for g in range(len(names)):
        ids = {i for i in completed if target(g, i, side)}
        saves = [r for r in d["save"] if r[2] in ids and r[3] == "autosave"]
        rev = [r for r in d["save"] if r[2] in ids and r[3] == "revision"]
        wave = [r for r in d["save"] if r[2] in ids and r[3] == "burst"]
        seen = [r for r in d["result"] if r[2] in ids]
        ready = [r for r in d["ready"] if r[2] in ids and r[4] is not None]
        firstphase = [r for r in saves if r[1] < firstsubmit]
        normal = [r for r in saves if r[1] >= firstsubmit]
        rows = dict(
            n=len(ids),
            shown=len(seen),
            over60=sum(r[7] > 60000 for r in seen),
            manual=sum(r[9] > 0 for r in seen),
            subOK=sum(
                r[2] in ids for r in d["http"] if r[3] == "submit" and r[4] == 200
            ),
            acked=sum(int(r[5]) for r in saves),
            attempts=len(saves),
            failed=sum(not r[5] for r in saves),
            missing=len(ids) - len(seen),
            late=sum(r[4] >= 15000 for r in saves),
            sent=sum(r[5] for r in wave),
            firstWaveFail=sum(r[4] != 200 for r in initial if r[2] in ids),
            ready=len(ready),
            limited=sum(not r[4] for r in ready),
            burst=pack([r[4] for r in wave if r[5]]),
            auto=pack([r[4] for r in saves if r[5]]),
            queue=pack([r[6] for r in saves if r[5]]),
            rev=pack([r[4] for r in rev if r[5]]),
            early=pack([r[4] for r in firstphase if r[5]]),
            overlap=pack([r[4] for r in normal if r[5]]),
            submit=pack([r[5] for r in seen]),
            clickLag=pack([r[4] for r in seen]),
            score=pack(
                [r[4] for r in completed.values() if r[2] in ids and r[4] is not None]
            ),
            result=pack([r[7] for r in seen]),
            after=pack([r[6] for r in seen]),
            report=pack([r[3] for r in ready]),
            poll=pack([r[8] for r in seen]),
        )
        rows.update(
            submit_ack=pack(
                [
                    r[5]
                    for r in d["http"]
                    if r[2] in ids and r[3] == "submit" and r[4] == 200 and r[8] == 0
                ]
            ),
            within5=sum(r[7] <= 5000 for r in seen),
            within15=sum(r[7] <= 15000 for r in seen),
            within30=sum(r[7] <= 30000 for r in seen),
            over120=sum(r[7] > 120000 for r in seen),
            autoBefore=sum(r[5] for r in firstphase),
            autoDuring=sum(r[5] for r in normal),
            dbslow=sum(r[2] in ids and (r[4] or 0) > 60000 for r in d["db"]),
            reached=sum(r[2] in ids and r[4] == 200 for r in initial),
            over5=sum(r[4] > 5000 for r in saves),
            neterr=sum(
                r[2] in ids and r[3] == "autosave" and r[4] != 200 for r in d["http"]
            ),
            firstsubmitfail=sum(
                r[2] in ids and r[3] == "submit" and r[4] != 200 and r[8] == 0
                for r in d["http"]
            ),
            firstsubmitlost=len(
                {
                    r[2]
                    for r in d["http"]
                    if r[2] in ids and r[3] == "submit" and r[4] != 200 and r[8] == 0
                }
            ),
            delayed=sum(r[7] > 15000 for r in seen),
            pct_ready=sum(r[7] <= 60000 for r in seen),
        )
        groups.append(rows)
    smp = [
        [
            round(r[1] - finish, 1),
            r[2]["waiting"],
            r[2]["live"],
            r[2]["scored"],
            r[2]["reports"],
        ]
        for r in d["sample"]
    ]
    raw = {}
    for k in number:
        b = [record for record in d["http"] if record[3] == k]
        raw[k] = dict(
            total=len(b),
            time=stat([record[5] for record in b]),
            success=stat([record[5] for record in b if record[4] in (200, 204)]),
            retries=sum(record[8] > 0 for record in b),
            wire=stat([record[6] for record in b if record[6]]),
            bytes=stat([record[7] for record in b if record[4] in (200, 204)]),
            status=status[k],
        )
    cpu = defaultdict(list)
    mem = defaultdict(list)
    for line in (H / (label + "-docker.log")).read_text().splitlines():
        match = re.search(
            "^cpns1000-[a-z0-9]+-(backend|worker|client|postgres|redis|beat)-[^ ]+ ([0-9.]+)% ([0-9.]+)MiB",
            line,
        )
        if match:
            name, c, m = match.groups()
            cpu[name].append(float(c))
            mem[name].append(float(m))
    resources = {
        s: dict(cpu=stat(values), mem=stat(mem[s]), hot=sum(v >= 70 for v in values))
        for s, values in cpu.items()
    }
    print(
        "first wave",
        statuses,
        "first >15s",
        sum(r[5] >= 15000 for r in initial),
        "bad",
        bad,
        "peak waiting",
        max(r[1] for r in smp),
    )
    print("all", groups[0])
    return dict(
        parameters=dict(
            users=users,
            duration=duration,
            live=live,
            preloaded=d["start"][0][-1],
            start=first,
            deadline=round(finish, 3),
            firstSubmitAttempt=round(firstsubmit, 3),
            auditTime=d["audit"][0][1],
        ),
        exceptions=len(d["exception"]),
        unconfirmed=len(d["unconfirmed"]),
        unseen=len(d["unseen"]),
        audit=audit,
        groups=groups,
        peaks=peak,
        raw=raw,
        resources=resources,
        samples=smp,
        burst=dict(
            status=statuses,
            over15=sum(r[5] >= 15000 for r in initial),
            ack15=sum(r[4] < 15000 and r[5] for r in d["save"] if r[3] == "burst"),
        ),
        renderedWrong=sum(r[10] != completed[r[2]][5] for r in d["result"]),
        pollSlow=sum(r[3] == "poll" and r[5] > 2500 for r in d["http"]),
    )


def ui(label):
    path = H / (label + "-browser.json")
    if not path.exists():
        return {}
    runs = json.loads(path.read_text())
    out = {}
    for small in [None, False, True]:
        for v in sorted(set(run["ver"] for run in runs)):
            samples = [
                r
                for run in runs
                if run["ver"] == v and (small is None or run["small"] == small)
                for r in run["samples"]
            ]
            out[str(small) + str(v)] = {
                name: stat([r[3] for r in samples if group is None or r[2] == group])
                for name, group in [("all", None), ("image", True), ("text", False)]
            }
            out[str(small) + str(v)]["dispatch"] = stat([r[4] for r in samples])
    return out


if __name__ == "__main__":
    tags = sys.argv[1:] or ["off", "old", "new"]
    out = {k: read(k) for k in tags}
    if not all(out.values()):
        sys.exit("Missing audit. Inspect the client logs before comparing runs.")
    out["profiles"] = names
    export(tags, out)
    out["browser"] = {k: ui(k) for k in ("control", "oldload", "newload", "offload")}
    score = (
        json.loads((H / "score-browser.json").read_text())
        if (H / "score-browser.json").exists()
        else []
    )
    out["paint"] = {
        str(s): {
            m: stat([r[m] for r in score if r["slow"] == s])
            for m in ("render", "afterSubmit")
        }
        for s in [False, True]
    }
    (H / "summary.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    with (H / "cohorts.csv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            [
                "run",
                "cohort",
                "participants",
                "score_retrieved",
                "over_60s",
                "manual_refresh",
                "metric",
                "p50",
                "p95",
                "p99",
            ]
        )
        for label in tags:
            if out[label]:
                for name, r in zip(names, out[label]["groups"]):
                    for key, val in r.items():
                        if isinstance(val, list):
                            writer.writerow(
                                [
                                    label,
                                    name,
                                    r["n"],
                                    r["shown"],
                                    r["over60"],
                                    r["manual"],
                                    key,
                                    *val,
                                ]
                            )
