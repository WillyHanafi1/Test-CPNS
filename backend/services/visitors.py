"""
Privacy-friendly Visitor Analytics Service (Umami / Plausible inspired).

Architecture:
- Zero tracking cookies and zero raw IP / User-Agent persistence.
- Computes an anonymized monthly-rotating HMAC-SHA256 visitor fingerprint:
  HMAC(SECRET_KEY, f"{ip}|{ua}|{YYYY-MM}")[:32]
  -> Enables exact daily & true monthly unique visitor counts without cross-month tracking.
- Active "Online Now" (5-minute sliding window):
  Redis ZSET (`visitors:online`) with automatic DB `last_seen_at` fallback.
- Durable historical stats (`Hari Ini`, `Bulan Ini`, `Total`, tren harian, top halaman):
  PostgreSQL aggregate tables (`site_daily_stats`, `site_visitor_daily`, `site_page_daily_stats`)
  keyed on Asia/Jakarta (WIB) calendar dates.
"""

from __future__ import annotations

import hashlib
import hmac
import re
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import distinct, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import settings
from backend.core.redis_service import redis_service
from backend.models.models import SiteDailyStats, SitePageDailyStats, SiteVisitorDaily
from backend.services.revenue import BUSINESS_TIMEZONE

ONLINE_ZSET_KEY = "visitors:online:v1"
ONLINE_WINDOW_SECONDS = 300  # 5 minutes active window
PUBLIC_VISITORS_CACHE_KEY = "visitors:public_summary:v1"
PUBLIC_VISITORS_CACHE_TTL = 15
ADMIN_VISITORS_CACHE_PREFIX = "visitors:admin_analytics:v2:"
ADMIN_VISITORS_CACHE_TTL = 30
TRAFFIC_SOURCES_HASH_PREFIX = "visitors:sources:v1:"
LANDING_PAGES_HASH_PREFIX = "visitors:landing:v1:"
ATTRIBUTION_HASH_TTL = 100 * 86400  # 100 days (~covers max 90-day analytics window)

_BOT_PATTERN = re.compile(
    r"(googlebot|bingbot|yandex|baiduspider|ahrefsbot|semrushbot|mj12bot|dotbot|"
    r"petalbot|bytespider|gptbot|claudebot|slurp|duckduckbot|facebookexternalhit|"
    r"twitterbot|slackbot|telegrambot|whatsapp|discordbot|linkedinbot|"
    r"uptimerobot|pingdom|statuscake|curl/|wget/|python-requests/|go-http-client/)",
    re.IGNORECASE,
)

_UUID_SEGMENT_RE = re.compile(
    r"/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=/|$)",
    re.IGNORECASE,
)
_NUMERIC_SEGMENT_RE = re.compile(r"/\d+(?=/|$)")

# Explicit allowlist of normalized public routes to prevent unbounded cardinality/table flooding.
ALLOWED_PUBLIC_PATHS = frozenset({
    "/",
    "/account",
    "/alat/kalkulator-passing-grade-cpns",
    "/analytics",
    "/belajar",
    "/beranda/desain",
    "/catalog",
    "/catalog/[id]",
    "/catalog/upgrade",
    "/dashboard",
    "/donasi",
    "/donasi/desain",
    "/exam/[id]",
    "/exam/[id]/result",
    "/exam/[id]/review",
    "/faq",
    "/forgot-password",
    "/formasi",
    "/formasi/[slug]",
    "/history",
    "/kisi-kisi-skb",
    "/kisi-kisi-skb/[slug]",
    "/leaderboard",
    "/login",
    "/panduan/bank-soal-pdf",
    "/panduan/cara-cepat-tiu",
    "/panduan/cara-cepat-tkp",
    "/panduan/cara-cepat-twk",
    "/panduan/deret-angka-tiu-cpns",
    "/panduan/jebakan-skor-1-tkp-cpns",
    "/panduan/kisi-kisi-skd-twk-tiu-tkp",
    "/panduan/latihan-tiu",
    "/panduan/latihan-tkp",
    "/panduan/latihan-twk",
    "/panduan/pasal-uud-1945-twk-cpns",
    "/panduan/passing-grade-cpns-2026",
    "/panduan/skor-aman-skd-cpns",
    "/panduan/soal-perbandingan-pekerja-tiu",
    "/payment/failed",
    "/payment/success",
    "/privacy",
    "/referral",
    "/register",
    "/reset-password",
    "/session/[id]",
    "/session/[id]/result",
    "/session/[id]/review",
    "/simulasi-gratis",
    "/support",
    "/tentang",
    "/terms",
    "/tips",
    "/ujian/desain",
})

_GOOGLE_HOST_RE = re.compile(r"^(?:[a-z0-9-]+\.)*google\.[a-z]{2,}(?:\.[a-z]{2,})?$")
_YANDEX_HOST_RE = re.compile(r"^(?:[a-z0-9-]+\.)*yandex\.[a-z]{2,}(?:\.[a-z]{2,})?$")

_SELF_REFERRAL_HOSTS = frozenset({
    "tocpns.my.id",
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
})

_UTM_SOURCE_CHANNEL_MAP: dict[str, str] = {
    "google": "organic_google",
    "bing": "organic_bing",
    "duckduckgo": "organic_bing",
    "yahoo": "organic_bing",
    "ecosia": "organic_bing",
    "yandex": "organic_bing",
    "chatgpt": "ai_search",
    "openai": "ai_search",
    "perplexity": "ai_search",
    "claude": "ai_search",
    "gemini": "ai_search",
    "copilot": "ai_search",
    "tiktok": "social_tiktok",
    "instagram": "social_instagram",
    "ig": "social_instagram",
    "youtube": "social_youtube",
    "yt": "social_youtube",
    "x": "social_x",
    "twitter": "social_x",
    "telegram": "messaging",
    "whatsapp": "messaging",
    "wa": "messaging",
    "facebook": "messaging",
    "fb": "messaging",
}


def _host_matches(host: str, domain: str) -> bool:
    return host == domain or host.endswith("." + domain)


def _normalize_referrer_host(raw_host: str | None) -> str:
    if not raw_host:
        return ""
    host = raw_host.strip().lower()
    if not host:
        return ""
    if "://" in host:
        host = host.split("://", 1)[1]
    host = host.split("/", 1)[0].split("?", 1)[0].split("#", 1)[0]
    host = host.split(":", 1)[0].rstrip(".")
    if not host:
        return ""
    if any(_host_matches(host, own) for own in _SELF_REFERRAL_HOSTS):
        return ""
    return host[:128]


def classify_traffic_source(
    referrer_host: str | None,
    utm_source: str | None = None,
) -> str:
    """Classify acquisition channel into bounded privacy-safe buckets."""
    clean_utm = (utm_source or "").strip().lower()[:64]
    if clean_utm in _UTM_SOURCE_CHANNEL_MAP:
        return _UTM_SOURCE_CHANNEL_MAP[clean_utm]

    host = _normalize_referrer_host(referrer_host)
    if host:
        # Check answer engines before generic google.* so gemini.google.com maps to ai_search
        if any(
            _host_matches(host, d)
            for d in (
                "chatgpt.com",
                "perplexity.ai",
                "claude.ai",
                "gemini.google.com",
                "copilot.microsoft.com",
            )
        ):
            return "ai_search"
        if "googlequicksearchbox" in host or _GOOGLE_HOST_RE.match(host):
            return "organic_google"
        if (
            any(
                _host_matches(host, d)
                for d in ("bing.com", "duckduckgo.com", "yahoo.com", "ecosia.org")
            )
            or _YANDEX_HOST_RE.match(host)
        ):
            return "organic_bing"
        if _host_matches(host, "tiktok.com"):
            return "social_tiktok"
        if _host_matches(host, "instagram.com"):
            return "social_instagram"
        if _host_matches(host, "youtube.com") or _host_matches(host, "youtu.be"):
            return "social_youtube"
        if any(_host_matches(host, d) for d in ("x.com", "twitter.com", "t.co")):
            return "social_x"
        if any(
            _host_matches(host, d)
            for d in (
                "t.me",
                "telegram.org",
                "whatsapp.com",
                "wa.me",
                "facebook.com",
                "fb.com",
            )
        ):
            return "messaging"
        return "referral_web"

    if clean_utm:
        return "referral_web"

    return "direct"


def is_bot_user_agent(user_agent: str | None) -> bool:
    if not user_agent:
        return False
    return bool(_BOT_PATTERN.search(user_agent))


def normalize_visit_path(raw_path: str | None) -> str | None:
    """Normalize public frontend route paths; return None for admin/api/unknown paths."""
    if not raw_path:
        return "/"
    path = raw_path.strip().split("?", 1)[0].split("#", 1)[0]
    if not path.startswith("/"):
        path = "/" + path
    path = re.sub(r"/{2,}", "/", path)
    if len(path) > 1 and path.endswith("/"):
        path = path[:-1]

    # Exclude internal admin, api, or static asset paths from public visitor metrics
    if (
        path == "/admin"
        or path.startswith("/admin/")
        or path.startswith("/api/")
        or path.startswith("/_next/")
    ):
        return None

    # Collapse dynamic IDs so top pages stay clean and meaningful
    path = _UUID_SEGMENT_RE.sub("/[id]", path)
    path = _NUMERIC_SEGMENT_RE.sub("/[id]", path)
    if path.startswith("/session/") and path.count("/") >= 2:
        parts = path.split("/")
        parts[2] = "[id]"
        path = "/".join(parts)
    elif path.startswith("/exam/") and path.count("/") >= 2:
        parts = path.split("/")
        parts[2] = "[id]"
        path = "/".join(parts)
    elif path.startswith("/catalog/") and path not in {"/catalog/upgrade"}:
        path = "/catalog/[id]"
    elif path.startswith("/formasi/"):
        parts = path.split("/")
        if len(parts) == 3 and parts[2]:
            path = "/formasi/[slug]"
    elif path.startswith("/kisi-kisi-skb/"):
        parts = path.split("/")
        if len(parts) == 3 and parts[2]:
            path = "/kisi-kisi-skb/[slug]"

    normalized = path[:120]
    if normalized not in ALLOWED_PUBLIC_PATHS:
        return None
    return normalized


def jakarta_today(now_utc: datetime | None = None) -> date:
    ts = now_utc or datetime.now(timezone.utc)
    return ts.astimezone(BUSINESS_TIMEZONE).date()


def _visitor_hmac_key() -> bytes:
    """Derive a domain-separated key from SECRET_KEY instead of reusing the raw JWT signing key."""
    return hashlib.sha256(
        b"tocpns:visitor-analytics:v1:" + settings.SECRET_KEY.encode("utf-8")
    ).digest()


def compute_visitor_hash(ip: str, user_agent: str, visit_date: date) -> str:
    """Monthly-rotating anonymized visitor hash (no PII persisted)."""
    month_salt = visit_date.strftime("%Y-%m")
    payload = f"{ip.strip()}|{(user_agent or '').strip()[:256]}|{month_salt}".encode("utf-8")
    digest = hmac.new(
        _visitor_hmac_key(),
        payload,
        hashlib.sha256,
    ).hexdigest()
    return digest[:32]


def _dialect_insert(db: AsyncSession, model: Any):
    bind = db.get_bind()
    dialect = bind.dialect.name if bind is not None else "postgresql"
    if dialect == "sqlite":
        return sqlite_insert(model)
    return pg_insert(model)


async def _hincrby(r: Any, key: str, field: str, amount: int = 1) -> None:
    """Increment a Redis hash field safely (supports MockRedisService without hincrby)."""
    if hasattr(r, "hincrby"):
        await r.hincrby(key, field, amount)
        return
    if hasattr(r, "hget") and hasattr(r, "hset"):
        current = await r.hget(key, field)
        new_value = (int(current) if current is not None else 0) + amount
        await r.hset(key, field, str(new_value))


async def _touch_online_presence(visitor_hash: str, now_ts: float) -> int | None:
    """Update Redis ZSET active presence and return online count (None if Redis unavailable)."""
    try:
        r = redis_service.redis
        cutoff = now_ts - ONLINE_WINDOW_SECONDS
        await r.zadd(ONLINE_ZSET_KEY, {visitor_hash: now_ts})
        if hasattr(r, "zremrangebyscore"):
            await r.zremrangebyscore(ONLINE_ZSET_KEY, 0, cutoff)
        if hasattr(r, "expire"):
            await r.expire(ONLINE_ZSET_KEY, ONLINE_WINDOW_SECONDS * 3)
        if hasattr(r, "zcard"):
            return int(await r.zcard(ONLINE_ZSET_KEY))
    except Exception:
        return None
    return None


async def get_online_count(db: AsyncSession, now_utc: datetime | None = None) -> int:
    """Get count of unique visitors active in the last 5 minutes (Redis-first with DB fallback)."""
    now = now_utc or datetime.now(timezone.utc)
    now_ts = now.timestamp()
    cutoff_ts = now_ts - ONLINE_WINDOW_SECONDS

    try:
        r = redis_service.redis
        if hasattr(r, "zremrangebyscore") and hasattr(r, "zcard"):
            await r.zremrangebyscore(ONLINE_ZSET_KEY, 0, cutoff_ts)
            count = int(await r.zcard(ONLINE_ZSET_KEY))
            if count > 0:
                return count
    except Exception:
        pass

    cutoff_dt = now - timedelta(seconds=ONLINE_WINDOW_SECONDS)
    db_count = (
        await db.scalar(
            select(func.count(distinct(SiteVisitorDaily.visitor_hash))).where(
                SiteVisitorDaily.last_seen_at >= cutoff_dt
            )
        )
        or 0
    )
    return int(db_count)


async def record_visit(
    db: AsyncSession,
    *,
    ip: str,
    user_agent: str,
    raw_path: str | None,
    heartbeat: bool = False,
    referrer_host: str | None = None,
    utm_source: str | None = None,
) -> dict[str, Any]:
    """Record a public page visit or active heartbeat safely and atomically."""
    if is_bot_user_agent(user_agent):
        return {"recorded": False, "reason": "bot"}

    path = normalize_visit_path(raw_path)
    if path is None:
        return {"recorded": False, "reason": "excluded_path"}

    now = datetime.now(timezone.utc)
    today = jakarta_today(now)
    visitor_hash = compute_visitor_hash(ip, user_agent, today)

    # 1. Always refresh real-time online presence in Redis
    await _touch_online_presence(visitor_hash, now.timestamp())

    # 2. Check / record daily visitor row (atomic upsert)
    visitor_insert = _dialect_insert(db, SiteVisitorDaily).values(
        visit_date=today,
        visitor_hash=visitor_hash,
        first_path=path,
        last_seen_at=now,
    )
    # Try insert-only first to know cleanly whether this is a new unique visitor today
    res = await db.execute(
        visitor_insert.on_conflict_do_nothing(
            index_elements=["visit_date", "visitor_hash"]
        )
    )
    is_new_today = (res.rowcount or 0) > 0

    if not is_new_today:
        # Refresh last_seen_at for DB-backed online fallback
        existing = await db.get(SiteVisitorDaily, (today, visitor_hash))
        if existing is not None:
            existing.last_seen_at = now

    # 3. Heartbeat only keeps online status warm — never inflates pageviews
    if not heartbeat or is_new_today:
        pv_inc = 0 if heartbeat else 1
        uv_inc = 1 if is_new_today else 0

        if pv_inc > 0 or uv_inc > 0:
            daily_stmt = _dialect_insert(db, SiteDailyStats).values(
                stat_date=today,
                pageviews=pv_inc,
                unique_visitors=uv_inc,
                updated_at=now,
            )
            await db.execute(
                daily_stmt.on_conflict_do_update(
                    index_elements=["stat_date"],
                    set_={
                        "pageviews": SiteDailyStats.pageviews + pv_inc,
                        "unique_visitors": SiteDailyStats.unique_visitors + uv_inc,
                        "updated_at": now,
                    },
                )
            )

        if pv_inc > 0:
            page_stmt = _dialect_insert(db, SitePageDailyStats).values(
                stat_date=today,
                path=path,
                pageviews=1,
            )
            await db.execute(
                page_stmt.on_conflict_do_update(
                    index_elements=["stat_date", "path"],
                    set_={"pageviews": SitePageDailyStats.pageviews + 1},
                )
            )

    await db.commit()

    # Record privacy-safe daily acquisition source & entry landing page in Redis hashes
    # and invalidate short summary caches on new visitor so counters feel responsive.
    if is_new_today:
        source_channel = classify_traffic_source(referrer_host, utm_source)
        try:
            r = redis_service.redis
            sources_key = f"{TRAFFIC_SOURCES_HASH_PREFIX}{today.isoformat()}"
            landing_key = f"{LANDING_PAGES_HASH_PREFIX}{today.isoformat()}"
            await _hincrby(r, sources_key, source_channel, 1)
            await _hincrby(r, landing_key, path, 1)
            if hasattr(r, "expire"):
                await r.expire(sources_key, ATTRIBUTION_HASH_TTL)
                await r.expire(landing_key, ATTRIBUTION_HASH_TTL)
        except Exception:
            pass

        try:
            await redis_service.delete_cache(PUBLIC_VISITORS_CACHE_KEY)
            await redis_service.clear_pattern(f"{ADMIN_VISITORS_CACHE_PREFIX}*")
        except Exception:
            pass

    return {"recorded": True, "is_new_today": is_new_today, "path": path}


async def get_public_visitor_summary(db: AsyncSession) -> dict[str, int]:
    """Return lightweight public visitor metrics (online now, today, this month, total)."""
    cached = await redis_service.get_cache(PUBLIC_VISITORS_CACHE_KEY)
    if isinstance(cached, dict) and "month_visitors" in cached:
        # Always compute fresh online_now (<1ms in Redis)
        cached["online_now"] = await get_online_count(db)
        return cached

    now = datetime.now(timezone.utc)
    today = jakarta_today(now)
    month_start = today.replace(day=1)

    online_now = await get_online_count(db, now)

    today_row = await db.get(SiteDailyStats, today)
    today_visitors = int(today_row.unique_visitors) if today_row else 0

    month_distinct = (
        await db.scalar(
            select(func.count(distinct(SiteVisitorDaily.visitor_hash))).where(
                SiteVisitorDaily.visit_date >= month_start,
                SiteVisitorDaily.visit_date <= today,
            )
        )
        or 0
    )
    month_visitors = max(int(month_distinct), today_visitors)

    total_visitors = (
        await db.scalar(select(func.coalesce(func.sum(SiteDailyStats.unique_visitors), 0)))
        or 0
    )

    payload = {
        "online_now": int(online_now),
        "today_visitors": int(today_visitors),
        "month_visitors": int(month_visitors),
        "total_visitors": int(max(int(total_visitors), month_visitors)),
    }
    await redis_service.set_cache(
        PUBLIC_VISITORS_CACHE_KEY, payload, expire=PUBLIC_VISITORS_CACHE_TTL
    )
    return payload


async def get_admin_visitor_analytics(db: AsyncSession, days: int = 30) -> dict[str, Any]:
    """Detailed visitor analytics for Admin Portal (dashboard & analytics page)."""
    clamped_days = max(7, min(int(days), 90))
    cache_key = f"{ADMIN_VISITORS_CACHE_PREFIX}{clamped_days}"
    cached = await redis_service.get_cache(cache_key)
    if (
        isinstance(cached, dict)
        and "daily_trend" in cached
        and "traffic_sources" in cached
        and "top_landing_pages" in cached
    ):
        cached["online_now"] = await get_online_count(db)
        return cached

    now = datetime.now(timezone.utc)
    today = jakarta_today(now)
    yesterday = today - timedelta(days=1)
    month_start = today.replace(day=1)
    range_start = today - timedelta(days=clamped_days - 1)

    online_now = await get_online_count(db, now)

    today_row = await db.get(SiteDailyStats, today)
    yesterday_row = await db.get(SiteDailyStats, yesterday)
    today_visitors = int(today_row.unique_visitors) if today_row else 0
    today_pageviews = int(today_row.pageviews) if today_row else 0
    yesterday_visitors = int(yesterday_row.unique_visitors) if yesterday_row else 0

    month_distinct = (
        await db.scalar(
            select(func.count(distinct(SiteVisitorDaily.visitor_hash))).where(
                SiteVisitorDaily.visit_date >= month_start,
                SiteVisitorDaily.visit_date <= today,
            )
        )
        or 0
    )
    month_visitors = max(int(month_distinct), today_visitors)

    month_pageviews = (
        await db.scalar(
            select(func.coalesce(func.sum(SiteDailyStats.pageviews), 0)).where(
                SiteDailyStats.stat_date >= month_start,
                SiteDailyStats.stat_date <= today,
            )
        )
        or 0
    )

    totals_row = (
        await db.execute(
            select(
                func.coalesce(func.sum(SiteDailyStats.unique_visitors), 0).label("uv"),
                func.coalesce(func.sum(SiteDailyStats.pageviews), 0).label("pv"),
            )
        )
    ).one()
    total_visitors = max(int(totals_row.uv or 0), month_visitors)
    total_pageviews = max(int(totals_row.pv or 0), int(month_pageviews))

    # Daily trend for chart (continuous calendar dates in WIB)
    trend_rows = (
        await db.scalars(
            select(SiteDailyStats)
            .where(
                SiteDailyStats.stat_date >= range_start,
                SiteDailyStats.stat_date <= today,
            )
            .order_by(SiteDailyStats.stat_date.asc())
        )
    ).all()
    trend_map = {r.stat_date: r for r in trend_rows}
    daily_trend = []
    for offset in range(clamped_days):
        d = range_start + timedelta(days=offset)
        r = trend_map.get(d)
        daily_trend.append(
            {
                "date": d.isoformat(),
                "visitors": int(r.unique_visitors) if r else 0,
                "pageviews": int(r.pageviews) if r else 0,
            }
        )

    # Top public pages within selected range
    top_pages_rows = (
        await db.execute(
            select(
                SitePageDailyStats.path,
                func.coalesce(func.sum(SitePageDailyStats.pageviews), 0).label("pv"),
            )
            .where(
                SitePageDailyStats.stat_date >= range_start,
                SitePageDailyStats.stat_date <= today,
            )
            .group_by(SitePageDailyStats.path)
            .order_by(func.sum(SitePageDailyStats.pageviews).desc())
            .limit(8)
        )
    ).all()
    top_pages = [
        {"path": row.path, "pageviews": int(row.pv or 0)}
        for row in top_pages_rows
    ]

    # Acquisition traffic sources aggregated from daily Redis hashes
    source_totals: dict[str, int] = {}
    try:
        r = redis_service.redis
        if hasattr(r, "hgetall"):
            for offset in range(clamped_days):
                d = range_start + timedelta(days=offset)
                raw_sources = await r.hgetall(
                    f"{TRAFFIC_SOURCES_HASH_PREFIX}{d.isoformat()}"
                )
                if isinstance(raw_sources, dict):
                    for src_key, raw_count in raw_sources.items():
                        src = (
                            src_key.decode("utf-8")
                            if isinstance(src_key, bytes)
                            else str(src_key)
                        )
                        try:
                            cnt = int(raw_count)
                        except (TypeError, ValueError):
                            cnt = 0
                        if cnt > 0:
                            source_totals[src] = source_totals.get(src, 0) + cnt
    except Exception:
        source_totals = {}

    traffic_sources = [
        {"source": src, "visitors": cnt}
        for src, cnt in sorted(
            source_totals.items(), key=lambda item: (-item[1], item[0])
        )
    ]

    # Durable entry landing pages queried directly from SiteVisitorDaily.first_path
    landing_rows = (
        await db.execute(
            select(
                SiteVisitorDaily.first_path,
                func.count(SiteVisitorDaily.visitor_hash).label("visitors"),
            )
            .where(
                SiteVisitorDaily.visit_date >= range_start,
                SiteVisitorDaily.visit_date <= today,
                SiteVisitorDaily.first_path.is_not(None),
            )
            .group_by(SiteVisitorDaily.first_path)
            .order_by(func.count(SiteVisitorDaily.visitor_hash).desc())
            .limit(10)
        )
    ).all()
    top_landing_pages = [
        {"path": row.first_path, "visitors": int(row.visitors or 0)}
        for row in landing_rows
        if row.first_path
    ]

    payload = {
        "online_now": int(online_now),
        "today_visitors": int(today_visitors),
        "today_pageviews": int(today_pageviews),
        "yesterday_visitors": int(yesterday_visitors),
        "month_visitors": int(month_visitors),
        "month_pageviews": int(month_pageviews),
        "total_visitors": int(total_visitors),
        "total_pageviews": int(total_pageviews),
        "daily_trend": daily_trend,
        "top_pages": top_pages,
        "traffic_sources": traffic_sources,
        "top_landing_pages": top_landing_pages,
    }
    await redis_service.set_cache(cache_key, payload, expire=ADMIN_VISITORS_CACHE_TTL)
    return payload
