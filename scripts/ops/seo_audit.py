"""Automated technical SEO audit and optional Google Search Console 28-day digest.

Designed to run weekly via GitHub Actions or on the production host without daily noise:
- Audits robots.txt, llms.txt, sitemap.xml, every sitemap URL (status, canonical, title,
  meta description, H1, robots noindex, JSON-LD validity, latency), and Soft-404 probes.
- Optionally pulls 28-day vs previous 28-day Search Console performance and quick-win queries
  (positions 8-20) when GSC_SERVICE_ACCOUNT_JSON is provided.
- Sends an HTTPS webhook notification only when critical errors are detected.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

DEFAULT_BASE_URL = "https://tocpns.my.id"
USER_AGENT = "TOCPNS-SEO-Audit/1.0 (+https://tocpns.my.id)"
REQUIRED_DISALLOW_PATHS = ("/api/", "/admin/", "/dashboard", "/exam/", "/session/")
AI_WORD_RE = re.compile(r"\bai\b", re.IGNORECASE)
INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow"
INDEXNOW_KEY_RE = re.compile(r"^[a-zA-Z0-9-]{8,128}$")


@dataclass
class PageMeta:
    title: str = ""
    description: str = ""
    canonical: str = ""
    robots: str = ""
    h1_texts: list[str] = field(default_factory=list)
    json_ld_raw: list[str] = field(default_factory=list)


class SeoHtmlParser(HTMLParser):
    """Lightweight stdlib HTML metadata & JSON-LD extractor."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.meta = PageMeta()
        self._in_title = False
        self._in_h1 = False
        self._in_json_ld = False
        self._title_parts: list[str] = []
        self._h1_parts: list[str] = []
        self._json_ld_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        attr_map = {k.lower(): (v or "").strip() for k, v in attrs}
        if tag_l == "title":
            self._in_title = True
            self._title_parts = []
        elif tag_l == "h1":
            self._in_h1 = True
            self._h1_parts = []
        elif tag_l == "meta":
            name = attr_map.get("name", "").lower()
            content = attr_map.get("content", "")
            if name == "description" and not self.meta.description:
                self.meta.description = content
            elif name == "robots":
                self.meta.robots = (
                    f"{self.meta.robots}, {content}" if self.meta.robots else content
                )
        elif tag_l == "link":
            rels = attr_map.get("rel", "").lower().split()
            if "canonical" in rels and attr_map.get("href") and not self.meta.canonical:
                self.meta.canonical = attr_map["href"]
        elif tag_l == "script":
            script_type = attr_map.get("type", "").lower()
            if "application/ld+json" in script_type:
                self._in_json_ld = True
                self._json_ld_parts = []

    def handle_endtag(self, tag: str) -> None:
        tag_l = tag.lower()
        if tag_l == "title" and self._in_title:
            self._in_title = False
            if not self.meta.title:
                self.meta.title = " ".join("".join(self._title_parts).split())
        elif tag_l == "h1" and self._in_h1:
            self._in_h1 = False
            text = " ".join("".join(self._h1_parts).split())
            if text:
                self.meta.h1_texts.append(text)
        elif tag_l == "script" and self._in_json_ld:
            self._in_json_ld = False
            raw = "".join(self._json_ld_parts).strip()
            if raw:
                self.meta.json_ld_raw.append(raw)

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self._title_parts.append(data)
        if self._in_h1:
            self._h1_parts.append(data)
        if self._in_json_ld:
            self._json_ld_parts.append(data)


def parse_html_meta(html: str) -> PageMeta:
    parser = SeoHtmlParser()
    parser.feed(html)
    parser.close()
    return parser.meta


def parse_sitemap_urls(xml_text: str) -> list[str]:
    root = ET.fromstring(xml_text)
    urls: list[str] = []
    seen: set[str] = set()
    for elem in root.iter():
        if elem.tag.endswith("loc") and elem.text:
            url = elem.text.strip()
            if url and url not in seen:
                seen.add(url)
                urls.append(url)
    return urls


def normalize_url_for_compare(url: str) -> str:
    trimmed = url.strip()
    if trimmed.endswith("/") and len(urlsplit(trimmed).path) > 1:
        return trimmed.rstrip("/")
    parts = urlsplit(trimmed)
    if parts.path == "/":
        return f"{parts.scheme}://{parts.netloc}"
    return trimmed


def fetch_url(url: str, timeout: float = 15.0) -> tuple[int, str, float, str | None]:
    request = Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        method="GET",
    )
    started = time.perf_counter()
    try:
        with urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8", errors="replace")
            elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
            return response.status, body, elapsed_ms, None
    except HTTPError as exc:
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        body = exc.read().decode("utf-8", errors="replace") if exc.fp else ""
        return exc.code, body, elapsed_ms, None
    except (URLError, TimeoutError, OSError) as exc:
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        return 0, "", elapsed_ms, str(exc)


def audit_robots_txt(robots_body: str, base_url: str) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    expected_sitemap = f"{base_url.rstrip('/')}/sitemap.xml"
    if expected_sitemap not in robots_body:
        errors.append(f"robots.txt tidak mencantumkan Sitemap `{expected_sitemap}`.")
    for blocked in REQUIRED_DISALLOW_PATHS:
        if f"Disallow: {blocked}" not in robots_body:
            warnings.append(f"robots.txt tidak mencantumkan `Disallow: {blocked}`.")
    return errors, warnings


def audit_llms_txt(llms_body: str) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    if len(llms_body.strip()) < 100:
        errors.append("llms.txt terlalu pendek atau kosong.")
    if AI_WORD_RE.search(llms_body):
        warnings.append("llms.txt memuat kata standalone 'AI' (periksa kesesuaian kebijakan tanpa AI).")
    return errors, warnings


def audit_page_html(
    url: str, status: int, html: str, latency_ms: float
) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []
    if status != 200:
        errors.append(f"HTTP {status} (diharapkan 200).")
        return {
            "url": url,
            "status": status,
            "latency_ms": latency_ms,
            "errors": errors,
            "warnings": warnings,
        }

    meta = parse_html_meta(html)
    if not meta.title:
        errors.append("Tag `<title>` kosong atau tidak ditemukan.")
    elif len(meta.title) > 75:
        warnings.append(f"`<title>` panjang ({len(meta.title)} karakter).")

    if not meta.description:
        warnings.append("Meta description kosong.")
    elif len(meta.description) < 60 or len(meta.description) > 165:
        warnings.append(
            f"Panjang meta description ({len(meta.description)} karakter) di luar kisaran ideal 60-165."
        )

    if not meta.canonical:
        errors.append("Tag `<link rel=\"canonical\">` tidak ditemukan.")
    else:
        resolved_canonical = urljoin(url, meta.canonical)
        if normalize_url_for_compare(resolved_canonical) != normalize_url_for_compare(url):
            warnings.append(
                f"Canonical (`{resolved_canonical}`) berbeda dari URL sitemap (`{url}`)."
            )

    if "noindex" in meta.robots.lower():
        errors.append("Halaman di sitemap memiliki directive `noindex`.")

    if len(meta.h1_texts) == 0:
        errors.append("Tag `<h1>` tidak ditemukan.")
    elif len(meta.h1_texts) > 1:
        warnings.append(f"Terdapat {len(meta.h1_texts)} tag `<h1>` (idealnya 1).")

    json_ld_types: list[str] = []
    for idx, raw in enumerate(meta.json_ld_raw, start=1):
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, dict) and "@type" in parsed:
                json_ld_types.append(str(parsed["@type"]))
            elif isinstance(parsed, list):
                for entry in parsed:
                    if isinstance(entry, dict) and "@type" in entry:
                        json_ld_types.append(str(entry["@type"]))
        except json.JSONDecodeError as exc:
            errors.append(f"JSON-LD #{idx} tidak valid: {exc.msg}.")

    if latency_ms > 2500:
        warnings.append(f"TTFB/response lambat ({latency_ms:.0f} ms > 2500 ms).")

    return {
        "url": url,
        "status": status,
        "latency_ms": latency_ms,
        "title": meta.title,
        "h1_count": len(meta.h1_texts),
        "json_ld_types": json_ld_types,
        "errors": errors,
        "warnings": warnings,
    }


def fetch_gsc_28d_digest() -> dict[str, Any] | None:
    """Optionally pulls 28d vs prev 28d metrics from Google Search Console API."""
    raw_cred = os.environ.get("GSC_SERVICE_ACCOUNT_JSON", "").strip()
    site_url = os.environ.get("GSC_SITE_URL", "").strip()
    if not raw_cred or not site_url:
        return None

    try:
        from google.oauth2 import service_account  # type: ignore[import-not-found]
        from google.auth.transport.requests import Request as GoogleAuthRequest  # type: ignore[import-not-found]
    except ImportError:
        return {
            "enabled": False,
            "note": "Paket `google-auth` belum terpasang; lewati laporan GSC API.",
        }

    cred_info = (
        json.loads(Path(raw_cred).read_text(encoding="utf-8"))
        if Path(raw_cred).exists()
        else json.loads(raw_cred)
    )
    creds = service_account.Credentials.from_service_account_info(
        cred_info,
        scopes=["https://www.googleapis.com/auth/webmasters.readonly"],
    )
    creds.refresh(GoogleAuthRequest())

    # Account for GSC 3-day processing lag.
    end_curr = date.today() - timedelta(days=3)
    start_curr = end_curr - timedelta(days=27)
    end_prev = start_curr - timedelta(days=1)
    start_prev = end_prev - timedelta(days=27)

    endpoint = (
        "https://www.googleapis.com/webmasters/v3/sites/"
        + site_url.replace(":", "%3A").replace("/", "%2F")
        + "/searchAnalytics/query"
    )

    def query_gsc(payload: dict[str, Any]) -> list[dict[str, Any]]:
        req = Request(
            endpoint,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {creds.token}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data.get("rows", [])

    def summarize(start_d: date, end_d: date) -> dict[str, float]:
        rows = query_gsc(
            {
                "startDate": start_d.isoformat(),
                "endDate": end_d.isoformat(),
                "rowLimit": 1,
            }
        )
        if not rows:
            return {"clicks": 0.0, "impressions": 0.0, "ctr": 0.0, "position": 0.0}
        row = rows[0]
        return {
            "clicks": float(row.get("clicks", 0.0)),
            "impressions": float(row.get("impressions", 0.0)),
            "ctr": round(float(row.get("ctr", 0.0)) * 100, 2),
            "position": round(float(row.get("position", 0.0)), 1),
        }

    curr_summary = summarize(start_curr, end_curr)
    prev_summary = summarize(start_prev, end_prev)

    query_rows = query_gsc(
        {
            "startDate": start_curr.isoformat(),
            "endDate": end_curr.isoformat(),
            "dimensions": ["query"],
            "rowLimit": 100,
        }
    )
    quick_wins = [
        {
            "query": r["keys"][0],
            "clicks": int(r.get("clicks", 0)),
            "impressions": int(r.get("impressions", 0)),
            "ctr": round(float(r.get("ctr", 0.0)) * 100, 2),
            "position": round(float(r.get("position", 0.0)), 1),
        }
        for r in query_rows
        if 8.0 <= float(r.get("position", 0.0)) <= 20.0
    ]
    quick_wins.sort(key=lambda item: item["impressions"], reverse=True)

    return {
        "enabled": True,
        "site_url": site_url,
        "window_current": f"{start_curr.isoformat()} .. {end_curr.isoformat()}",
        "window_previous": f"{start_prev.isoformat()} .. {end_prev.isoformat()}",
        "current": curr_summary,
        "previous": prev_summary,
        "quick_wins": quick_wins[:10],
    }


def run_audit(base_url: str, max_urls: int = 250) -> dict[str, Any]:
    origin = base_url.rstrip("/")
    checked_at = datetime.now(timezone.utc).isoformat()
    global_errors: list[str] = []
    global_warnings: list[str] = []

    # 1. robots.txt
    r_status, r_body, r_ms, r_err = fetch_url(f"{origin}/robots.txt")
    if r_err or r_status != 200:
        global_errors.append(f"Gagal mengambil robots.txt (HTTP {r_status}, {r_err}).")
    else:
        e, w = audit_robots_txt(r_body, origin)
        global_errors.extend(e)
        global_warnings.extend(w)

    # 2. llms.txt
    l_status, l_body, l_ms, l_err = fetch_url(f"{origin}/llms.txt")
    if l_err or l_status != 200:
        global_warnings.append(f"llms.txt tidak dapat diakses (HTTP {l_status}, {l_err}).")
    else:
        e, w = audit_llms_txt(l_body)
        global_errors.extend(e)
        global_warnings.extend(w)

    # 3. sitemap.xml
    s_status, s_body, s_ms, s_err = fetch_url(f"{origin}/sitemap.xml")
    urls: list[str] = []
    if s_err or s_status != 200:
        global_errors.append(f"Gagal mengambil sitemap.xml (HTTP {s_status}, {s_err}).")
    else:
        try:
            urls = parse_sitemap_urls(s_body)
            if not urls:
                global_errors.append("sitemap.xml tidak berisi URL sama sekali.")
        except ET.ParseError as exc:
            global_errors.append(f"sitemap.xml tidak valid secara XML: {exc}")

    # 4. Audit every URL in sitemap (capped by max_urls)
    pages: list[dict[str, Any]] = []
    for url in urls[:max_urls]:
        status, body, latency_ms, err = fetch_url(url)
        if err:
            pages.append(
                {
                    "url": url,
                    "status": 0,
                    "latency_ms": latency_ms,
                    "errors": [f"Koneksi gagal: {err}"],
                    "warnings": [],
                }
            )
            continue
        pages.append(audit_page_html(url, status, body, latency_ms))

    # 5. Soft-404 probe on invalid catalog paths
    soft_404_probes: list[dict[str, Any]] = []
    for probe_path in (
        "/catalog/tidak-ada-paket-seo-probe",
        "/catalog/00000000-0000-0000-0000-000000000000",
    ):
        probe_url = f"{origin}{probe_path}"
        p_status, _, p_ms, p_err = fetch_url(probe_url)
        ok = p_status == 404
        soft_404_probes.append(
            {
                "url": probe_url,
                "status": p_status,
                "latency_ms": p_ms,
                "ok": ok,
                "error": p_err,
            }
        )
        if not ok:
            global_errors.append(
                f"Potensi Soft-404: `{probe_path}` mengembalikan HTTP {p_status} (diharapkan 404)."
            )

    # 6. Optional Google Search Console 28-day digest
    gsc = fetch_gsc_28d_digest()

    total_page_errors = sum(len(p["errors"]) for p in pages)
    total_page_warnings = sum(len(p["warnings"]) for p in pages)
    total_errors = len(global_errors) + total_page_errors
    total_warnings = len(global_warnings) + total_page_warnings

    return {
        "checked_at": checked_at,
        "base_url": origin,
        "status": "attention" if total_errors > 0 else "healthy",
        "summary": {
            "sitemap_urls": len(urls),
            "audited_urls": len(pages),
            "errors": total_errors,
            "warnings": total_warnings,
            "robots_latency_ms": r_ms,
            "llms_latency_ms": l_ms,
            "sitemap_latency_ms": s_ms,
        },
        "global_errors": global_errors,
        "global_warnings": global_warnings,
        "soft_404_probes": soft_404_probes,
        "pages": pages,
        "gsc": gsc,
    }


def format_markdown(report: dict[str, Any]) -> str:
    s = report["summary"]
    lines = [
        f"# Laporan Audit SEO Mingguan — `{report['base_url']}`",
        "",
        f"- **Waktu cek (UTC):** `{report['checked_at']}`",
        f"- **Status:** `{report['status'].upper()}`",
        f"- **URL Sitemap diaudit:** {s['audited_urls']} / {s['sitemap_urls']}",
        f"- **Error kritis:** {s['errors']} · **Peringatan:** {s['warnings']}",
        "",
    ]

    if report["global_errors"]:
        lines.append("## Error Global")
        lines.extend(f"- {item}" for item in report["global_errors"])
        lines.append("")

    if report["global_warnings"]:
        lines.append("## Peringatan Global")
        lines.extend(f"- {item}" for item in report["global_warnings"])
        lines.append("")

    lines.append("## Ringkasan Halaman Sitemap")
    lines.append("")
    lines.append("| URL | HTTP | TTFB (ms) | H1 | Schema | Catatan |")
    lines.append("| :--- | :---: | :---: | :---: | :--- | :--- |")
    for page in report["pages"]:
        notes = [*page["errors"], *page["warnings"]]
        note_text = "; ".join(notes) if notes else "OK"
        schemas = ", ".join(page.get("json_ld_types", [])) or "—"
        path_label = urlsplit(page["url"]).path or "/"
        lines.append(
            f"| `{path_label}` | {page['status']} | {page['latency_ms']:.0f} | "
            f"{page.get('h1_count', 0)} | {schemas} | {note_text} |"
        )
    lines.append("")

    lines.append("## Probe Soft-404")
    lines.append("")
    for probe in report["soft_404_probes"]:
        icon = "OK (404)" if probe["ok"] else f"GAGAL (HTTP {probe['status']})"
        lines.append(f"- `{urlsplit(probe['url']).path}` → **{icon}**")
    lines.append("")

    gsc = report.get("gsc")
    if isinstance(gsc, dict) and gsc.get("enabled"):
        curr = gsc["current"]
        prev = gsc["previous"]
        lines.extend(
            [
                "## Ringkasan Google Search Console (28 Hari vs 28 Hari Sebelumnya)",
                "",
                f"- **Periode sekarang:** `{gsc['window_current']}`",
                f"- **Periode pembanding:** `{gsc['window_previous']}`",
                f"- **Klik:** {int(curr['clicks'])} (sebelumnya {int(prev['clicks'])})",
                f"- **Impresi:** {int(curr['impressions'])} (sebelumnya {int(prev['impressions'])})",
                f"- **CTR:** {curr['ctr']}% (sebelumnya {prev['ctr']}%)",
                f"- **Posisi rata-rata:** {curr['position']} (sebelumnya {prev['position']})",
                "",
            ]
        )
        if gsc.get("quick_wins"):
            lines.append("### Top Quick-Win Queries (Posisi 8–20)")
            lines.append("")
            lines.append("| Query | Impresi | Klik | CTR (%) | Posisi |")
            lines.append("| :--- | :---: | :---: | :---: | :---: |")
            for row in gsc["quick_wins"]:
                lines.append(
                    f"| {row['query']} | {row['impressions']} | {row['clicks']} | "
                    f"{row['ctr']} | {row['position']} |"
                )
            lines.append("")
    else:
        lines.extend(
            [
                "## Google Search Console",
                "",
                "_Belum terhubung. Tambahkan secret `GSC_SERVICE_ACCOUNT_JSON` dan `GSC_SITE_URL` untuk menarik tren 28-hari dan quick-win queries secara otomatis._",
                "",
            ]
        )

    indexnow = report.get("indexnow")
    if isinstance(indexnow, dict):
        lines.extend(["## IndexNow", ""])
        if indexnow.get("skipped"):
            lines.append(f"- _{indexnow.get('reason', 'Dilewati.')}_")
        elif indexnow.get("ok"):
            lines.append(
                f"- **Berhasil (HTTP {indexnow.get('status')}):** {indexnow.get('submitted', 0)} URL dikirim "
                f"(`{indexnow.get('key_location')}`)"
            )
        else:
            lines.append(
                f"- **Gagal (HTTP {indexnow.get('status', 0)}):** "
                f"{indexnow.get('error') or indexnow.get('reason') or 'tidak diketahui'}"
            )
        lines.append("")

    return "\n".join(lines)


def build_indexnow_payload(
    base_url: str, key: str, urls: list[str]
) -> dict[str, Any]:
    cleaned_key = key.strip()
    if not INDEXNOW_KEY_RE.match(cleaned_key):
        raise ValueError("INDEXNOW_KEY harus terdiri dari 8-128 karakter alfanumerik atau tanda hubung.")
    origin = base_url.rstrip("/")
    parsed_origin = urlsplit(origin)
    host = parsed_origin.netloc
    if not parsed_origin.scheme or not host:
        raise ValueError(f"base_url tidak valid untuk IndexNow: {base_url!r}")

    deduped_urls: list[str] = []
    seen: set[str] = set()
    for raw_url in urls:
        cleaned = raw_url.strip()
        if not cleaned or cleaned in seen:
            continue
        if urlsplit(cleaned).netloc != host:
            continue
        seen.add(cleaned)
        deduped_urls.append(cleaned)
        if len(deduped_urls) >= 10_000:
            break

    return {
        "host": host,
        "key": cleaned_key,
        "keyLocation": f"{origin}/indexnow-key.txt",
        "urlList": deduped_urls,
    }


def ping_indexnow(
    base_url: str, key: str, urls: list[str], timeout: float = 15.0
) -> dict[str, Any]:
    cleaned_key = (key or "").strip()
    if not cleaned_key:
        return {
            "enabled": False,
            "skipped": True,
            "reason": "INDEXNOW_KEY tidak diatur; ping IndexNow dilewati.",
        }

    payload = build_indexnow_payload(base_url, cleaned_key, urls)
    if not payload["urlList"]:
        return {
            "enabled": True,
            "ok": False,
            "submitted": 0,
            "key_location": payload["keyLocation"],
            "reason": "Tidak ada URL valid untuk dikirim ke IndexNow.",
        }

    req = Request(
        INDEXNOW_ENDPOINT,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    try:
        with urlopen(req, timeout=timeout) as resp:
            status = int(resp.status)
            return {
                "enabled": True,
                "ok": 200 <= status < 300,
                "status": status,
                "submitted": len(payload["urlList"]),
                "key_location": payload["keyLocation"],
            }
    except HTTPError as exc:
        return {
            "enabled": True,
            "ok": False,
            "status": int(exc.code),
            "submitted": len(payload["urlList"]),
            "key_location": payload["keyLocation"],
            "error": str(exc),
        }
    except (URLError, TimeoutError, OSError) as exc:
        return {
            "enabled": True,
            "ok": False,
            "status": 0,
            "submitted": len(payload["urlList"]),
            "key_location": payload["keyLocation"],
            "error": str(exc),
        }


def send_webhook_alert(report: dict[str, Any], webhook_url: str) -> None:
    if not webhook_url or report["summary"]["errors"] == 0:
        return
    if urlsplit(webhook_url).scheme != "https":
        raise ValueError("SEO alert webhook must use HTTPS")
    summary = report["summary"]
    text = (
        f"TOCPNS SEO Audit ({report['base_url']}): ditemukan {summary['errors']} error kritis "
        f"dan {summary['warnings']} peringatan pada {summary['audited_urls']} URL sitemap."
    )
    req = Request(
        webhook_url,
        data=json.dumps({"text": text}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=15) as resp:
        if resp.status >= 300:
            raise RuntimeError(f"Webhook delivery failed with HTTP {resp.status}")


def main() -> int:
    parser = argparse.ArgumentParser(description="TOCPNS weekly technical SEO audit")
    parser.add_argument("--base-url", default=os.environ.get("SEO_BASE_URL", DEFAULT_BASE_URL))
    parser.add_argument("--max-urls", type=int, default=250)
    parser.add_argument("--markdown-out", default="")
    parser.add_argument("--json-out", default="")
    parser.add_argument("--fail-on-error", action="store_true")
    parser.add_argument(
        "--ping-indexnow",
        action="store_true",
        help="Submit audited HTTP 200 sitemap URLs to IndexNow when INDEXNOW_KEY is set",
    )
    args = parser.parse_args()

    report = run_audit(args.base_url, max_urls=args.max_urls)
    if args.ping_indexnow:
        indexnow_key = os.environ.get("INDEXNOW_KEY", "").strip()
        ok_urls = [page["url"] for page in report["pages"] if page.get("status") == 200]
        report["indexnow"] = ping_indexnow(args.base_url, indexnow_key, ok_urls)

    markdown = format_markdown(report)

    if args.markdown_out:
        out_path = Path(args.markdown_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(markdown, encoding="utf-8")

    if args.json_out:
        json_path = Path(args.json_out)
        json_path.parent.mkdir(parents=True, exist_ok=True)
        json_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    webhook_url = os.environ.get("SEO_ALERT_WEBHOOK_URL", "").strip()
    if webhook_url:
        send_webhook_alert(report, webhook_url)

    print(markdown)
    if args.fail_on_error and report["summary"]["errors"] > 0:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
