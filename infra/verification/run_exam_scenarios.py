"""Run the exam drill in a new, internal Compose project with no host ports."""
import argparse
import os
from pathlib import Path
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
IMAGES = {
    "POSTGRES_TEST_IMAGE": "postgres@sha256:81e77a4833487b8132fe4b00bedd39dc3f74b8641e387f19312a48f7de218c2e",
    "REDIS_IMAGE": "redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--users", type=int, default=50)
    parser.add_argument("--concurrency", type=int, default=25)
    parser.add_argument("--local-base", action="store_true",
                        help="Reuse installed dependencies from the local tocpns-dev-backend image")
    parser.add_argument("--suite", choices=("all", "faults", "load", "cases"), default="all")
    args = parser.parse_args()
    if not 1 <= args.users <= 1000 or not 1 <= args.concurrency <= 1000:
        parser.error("users and concurrency must be between 1 and 1000")
    project = "exam-qa-" + uuid.uuid4().hex[:12]
    env = dict(os.environ, **IMAGES, RELEASE_TAG=project)
    image = "ujian-backend:" + project

    def docker(*options, data=None, check=True):
        return subprocess.run(["docker", *options], env=env, cwd=ROOT, input=data,
                              check=check, timeout=1200)

    def compose(*options, **kwargs):
        return docker("compose", "-p", project, "-f", str(HERE / "compose.yml"), *options, **kwargs)

    def exercise(stage):
        print(f"--- {stage} ---", flush=True)
        compose("run", "--rm", "-T", "--no-deps", "backend", "python", "-u", "-", stage,
                str(args.users), str(args.concurrency), data=(HERE / "exam_scenarios.py").read_bytes())

    if args.local_base:
        docker("image", "inspect", "tocpns-dev-backend:latest", "--format", "{{.Id}}")
        docker("build", "--network=none", "-q", "-t", image, "-f", "-", "backend",
               data=b"FROM tocpns-dev-backend:latest\nCOPY . /app/backend/\n")
    else:
        docker("build", "-q", "-t", image, "backend")
    try:
        compose("up", "-d", "--wait", "postgres", "redis")
        compose("exec", "-T", "postgres", "psql", "-q", "-U", "ujian_verify", "-d", "ujian_verify",
                "-v", "ON_ERROR_STOP=1", data=(HERE / "schema-667ecbb432df.sql").read_bytes())
        compose("run", "--rm", "-T", "--no-deps", "backend", "python", "-m", "alembic",
                "-c", "backend/alembic.ini", "upgrade", "head")
        compose("up", "-d", "--wait", "backend")
        exercise("seed")
        if args.suite in ("all", "faults"):
            exercise("without_worker")
            compose("restart", "backend")
            compose("up", "-d", "--wait", "backend")
            exercise("after_restart")
            compose("stop", "redis")
            exercise("without_redis")
            # Start with an empty broker so a persisted Redis dump cannot
            # rescue the scoring job before the reconciler sees it.
            compose("up", "-d", "--wait", "--no-deps", "--force-recreate",
                    "--renew-anon-volumes", "redis")
            compose("up", "-d", "--wait", "worker", "backend")
            exercise("recover")
        else:
            compose("up", "-d", "--wait", "worker")
        if args.suite in ("all", "cases"):
            exercise("cases")
        if args.suite in ("all", "load"):
            exercise("load")
        print("PASS exam drill", flush=True)
    except Exception:
        compose("logs", "--tail", "25", "backend", "worker", "postgres", check=False)
        raise
    finally:
        compose("down", "-v", "--timeout", "5", check=False)
        docker("image", "rm", image, check=False)


if __name__ == "__main__":
    main()
