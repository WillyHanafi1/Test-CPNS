import importlib.util
from pathlib import Path
import sys
import unittest

MODULE_PATH = Path(__file__).resolve().parents[1] / "seo_audit.py"
SPEC = importlib.util.spec_from_file_location("seo_audit", MODULE_PATH)
assert SPEC and SPEC.loader
seo_audit = importlib.util.module_from_spec(SPEC)
sys.modules["seo_audit"] = seo_audit
SPEC.loader.exec_module(seo_audit)


SAMPLE_HTML = """<!doctype html>
<html lang="id">
<head>
  <title>Kalkulator Passing Grade SKD CPNS 2026 | TOCPNS</title>
  <meta name="description" content="Hitung skor TWK, TIU, TKP dan cek otomatis kelulusan passing grade SKD CPNS 2026 untuk jalur umum dan kebutuhan khusus." />
  <link rel="canonical" href="https://tocpns.my.id/alat/kalkulator-passing-grade-cpns" />
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"TOCPNS"}</script>
</head>
<body>
  <h1>Kalkulator Passing Grade SKD CPNS 2026</h1>
</body>
</html>
"""


class SeoAuditTests(unittest.TestCase):
    def test_parse_html_meta_extracts_tags_and_schema(self):
        meta = seo_audit.parse_html_meta(SAMPLE_HTML)
        self.assertEqual(meta.title, "Kalkulator Passing Grade SKD CPNS 2026 | TOCPNS")
        self.assertIn("passing grade SKD CPNS 2026", meta.description)
        self.assertEqual(
            meta.canonical, "https://tocpns.my.id/alat/kalkulator-passing-grade-cpns"
        )
        self.assertEqual(meta.h1_texts, ["Kalkulator Passing Grade SKD CPNS 2026"])
        self.assertEqual(len(meta.json_ld_raw), 1)

    def test_audit_page_html_passes_clean_page(self):
        result = seo_audit.audit_page_html(
            "https://tocpns.my.id/alat/kalkulator-passing-grade-cpns",
            200,
            SAMPLE_HTML,
            180.0,
        )
        self.assertEqual(result["errors"], [])
        self.assertEqual(result["warnings"], [])
        self.assertEqual(result["json_ld_types"], ["WebApplication"])

    def test_audit_page_html_flags_noindex_missing_h1_and_bad_jsonld(self):
        broken = """<html><head>
        <meta name="robots" content="noindex, nofollow" />
        <script type="application/ld+json">{bad json</script>
        </head><body><p>Tanpa H1</p></body></html>"""
        result = seo_audit.audit_page_html("https://tocpns.my.id/test", 200, broken, 100.0)
        joined = " ".join(result["errors"])
        self.assertIn("<title>", joined)
        self.assertIn("canonical", joined)
        self.assertIn("noindex", joined)
        self.assertIn("<h1>", joined)
        self.assertIn("JSON-LD", joined)

    def test_parse_sitemap_urls_deduplicates(self):
        xml = """<?xml version="1.0" encoding="UTF-8"?>
        <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <url><loc>https://tocpns.my.id/</loc></url>
          <url><loc>https://tocpns.my.id/catalog</loc></url>
          <url><loc>https://tocpns.my.id/catalog</loc></url>
        </urlset>"""
        self.assertEqual(
            seo_audit.parse_sitemap_urls(xml),
            ["https://tocpns.my.id/", "https://tocpns.my.id/catalog"],
        )

    def test_audit_robots_and_llms_checks(self):
        robots_ok = (
            "User-Agent: *\nAllow: /\n"
            "Disallow: /api/\nDisallow: /admin/\nDisallow: /dashboard\n"
            "Disallow: /exam/\nDisallow: /session/\n"
            "Sitemap: https://tocpns.my.id/sitemap.xml\n"
        )
        errors, warnings = seo_audit.audit_robots_txt(robots_ok, "https://tocpns.my.id")
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

        llms_errors, llms_warnings = seo_audit.audit_llms_txt(
            "# TOCPNS\n" + ("Simulasi CAT SKD CPNS 2026 tanpa klaim fitur generatif. " * 4)
        )
        self.assertEqual(llms_errors, [])
        self.assertEqual(llms_warnings, [])

        _, ai_warnings = seo_audit.audit_llms_txt(
            "# TOCPNS\n" + ("Platform latihan CPNS dengan bantuan AI untuk pembahasan. " * 4)
        )
        self.assertEqual(len(ai_warnings), 1)

    def test_format_markdown_includes_summary_and_probes(self):
        report = {
            "checked_at": "2026-12-24T01:00:00+00:00",
            "base_url": "https://tocpns.my.id",
            "status": "healthy",
            "summary": {
                "sitemap_urls": 1,
                "audited_urls": 1,
                "errors": 0,
                "warnings": 0,
                "robots_latency_ms": 50.0,
                "llms_latency_ms": 40.0,
                "sitemap_latency_ms": 60.0,
            },
            "global_errors": [],
            "global_warnings": [],
            "soft_404_probes": [
                {"url": "https://tocpns.my.id/catalog/bad", "status": 404, "latency_ms": 50.0, "ok": True, "error": None}
            ],
            "pages": [
                {
                    "url": "https://tocpns.my.id/",
                    "status": 200,
                    "latency_ms": 120.0,
                    "h1_count": 1,
                    "json_ld_types": ["WebSite"],
                    "errors": [],
                    "warnings": [],
                }
            ],
            "gsc": None,
        }
        md = seo_audit.format_markdown(report)
        self.assertIn("Laporan Audit SEO Mingguan", md)
        self.assertIn("OK (404)", md)
        self.assertIn("GSC_SERVICE_ACCOUNT_JSON", md)

    def test_build_indexnow_payload_filters_host_and_deduplicates(self):
        payload = seo_audit.build_indexnow_payload(
            "https://tocpns.my.id/",
            "abcd1234-ef56-7890",
            [
                "https://tocpns.my.id/",
                "https://tocpns.my.id/simulasi-gratis",
                "https://tocpns.my.id/simulasi-gratis",
                "https://other.example.com/ignored",
            ],
        )
        self.assertEqual(payload["host"], "tocpns.my.id")
        self.assertEqual(payload["key"], "abcd1234-ef56-7890")
        self.assertEqual(payload["keyLocation"], "https://tocpns.my.id/indexnow-key.txt")
        self.assertEqual(
            payload["urlList"],
            [
                "https://tocpns.my.id/",
                "https://tocpns.my.id/simulasi-gratis",
            ],
        )

        with self.assertRaises(ValueError):
            seo_audit.build_indexnow_payload(
                "https://tocpns.my.id",
                "short",
                ["https://tocpns.my.id/"],
            )

    def test_ping_indexnow_skips_cleanly_when_key_unset(self):
        res = seo_audit.ping_indexnow(
            "https://tocpns.my.id",
            "",
            ["https://tocpns.my.id/"],
        )
        self.assertFalse(res["enabled"])
        self.assertTrue(res["skipped"])


if __name__ == "__main__":
    unittest.main()
