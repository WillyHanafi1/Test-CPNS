"""Render the public TIU guide PDF via the KaTeX + Playwright Chromium renderer."""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GENERATOR = ROOT / "frontend" / "scripts" / "generate-tiu-guide.mjs"
OUTPUT = ROOT / "frontend" / "public" / "panduan" / "cara-cepat-tiu-cpns.pdf"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()

    node = shutil.which("node")
    if not node:
        raise SystemExit("Node.js is required to render the KaTeX TIU guide PDF.")

    cmd = [node, str(GENERATOR), "--output", str(args.output.resolve())]
    result = subprocess.run(cmd, cwd=str(ROOT), check=False)
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
