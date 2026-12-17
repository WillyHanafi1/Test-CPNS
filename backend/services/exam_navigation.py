"""Anonymous daily navigation histograms. No session, account or question identifiers."""
from collections import Counter
from datetime import datetime, timezone, timedelta
import logging
from typing import Annotated, Literal

from async_timeout import timeout
from pydantic import BaseModel, ConfigDict, Field

from backend.core.redis_service import redis_service

logger = logging.getLogger(__name__)
Route = Literal["button", "keyboard", "map", "sidebar", "dialog"]
Millis = Annotated[int, Field(ge=0, le=30_000, strict=True)]
Count = Annotated[int, Field(ge=0, le=4096, strict=True)]
WIB = timezone(timedelta(hours=7))


class Navigation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    map_ms: int = Field(strict=True, ge=0, le=86_400_000)
    same: Count
    changed: Count
    # None denotes an interrupted navigation or a failed image.
    samples: list[tuple[Route, Millis | None]] = Field(max_length=512)

    def menu(self):
        return self.model_dump(exclude={"samples"})


class ReportUsage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # One exit per viewed result. No URL, session ID, or question-level data.
    priority_visible: bool = Field(strict=True)
    destination: Literal["priority", "ordinary", "other"]
    score_ms: Annotated[int, Field(ge=0, le=120_000, strict=True)] | None


def _key(day, namespace):
    return f"exam_{namespace}:v1:{day.isoformat()}"


async def record_usage(payload: ReportUsage):
    counts = Counter({"views": 1, payload.destination: 1})
    if payload.priority_visible:
        counts["exposed"] += 1
        if payload.destination == "priority":
            counts["opened"] += 1
    if payload.score_ms is not None:
        counts[f"score:{((payload.score_ms + 99) // 100) * 100}"] += 1
    await _increment("report", counts)


async def record_samples(samples):
    if not samples:
        return
    # Quantize upward to 10 ms so the cardinality stays bounded.
    counts = Counter(f"{route}:{-1 if ms is None else ((ms + 9) // 10) * 10}" for route, ms in samples)
    await _increment("nav", counts)


async def _increment(namespace, counts):
    try:
        async with timeout(1):
            key = _key(datetime.now(WIB).date(), namespace)
            pipe = redis_service.redis.pipeline(transaction=True)
            for field, value in counts.items():
                pipe.hincrby(key, field, value)
            pipe.expire(key, 7 * 86400)
            await pipe.execute()
    except Exception as exc:
        logger.warning("Navigation metrics unavailable: %s", type(exc).__name__)


def summarize_navigation(histograms):
    routes = {}
    for values in histograms:
        for field, count in values.items():
            route, bucket = field.split(":")
            routes.setdefault(route, Counter())[int(bucket)] += int(count)
    output = []
    for route, counts in sorted(routes.items()):
        canceled = counts.pop(-1, 0)
        total = sum(counts.values())
        def percentile(pct):
            if total < 20:
                return None
            seen = 0
            for ms in sorted(counts):
                seen += counts[ms]
                if seen * 100 >= total * pct:
                    return ms
        output.append({"route": route, "count": total, "canceled": canceled,
                       "median_ms": percentile(50), "p95_ms": percentile(95)})
    return output


def summarize_usage(histograms):
    totals = Counter()
    score_bins = []
    for values in histograms:
        totals.update({key: int(n) for key, n in values.items() if not key.startswith("score:")})
        score_bins.append({k: n for k, n in values.items() if k.startswith("score:")})
    scores = summarize_navigation(score_bins)
    return {**{field: totals[field] for field in ("views", "ordinary", "exposed", "opened")},
            "score_p95_ms": scores[0]["p95_ms"] if scores else None}


async def navigation_stats():
    today = datetime.now(WIB).date()
    try:
        async with timeout(1):
            pipe = redis_service.redis.pipeline(transaction=False)
            for namespace in ("nav", "report"):
                for days in range(7):
                    pipe.hgetall(_key(today - timedelta(days=days), namespace))
            values = await pipe.execute()
            return {"routes": summarize_navigation(values[:7]), "usage": summarize_usage(values[7:])}
    except Exception:
        return {"routes": None, "usage": None}
