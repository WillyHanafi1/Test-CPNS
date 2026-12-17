"""Replay the December exam load comparison on a private Docker network only."""

import argparse
import json
import os
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = HERE.parent
ROOT = BASE.parents[1]
SNAPSHOTS = {
    "old": "0e225219e700a5de15907518898eee1cacb4c92d",
    "new": "b3e1b697d856d0ee0737dde9f9070d0d392109eb",
}
IMAGES = {
    "POSTGRES_TEST_IMAGE": "postgres@sha256:20edbde7749f822887a1a022ad526fde0a47d6b2be9a8364433605cf65099416",
    "REDIS_IMAGE": "redis@sha256:8b81dd37ff027bec4e516d41acfbe9fe2460070dc6d4a4570a2ac5b9d59df065",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("variant", choices=["new", "old", "off"])
    parser.add_argument("--users", type=int, default=1000)
    parser.add_argument("--minutes", type=float, default=11)
    parser.add_argument("--live", type=int, default=10)
    parser.add_argument(
        "--head",
        action="store_true",
        help="Test committed HEAD instead of the pinned new revision",
    )
    args = parser.parse_args()
    if not (
        1 <= args.users <= 1000
        and 10 <= args.live <= 110
        and 0.5 <= args.minutes <= 100
        and args.minutes * 60 + max(4, 0.075 * args.users) + 5 + (110 - args.live) * 40
        < 6000
    ):
        parser.error(
            "Require 1–1000 users, 10–110 live questions, and a replay fitting the exam clock"
        )
    if args.head and args.variant == "old":
        parser.error("Use --head for new or off only")
    label = args.variant
    version = "old" if label == "old" else "new"
    sha = "HEAD" if args.head else SNAPSHOTS[version]
    commit = subprocess.check_output(
        ["git", "rev-parse", "--verify", sha], cwd=ROOT, text=True
    ).strip()
    project = "cpns1000-" + uuid.uuid4().hex[:10]
    folder = ROOT / "tmp" / "exam-load" / project
    folder.mkdir(parents=True)
    print(f"{project} | {commit} | {folder}", flush=True)
    (folder / "run.json").write_text(
        json.dumps({**vars(args), "commit": commit, "images": IMAGES}), encoding="utf-8"
    )
    env = {**os.environ, **IMAGES, "RELEASE_TAG": project}
    image = "ujian-backend:" + project
    base = [
        "docker",
        "compose",
        "-p",
        project,
        "-f",
        str(BASE / "compose.yml"),
        "-f",
        str(HERE / "limits.yml"),
    ]
    stop = threading.Event()

    def compose(*commands, data=None, check=True, output=None):
        return subprocess.run(
            [*base, *commands],
            env=env,
            cwd=ROOT,
            input=data,
            check=check,
            stdout=output,
        )

    def monitor():
        with (folder / (label + "-docker.log")).open("w", encoding="utf-8") as fh:
            while not stop.is_set():
                report = subprocess.run(
                    [
                        "docker",
                        "stats",
                        "--no-stream",
                        "--format",
                        "{{.Name}} {{.CPUPerc}} {{.MemUsage}}",
                    ],
                    stdout=subprocess.PIPE,
                    text=True,
                    check=False,
                )
                print(time.time(), file=fh)
                for row in report.stdout.splitlines():
                    if row.startswith(project + "-"):
                        print(row, file=fh, flush=True)
                stop.wait(8)

    archive = subprocess.check_output(
        ["git", "archive", "--format=tar", commit + ":backend"], cwd=ROOT
    )
    subprocess.run(
        ["docker", "build", "-q", "-t", image, "-"], cwd=ROOT, input=archive, check=True
    )
    log = folder / (label + ".log")
    try:
        compose("up", "-d", "--wait", "postgres", "redis")
        compose(
            "exec",
            "-T",
            "postgres",
            "psql",
            "-q",
            "-U",
            "ujian_verify",
            "-d",
            "ujian_verify",
            "-v",
            "ON_ERROR_STOP=1",
            data=(BASE / "schema-667ecbb432df.sql").read_bytes(),
        )
        compose(
            "run",
            "--rm",
            "-T",
            "--no-deps",
            "backend",
            "python",
            "-m",
            "alembic",
            "-c",
            "backend/alembic.ini",
            "upgrade",
            "head",
        )
        compose("up", "-d", "--wait", "backend", "worker")
        compose(
            "run",
            "--rm",
            "-T",
            "--no-deps",
            "client",
            "python",
            "-u",
            "/checks/exam_scenarios.py",
            "seed",
            str(args.users),
            "1",
        )
        compose("up", "-d", "--wait", "beat")
        threading.Thread(target=monitor, daemon=True).start()
        with log.open("wb") as output:
            compose(
                "run",
                "--rm",
                "-T",
                "--no-deps",
                "client",
                "python",
                "-u",
                "/checks/traffic.py",
                version,
                str(args.users),
                str(args.minutes),
                str(args.live),
                label,
                output=output,
            )
        with (folder / (label + "-cpu.json")).open("wb") as output:
            compose(
                "run",
                "--rm",
                "-T",
                "--no-deps",
                "client",
                "python",
                "/checks/cpu.py",
                version,
                output=output,
            )
    finally:
        stop.set()
        compose("down", "-v", "--timeout", "8", check=False)
        subprocess.run(["docker", "image", "rm", image], check=False)
    subprocess.run(
        [sys.executable, str(HERE / "aggregate.py"), label],
        env={**env, "EXAM_LOAD_OUTPUT": str(folder)},
        check=True,
    )
    report = json.loads((folder / "summary.json").read_text(encoding="utf-8"))[label]
    audit = report["audit"]
    if (
        audit["job_ok"] != args.users
        or audit["jobs"] != args.users
        or audit["wrong_stored_score"]
        or audit["wrong_acked"]
        or audit["shown"] != args.users
        or audit["missing_intended"]
        or report["renderedWrong"]
        or audit["score_mismatch"]
        or report["exceptions"]
    ):
        raise SystemExit(
            "The run ended with missing or inconsistent results. Inspect summary.json."
        )


if __name__ == "__main__":
    main()
