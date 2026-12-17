"""Export only anonymous simulated observations, never headers, paths or bodies."""

import csv
import math
from collections import Counter, defaultdict

from stats import H, hist, perc


def export(tags, summary):
    with (
        (H / "participants.csv").open("w", encoding="utf-8", newline="") as people,
        (H / "windows.csv").open("w", encoding="utf-8", newline="") as windows,
    ):
        p = csv.writer(people, lineterminator="\n")
        w = csv.writer(windows, lineterminator="\n")
        p.writerow(
            [
                "run",
                "vu",
                "profile",
                "plan",
                "stored_answers",
                "score_job_ms",
                "stop_reason",
                "burst_ms",
                "autosaves",
                "autosave_failed",
                "max_autosave_ms",
                "max_queue_ms",
                "submit_http_statuses",
                "click_vs_deadline_s",
                "submit_ms",
                "received_ms",
                "poll_cycles",
                "refreshes",
                "final_http_statuses",
                "analysis_state",
                "analysis_after_score_ms",
            ]
        )
        w.writerow(
            [
                "run",
                "from_deadline_s",
                "until_deadline_s",
                "operation",
                "requests_ended",
                "success",
                "503",
                "timeout",
                "others",
                "retry",
                "success_p50_ms",
                "success_p95_ms",
                "max_ms",
            ]
        )
        for label in tags:
            if not summary[label]:
                continue
            d = hist(label)
            deadline = summary[label]["parameters"]["deadline"]
            saves = defaultdict(list)
            calls = defaultdict(list)
            slots = defaultdict(list)
            for r in d["http"]:
                calls[r[2], r[3]].append(str(r[4]))
                slots[math.floor((r[1] - deadline) / 30) * 30, r[3]].append(r)
            for r in d["save"]:
                if r[3] == "autosave":
                    saves[r[2]].append(r)
            wave = {r[2]: r[4] for r in d["save"] if r[3] == "burst" and r[5]}
            result = {r[2]: r for r in d["result"]}
            ready = {r[2]: r for r in d["ready"]}
            reason = {
                r[2]: name
                for name in ("unconfirmed", "unseen", "exception")
                for r in d[name]
            }
            for row in sorted(d["db"], key=lambda r: r[2]):
                i = row[2]
                obs, ana = result.get(i), ready.get(i)
                side = (
                    "deadline"
                    if i % 10 == 9
                    else "last_wave"
                    if i // 10 % 6 == 0
                    else "normal"
                )
                state = (
                    "not_requested"
                    if not ana
                    else {True: "usable", False: "limited", None: "absent_or_failed"}[
                        ana[4]
                    ]
                )
                p.writerow(
                    [
                        label,
                        i,
                        summary["profiles"][1 + i % 10],
                        side,
                        row[3],
                        row[4],
                        reason.get(i, "received" if obs else "unknown"),
                        wave.get(i),
                        len(saves[i]),
                        sum(not r[5] for r in saves[i]),
                        max((r[4] for r in saves[i] if r[5]), default=None),
                        max((r[6] for r in saves[i] if r[5]), default=None),
                        "|".join(calls[i, "submit"]),
                        round(obs[1] - obs[7] / 1000 - deadline, 3) if obs else None,
                        obs[5] if obs else None,
                        obs[7] if obs else None,
                        obs[8] if obs else None,
                        obs[9] if obs else None,
                        "|".join(calls[i, "final"]),
                        state,
                        ana[3] if ana else None,
                    ]
                )
            for (t, name), items in sorted(slots.items()):
                status = Counter(item[4] for item in items)
                good = [r[5] for r in items if r[4] in (200, 204)]
                timed = sum(
                    n for code, n in status.items() if "timeout" in str(code).lower()
                )
                w.writerow(
                    [
                        label,
                        t,
                        t + 30,
                        name,
                        len(items),
                        len(good),
                        status[503],
                        timed,
                        len(items) - len(good) - status[503] - timed,
                        sum(r[8] > 0 for r in items),
                        perc(good, 50),
                        perc(good, 95),
                        max(r[5] for r in items),
                    ]
                )
