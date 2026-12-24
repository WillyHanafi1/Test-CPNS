"""Tests for privacy-friendly visitor analytics (online now, daily/monthly uniques, top pages, attribution, bot filtering)."""
from backend.services.visitors import (
    classify_traffic_source,
    is_bot_user_agent,
    normalize_visit_path,
)
from backend.tests.conftest import login_and_get_cookies


def test_path_normalization_and_bot_detection():
    assert normalize_visit_path("/") == "/"
    assert normalize_visit_path("/catalog?page=2#top") == "/catalog"
    assert normalize_visit_path("/catalog/upgrade") == "/catalog/upgrade"
    assert normalize_visit_path("/panduan/passing-grade-cpns-2026") == "/panduan/passing-grade-cpns-2026"
    assert normalize_visit_path("/panduan/kisi-kisi-skd-twk-tiu-tkp") == "/panduan/kisi-kisi-skd-twk-tiu-tkp"
    assert normalize_visit_path("/simulasi-gratis") == "/simulasi-gratis"
    assert normalize_visit_path("/alat/kalkulator-passing-grade-cpns") == "/alat/kalkulator-passing-grade-cpns"
    assert normalize_visit_path("/belajar") == "/belajar"
    assert normalize_visit_path("/referral") == "/referral"
    assert normalize_visit_path("/tentang") == "/tentang"
    assert normalize_visit_path("/formasi") == "/formasi"
    assert normalize_visit_path("/formasi/") == "/formasi"
    assert normalize_visit_path("/formasi/kementerian-agama") == "/formasi/[slug]"
    assert normalize_visit_path("/formasi/kementerian-agama/nested") is None
    assert normalize_visit_path("/kisi-kisi-skb") == "/kisi-kisi-skb"
    assert normalize_visit_path("/kisi-kisi-skb/perencana-ahli-pertama") == "/kisi-kisi-skb/[slug]"
    assert normalize_visit_path("/kisi-kisi-skb/a/b") is None
    for seo_guide in (
        "/panduan/bank-soal-pdf",
        "/panduan/cara-cepat-tiu",
        "/panduan/cara-cepat-tkp",
        "/panduan/cara-cepat-twk",
        "/panduan/deret-angka-tiu-cpns",
        "/panduan/jebakan-skor-1-tkp-cpns",
        "/panduan/latihan-tiu",
        "/panduan/latihan-tkp",
        "/panduan/latihan-twk",
        "/panduan/pasal-uud-1945-twk-cpns",
        "/panduan/skor-aman-skd-cpns",
        "/panduan/soal-perbandingan-pekerja-tiu",
    ):
        assert normalize_visit_path(seo_guide) == seo_guide
    assert normalize_visit_path("/catalog/550e8400-e29b-41d4-a716-446655440000") == "/catalog/[id]"
    assert normalize_visit_path("/session/abc123/result") == "/session/[id]/result"
    assert normalize_visit_path("/admin") is None
    assert normalize_visit_path("/admin/analytics") is None
    assert normalize_visit_path("/api/v1/public/stats") is None

    assert is_bot_user_agent("Mozilla/5.0 (compatible; Googlebot/2.1)") is True
    assert is_bot_user_agent("curl/8.4.0") is True
    assert is_bot_user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0") is False


def test_classify_traffic_source_all_channels_and_self_referrals():
    assert classify_traffic_source("www.google.com", None) == "organic_google"
    assert classify_traffic_source("www.google.co.id", None) == "organic_google"
    assert classify_traffic_source("com.google.android.googlequicksearchbox", None) == "organic_google"

    assert classify_traffic_source("www.bing.com", None) == "organic_bing"
    assert classify_traffic_source("duckduckgo.com", None) == "organic_bing"
    assert classify_traffic_source("id.search.yahoo.com", None) == "organic_bing"
    assert classify_traffic_source("www.ecosia.org", None) == "organic_bing"
    assert classify_traffic_source("yandex.ru", None) == "organic_bing"

    assert classify_traffic_source("chatgpt.com", None) == "ai_search"
    assert classify_traffic_source("www.perplexity.ai", None) == "ai_search"
    assert classify_traffic_source("claude.ai", None) == "ai_search"
    assert classify_traffic_source("gemini.google.com", None) == "ai_search"
    assert classify_traffic_source("copilot.microsoft.com", None) == "ai_search"

    assert classify_traffic_source("www.tiktok.com", None) == "social_tiktok"
    assert classify_traffic_source("l.instagram.com", None) == "social_instagram"
    assert classify_traffic_source("www.youtube.com", None) == "social_youtube"
    assert classify_traffic_source("youtu.be", None) == "social_youtube"
    assert classify_traffic_source("x.com", None) == "social_x"
    assert classify_traffic_source("twitter.com", None) == "social_x"
    assert classify_traffic_source("t.co", None) == "social_x"

    assert classify_traffic_source("t.me", None) == "messaging"
    assert classify_traffic_source("web.telegram.org", None) == "messaging"
    assert classify_traffic_source("web.whatsapp.com", None) == "messaging"
    assert classify_traffic_source("wa.me", None) == "messaging"
    assert classify_traffic_source("m.facebook.com", None) == "messaging"
    assert classify_traffic_source("fb.com", None) == "messaging"

    assert classify_traffic_source("kompas.com", None) == "referral_web"
    assert classify_traffic_source(None, "newsletter_cpns") == "referral_web"
    assert classify_traffic_source(None, "tiktok") == "social_tiktok"

    # Self-referrals and empty values collapse to direct
    assert classify_traffic_source("tocpns.my.id", None) == "direct"
    assert classify_traffic_source("www.tocpns.my.id", None) == "direct"
    assert classify_traffic_source("localhost", None) == "direct"
    assert classify_traffic_source("127.0.0.1", None) == "direct"
    assert classify_traffic_source(None, None) == "direct"
    assert classify_traffic_source("", "") == "direct"


async def test_visitor_beacon_dedup_heartbeat_and_admin_analytics(client, admin_user, test_user):
    ua_a = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0"
    ua_b = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1"

    # 1. Bot is ignored
    bot_res = await client.post(
        "/api/v1/public/visit",
        json={"path": "/", "heartbeat": False},
        headers={"User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)"},
    )
    assert bot_res.status_code == 200
    assert bot_res.json()["recorded"] is False

    # 2. Admin path is excluded
    adm_path = await client.post(
        "/api/v1/public/visit",
        json={"path": "/admin/users", "heartbeat": False},
        headers={"User-Agent": ua_a},
    )
    assert adm_path.status_code == 200
    assert adm_path.json()["recorded"] is False

    # 3. Visitor A visits /panduan/deret-angka-tiu-cpns (from Google) then /catalog then sends heartbeat
    v1 = await client.post(
        "/api/v1/public/visit",
        json={
            "path": "/panduan/deret-angka-tiu-cpns",
            "heartbeat": False,
            "referrer_host": "www.google.co.id",
        },
        headers={"User-Agent": ua_a},
    )
    assert v1.status_code == 200
    assert v1.json()["recorded"] is True
    assert v1.json()["is_new_today"] is True

    v2 = await client.post(
        "/api/v1/public/visit",
        json={"path": "/catalog/550e8400-e29b-41d4-a716-446655440000", "heartbeat": False},
        headers={"User-Agent": ua_a},
    )
    assert v2.status_code == 200
    assert v2.json()["is_new_today"] is False
    assert v2.json()["path"] == "/catalog/[id]"

    hb = await client.post(
        "/api/v1/public/visit",
        json={"path": "/catalog", "heartbeat": True},
        headers={"User-Agent": ua_a},
    )
    assert hb.status_code == 200
    assert hb.json()["recorded"] is True

    # 4. Visitor B (distinct UA) lands on /simulasi-gratis via utm_source=tiktok
    v3 = await client.post(
        "/api/v1/public/visit",
        json={
            "path": "/simulasi-gratis",
            "heartbeat": False,
            "utm_source": "tiktok",
        },
        headers={"User-Agent": ua_b},
    )
    assert v3.status_code == 200
    assert v3.json()["is_new_today"] is True

    # 5. Public visitor summary returns accurate aggregate counts
    pub = await client.get("/api/v1/public/visitors")
    assert pub.status_code == 200
    pub_data = pub.json()
    assert pub_data["online_now"] == 2
    assert pub_data["today_visitors"] == 2
    assert pub_data["month_visitors"] == 2
    assert pub_data["total_visitors"] == 2

    # 6. Admin analytics endpoint rejects non-admin users
    unauth = await client.get("/api/v1/admin/analytics/visitors")
    assert unauth.status_code in (401, 403)

    await login_and_get_cookies(client, test_user.email, "TestPassword123")
    part_res = await client.get("/api/v1/admin/analytics/visitors")
    assert part_res.status_code == 403

    # 7. Admin receives full visitor trend, normalized top pages, traffic_sources & top_landing_pages
    await login_and_get_cookies(client, admin_user.email, "AdminPassword123")
    adm = await client.get("/api/v1/admin/analytics/visitors?days=14")
    assert adm.status_code == 200, adm.text
    body = adm.json()
    assert body["online_now"] == 2
    assert body["today_visitors"] == 2
    assert body["today_pageviews"] == 3  # 1 guide + 1 catalog + 1 simulasi-gratis, heartbeat excluded
    assert body["month_visitors"] == 2
    assert body["month_pageviews"] == 3
    assert body["total_visitors"] == 2
    assert body["total_pageviews"] == 3
    assert len(body["daily_trend"]) == 14
    assert body["daily_trend"][-1]["visitors"] == 2
    assert body["daily_trend"][-1]["pageviews"] == 3
    top_map = {item["path"]: item["pageviews"] for item in body["top_pages"]}
    assert top_map["/panduan/deret-angka-tiu-cpns"] == 1
    assert top_map["/simulasi-gratis"] == 1
    assert top_map["/catalog/[id]"] == 1

    sources_map = {item["source"]: item["visitors"] for item in body["traffic_sources"]}
    assert sources_map["organic_google"] == 1
    assert sources_map["social_tiktok"] == 1

    landing_map = {item["path"]: item["visitors"] for item in body["top_landing_pages"]}
    assert landing_map["/panduan/deret-angka-tiu-cpns"] == 1
    assert landing_map["/simulasi-gratis"] == 1
    assert "/catalog/[id]" not in landing_map


def test_all_rate_limited_routes_declare_response_parameter():
    """With slowapi headers_enabled=True, every @limiter.limit endpoint returning a dict needs `response: Response`."""
    import inspect
    from fastapi.routing import APIRoute
    from backend.main import app
    from backend.core.rate_limiter import limiter

    assert limiter._headers_enabled is True
    missing = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        endpoint = route.endpoint
        func_key = f"{endpoint.__module__}.{endpoint.__name__}"
        if func_key in limiter._route_limits:
            params = inspect.signature(endpoint).parameters
            if "response" not in params:
                missing.append(f"{route.path} ({func_key})")
    assert missing == [], f"Rate-limited routes missing `response: Response`: {missing}"


async def test_public_visit_succeeds_when_rate_limiter_is_enabled(client):
    from limits.storage import MemoryStorage
    from limits.strategies import FixedWindowRateLimiter
    from backend.core.rate_limiter import limiter

    prev_enabled = limiter.enabled
    prev_storage = limiter._storage
    prev_limiter = limiter._limiter
    limiter._storage = MemoryStorage()
    limiter._limiter = FixedWindowRateLimiter(limiter._storage)
    limiter.enabled = True
    try:
        resp = await client.post(
            "/api/v1/public/visit",
            json={"path": "/panduan/passing-grade-cpns-2026", "heartbeat": False},
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"},
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["recorded"] is True
        assert resp.json()["path"] == "/panduan/passing-grade-cpns-2026"
        assert "X-RateLimit-Limit" in resp.headers
    finally:
        limiter.enabled = prev_enabled
        limiter._storage = prev_storage
        limiter._limiter = prev_limiter
