import collections
import json
import math
import os
from pathlib import Path

H = Path(os.environ.get("EXAM_LOAD_OUTPUT", Path.cwd()))


def perc(v, p):
    return round(sorted(v)[math.ceil(p * len(v) / 100) - 1], 1) if v else None


def stat(v):
    return [len(v)] + [perc(v, i) for i in [50, 95, 99, 100]]


def hist(label):
    rec = collections.defaultdict(list)
    for record in (H / (label + ".log")).open(encoding="utf-8", errors="ignore"):
        if record.startswith('["'):
            try:
                r = json.loads(record)
            except ValueError:
                continue
            rec[r[0]].append(r)
    return rec
