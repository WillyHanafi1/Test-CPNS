import { test } from "node:test";
import assert from "node:assert/strict";

const seo = await import("../src/lib/seo");
const passingGrade = await import("../src/lib/passing-grade");
const robotsModule = await import("../src/app/robots");
const manifestModule = await import("../src/app/manifest");
const sitemapModule = await import("../src/app/sitemap");

test("canonicalUrl normalizes paths against production origin", () => {
  assert.equal(seo.SITE_URL, "https://tocpns.my.id");
  assert.equal(seo.canonicalUrl("/"), "https://tocpns.my.id");
  assert.equal(seo.canonicalUrl(""), "https://tocpns.my.id");
  assert.equal(seo.canonicalUrl("/catalog/"), "https://tocpns.my.id/catalog");
  assert.equal(seo.canonicalUrl("tips"), "https://tocpns.my.id/tips");
});

test("buildPageMetadata creates canonical, OpenGraph, Twitter, and robots tags", () => {
  const meta = seo.buildPageMetadata({
    title: "Tips CPNS",
    description: "Strategi lulus SKD CPNS 2026.",
    path: "/tips",
    type: "article",
  });

  assert.equal(meta.title, "Tips CPNS");
  assert.equal(meta.alternates?.canonical, "https://tocpns.my.id/tips");
  assert.equal(meta.openGraph?.url, "https://tocpns.my.id/tips");
  assert.equal(meta.openGraph?.siteName, "TOCPNS");
  assert.equal(meta.openGraph?.locale, "id_ID");
  assert.equal(meta.openGraph?.title, "Tips CPNS | TOCPNS");
  assert.equal(meta.twitter?.title, "Tips CPNS | TOCPNS");
  assert.ok(Array.isArray(meta.openGraph?.images) && meta.openGraph.images.length === 1);
  assert.ok(Array.isArray(meta.twitter?.images) && meta.twitter.images.length === 1);
});

test("buildNoIndexMetadata disables indexing for private routes", () => {
  const meta = seo.buildNoIndexMetadata("Panel Admin");
  assert.equal(meta.title, "Panel Admin");
  assert.deepEqual(meta.robots, seo.NOINDEX_ROBOTS);
});

test("serializeJsonLd escapes closing script tags safely", () => {
  const serialized = seo.serializeJsonLd({
    title: "</script><script>alert(1)</script>",
  });
  assert.equal(serialized.includes("<"), false);
  assert.equal(serialized.includes("\\u003c/script>"), true);
});

test("JSON-LD builders produce valid schema.org payloads without AI claims", () => {
  const website = seo.buildWebSiteJsonLd();
  const org = seo.buildOrganizationJsonLd();
  const app = seo.buildWebApplicationJsonLd(50000);
  const breadcrumbs = seo.buildBreadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Tips CPNS", path: "/tips" },
  ]);
  const faq = seo.buildFaqJsonLd([
    { question: "Apa itu TOCPNS?", answer: "Platform latihan SKD CPNS." },
  ]);
  const product = seo.buildProProductJsonLd(50000, 365);

  assert.equal(website["@type"], "WebSite");
  assert.equal(website.name, "TOCPNS");
  assert.equal(org["@type"], "EducationalOrganization");
  assert.equal(app["@type"], "WebApplication");
  assert.equal(app.offers.length, 2);
  assert.equal(app.offers[1].price, 50000);
  assert.equal(breadcrumbs.itemListElement[1].position, 2);
  assert.equal(faq.mainEntity[0]["@type"], "Question");
  assert.equal(product.offers.priceCurrency, "IDR");

  const combined = JSON.stringify([
    website,
    org,
    app,
    breadcrumbs,
    faq,
    product,
    seo.DEFAULT_DESCRIPTION,
    seo.DEFAULT_KEYWORDS,
  ]).toLowerCase();
  assert.equal(/\bai\b/.test(combined), false);
});

test("robots.ts disallows private routes and references sitemap", () => {
  const config = robotsModule.default();
  assert.equal(config.sitemap, "https://tocpns.my.id/sitemap.xml");
  assert.equal(config.host, "https://tocpns.my.id");
  const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;
  const disallow = Array.isArray(rule.disallow)
    ? rule.disallow
    : [rule.disallow];
  for (const blocked of [
    "/api/",
    "/admin/",
    "/dashboard",
    "/account",
    "/exam/",
    "/session/",
    "/payment/",
    "/reset-password",
  ]) {
    assert.ok(disallow.includes(blocked), `Expected robots to disallow ${blocked}`);
  }
});

test("manifest.ts returns valid Indonesian PWA manifest with square icons", () => {
  const mf = manifestModule.default();
  assert.equal(mf.short_name, "TOCPNS");
  assert.equal(mf.lang, "id");
  assert.equal(mf.start_url, "/");
  assert.ok(Array.isArray(mf.icons) && mf.icons.length >= 2);
  assert.equal(mf.icons[0].sizes, "192x192");
});

test("truncateMetaDescription clamps long descriptions cleanly at word boundaries", () => {
  const longText =
    "Ini adalah deskripsi panjang tentang latihan SKD CPNS 2026 sesuai KepmenPANRB 674/2026 dengan 110 soal TWK, TIU, TKP yang harus dipotong rapi agar tidak terpotong buruk di hasil pencarian Google.";
  const result = seo.truncateMetaDescription(longText, 158);
  assert.ok(result.length <= 158);
  assert.equal(result.endsWith("…"), true);
});

test("Article JSON-LD includes ISO 8601 datePublished and dateModified with timezone", () => {
  const article = seo.buildArticleJsonLd({
    headline: "Passing Grade SKD CPNS 2026",
    description: "Tabel resmi nilai ambang batas SKD CPNS 2026.",
    path: "/panduan/passing-grade-cpns-2026",
    imagePath: "/panduan/passing-grade-cpns-2026/opengraph-image",
    datePublished: seo.CONTENT_DATES.passingGradePublished,
    dateModified: seo.CONTENT_DATES.passingGradeModified,
  });
  assert.equal(article["@type"], "Article");
  assert.match(article.datePublished, /\+07:00$/);
  assert.match(article.dateModified, /\+07:00$/);
  assert.equal(
    article.image,
    "https://tocpns.my.id/panduan/passing-grade-cpns-2026/opengraph-image",
  );
});

test("sitemap.ts includes evergreen panduan routes and uses stable ISO timestamps", async () => {
  const first = await sitemapModule.default();
  const second = await sitemapModule.default();
  const urls = first.map((item) => item.url);
  assert.ok(urls.includes("https://tocpns.my.id/simulasi-gratis"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/passing-grade-cpns-2026"));
  assert.ok(urls.includes("https://tocpns.my.id/alat/kalkulator-passing-grade-cpns"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/kisi-kisi-skd-twk-tiu-tkp"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/latihan-tiu"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/latihan-tkp"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/bank-soal-pdf"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/skor-aman-skd-cpns"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/deret-angka-tiu-cpns"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/soal-perbandingan-pekerja-tiu"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/pasal-uud-1945-twk-cpns"));
  assert.ok(urls.includes("https://tocpns.my.id/panduan/jebakan-skor-1-tkp-cpns"));
  assert.ok(urls.includes("https://tocpns.my.id/formasi"));
  assert.ok(urls.includes("https://tocpns.my.id/kisi-kisi-skb"));
  assert.ok(urls.includes("https://tocpns.my.id/tentang"));
  assert.ok(urls.some((u) => u.startsWith("https://tocpns.my.id/formasi/")));
  assert.ok(urls.some((u) => u.startsWith("https://tocpns.my.id/kisi-kisi-skb/")));
  assert.equal(first[0].lastModified, second[0].lastModified);
  assert.match(String(first[0].lastModified), /\+07:00$/);
});

test("resolveOrgSameAs filters invalid schemes and buildAboutPageJsonLd / buildCalculatorAppJsonLd contain no AI claims", () => {
  assert.deepEqual(
    seo.resolveOrgSameAs("https://t.me/tocpns, http://insecure.example, invalid, https://youtube.com/@tocpns"),
    ["https://t.me/tocpns", "https://youtube.com/@tocpns"],
  );
  const about = seo.buildAboutPageJsonLd();
  const calc = seo.buildCalculatorAppJsonLd();
  assert.equal(about["@type"], "AboutPage");
  assert.equal(calc["@type"], "WebApplication");
  assert.equal(calc.isAccessibleForFree, true);
  assert.equal(/\bai\b/.test(JSON.stringify([about, calc]).toLowerCase()), false);
});

test("passing-grade calculator evaluates KepmenPANRB 674/2026 tracks and SKD 2024 reuse rules accurately", () => {
  const umumPass = passingGrade.evaluatePassingGrade({
    trackId: "umum",
    twk: 65,
    tiu: 80,
    tkp: 166,
  });
  assert.equal(umumPass.status, "passed");
  assert.equal(umumPass.total, 311);

  const umumFailOne = passingGrade.evaluatePassingGrade({
    trackId: "umum",
    twk: 60,
    tiu: 150,
    tkp: 200,
  });
  assert.equal(umumFailOne.status, "failed");
  assert.deepEqual(umumFailOne.failedLabels, ["TWK"]);

  const cumlaudePass = passingGrade.evaluatePassingGrade({
    trackId: "cumlaude",
    twk: 50,
    tiu: 85,
    tkp: 180,
  });
  assert.equal(cumlaudePass.status, "passed");
  assert.equal(cumlaudePass.total, 315);

  const disabilitasFail = passingGrade.evaluatePassingGrade({
    trackId: "disabilitas",
    twk: 100,
    tiu: 55,
    tkp: 180,
  });
  assert.equal(disabilitasFail.status, "failed");
  assert.deepEqual(disabilitasFail.failedLabels, ["TIU"]);

  const olahragawan = passingGrade.evaluatePassingGrade({
    trackId: "olahragawan",
    twk: 60,
    tiu: 60,
    tkp: 150,
  });
  assert.equal(olahragawan.status, "relative");

  assert.deepEqual(
    passingGrade.evaluateSkd2024Reuse(true, [
      "same_nik",
      "same_education",
      "pass_admin",
      "not_taking_2026",
    ]),
    { eligible: true, missingCount: 0 },
  );
  assert.deepEqual(
    passingGrade.evaluateSkd2024Reuse(false, ["same_nik", "same_education"]),
    { eligible: false, missingCount: 3 },
  );
});

test("donation visibility follows the runtime switch in the public config, sitemap and text directory", async () => {
  const { GET: getSettings } = await import("../src/app/site-features/route");
  const { GET: getDirectory } = await import("../src/app/llms.txt/route");
  const previous = process.env.DONATIONS_ENABLED;
  try {
    for (const enabled of [false, true]) {
      process.env.DONATIONS_ENABLED = String(enabled);
      assert.deepEqual(await getSettings().json(), { donations: enabled });
      assert.equal((await getDirectory().text()).includes("/donasi"), enabled);
      assert.equal((await sitemapModule.default()).some((route) => route.url.endsWith("/donasi")), enabled);
    }
  } finally {
    if (previous === undefined) delete process.env.DONATIONS_ENABLED;
    else process.env.DONATIONS_ENABLED = previous;
  }
});
