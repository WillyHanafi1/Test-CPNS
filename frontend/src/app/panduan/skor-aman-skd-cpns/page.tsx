import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { kepmenpanrb674Href } from "@/lib/references";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

const PAGE_PATH = "/panduan/skor-aman-skd-cpns";
const PUBLISHED_DATE = "2026-12-24T19:00:00+07:00";
const MODIFIED_DATE = "2026-12-24T19:00:00+07:00";

export const metadata: Metadata = buildPageMetadata({
  title:
    "Skor Aman SKD CPNS 2026 — Riset Empiris 3× Formasi & Data 27.419 Peserta",
  description:
    "Analisis skor aman SKD CPNS 2026 berdasarkan KepmenPANRB 674/2026 dan data agregat 27.419 peserta SKD 2024: perbandingan passing grade 311 vs cutoff 3× formasi.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: PUBLISHED_DATE,
  modifiedTime: MODIFIED_DATE,
  keywords: [
    "skor aman skd cpns 2026",
    "target skor skd cpns lolos skb",
    "aturan 3 kali formasi cpns",
    "cutoff skd cpns 2024",
    "passing grade 311 vs skor aman cpns",
    "strategi skor twk tiu tkp",
  ],
});

const BENCHMARK_TIERS = [
  {
    level: "Ambang Batas Resmi (PG Umum)",
    twk: "65",
    tiu: "80",
    tkp: "166",
    total: "311",
    makna:
      "Syarat minimum administratif KepmenPANRB 674/2026. Baru meloloskan gerbang pertama, bukan jaminan lanjut SKB.",
  },
  {
    level: "Median Peserta Hadir (P50)",
    twk: "70",
    tiu: "90",
    tkp: "183",
    total: "342",
    makna:
      "Posisi tengah seluruh 27.419 peserta hadir pada dataset SKD 2024 Kemenkeu (peluang tembus SKB < 3%).",
  },
  {
    level: "Median Peserta Lolos PG (Umum)",
    twk: "—",
    tiu: "—",
    tkp: "—",
    total: "380",
    makna:
      "Titik tengah 12.821 peserta jalur umum yang lolos ambang batas, namun 78% pelamar PG masih tersingkir oleh kuota 3×.",
  },
  {
    level: "Skor Kompetitif — Median P/L Umum",
    twk: "90",
    tiu: "135",
    tkp: "192",
    total: "419",
    makna:
      "Median riil 2.758 peserta jalur umum yang benar-benar masuk peringkat 3× formasi (P/L) di instansi pusat kompetitif.",
  },
  {
    level: "Skor Aman 3× Formasi (P75–P90 P/L)",
    twk: "100–110",
    tiu: "145–155",
    tkp: "197–202",
    total: "432–445",
    makna:
      "Zona aman tinggi lintas formasi ketat: di dataset ini 80,8% skor 420–439 dan 100% skor ≥ 440 menembus SKB.",
  },
] as const;

const SCORE_BRACKET_ROWS = [
  {
    bracket: "< 311",
    hadir: "7.578",
    pgPct: "0,0%",
    plCount: "0",
    plPct: "0,0%",
    status: "Gugur ambang batas",
  },
  {
    bracket: "311 – 349",
    hadir: "7.377",
    pgPct: "26,8%",
    plCount: "68",
    plPct: "0,9%",
    status: "Hanya tembus di formasi rasio rendah",
  },
  {
    bracket: "350 – 379",
    hadir: "5.449",
    pgPct: "80,0%",
    plCount: "133",
    plPct: "2,4%",
    status: "Mayoritas status P (gagal peringkat 3×)",
  },
  {
    bracket: "380 – 399",
    hadir: "2.968",
    pgPct: "94,7%",
    plCount: "513",
    plPct: "17,3%",
    status: "Mulai kompetitif di formasi rasio sedang",
  },
  {
    bracket: "400 – 419",
    hadir: "2.142",
    pgPct: "98,7%",
    plCount: "699",
    plPct: "32,6%",
    status: "Zona batas tengah formasi ketat",
  },
  {
    bracket: "420 – 439",
    hadir: "1.140",
    pgPct: "99,8%",
    plCount: "921",
    plPct: "80,8%",
    status: "Peluang sangat tinggi tembus SKB",
  },
  {
    bracket: "≥ 440",
    hadir: "424",
    pgPct: "100,0%",
    plCount: "424",
    plPct: "100,0%",
    status: "Seluruh peserta jalur umum lolos SKB",
  },
] as const;

const RATIO_BUCKET_ROWS = [
  {
    ratio: "< 10× hadir/kuota",
    units: "10 formasi (354 kursi)",
    median: "335",
    p75: "354",
    range: "314 – 371",
    target: "375 – 390+",
  },
  {
    ratio: "10 – 25× hadir/kuota",
    units: "9 formasi (499 kursi)",
    median: "402",
    p75: "415",
    range: "382 – 421",
    target: "410 – 420+",
  },
  {
    ratio: "25 – 50× hadir/kuota",
    units: "13 formasi (129 kursi)",
    median: "424",
    p75: "433",
    range: "378 – 440",
    target: "425 – 440+",
  },
  {
    ratio: "≥ 50× hadir/kuota",
    units: "8 formasi (177 kursi)",
    median: "422",
    p75: "424",
    range: "416 – 430",
    target: "430 – 445+",
  },
] as const;

const SUBTEST_LEVERAGE_ROWS = [
  {
    subtest: "TIU (35 soal · maks 175)",
    medianHadir: "90",
    medianPl: "135 (+45)",
    varAll: "54,7%",
    varPg: "60,1%",
    role: "Mesin pemisah utama. Rentang skor paling lebar (hingga 175/175) dan menyumbang lebih dari separuh perbedaan peringkat total.",
  },
  {
    subtest: "TKP (45 soal · maks 225)",
    medianHadir: "183",
    medianPl: "192 (+9)",
    varAll: "19,5%",
    varPg: "15,0%",
    role: "Fondasi bobot terbesar (40,9% total maks) dan penentu utama seri (tie-break BKN: Total → TKP → TIU → TWK). +5 poin TKP di zona 410–429 memberi kenaikan peluang SKB tertinggi (+16,55 pp).",
  },
  {
    subtest: "TWK (30 soal · maks 150)",
    medianHadir: "70",
    medianPl: "90 (+20)",
    varAll: "25,8%",
    varPg: "24,9%",
    role: "Penjaga gerbang ambang batas. Meski nilai tertinggi realistis mentok di 130/150, TWK menyebabkan 76,7% (23 dari 30) tragedi skor total ≥ 400 yang tetap gugur TL.",
  },
] as const;

const TARGET_MATRIX_ROWS = [
  {
    profile: "Persaingan Rendah (< 10×)",
    twk: "≥ 85",
    tiu: "≥ 110",
    tkp: "≥ 185",
    total: "380+",
    focus: "Kunci aman ketiga ambang batas tanpa satu pun subtes lengah.",
  },
  {
    profile: "Persaingan Menengah (10–25×)",
    twk: "≥ 90",
    tiu: "≥ 130",
    tkp: "≥ 192",
    total: "412+",
    focus: "Dongkrak kecepatan hitung & logika TIU agar melewati median cutoff 402.",
  },
  {
    profile: "Persaingan Ketat (25–50×)",
    twk: "≥ 95",
    tiu: "≥ 140",
    tkp: "≥ 195",
    total: "430+",
    focus: "Jaga konsistensi TKP ≥ 195 untuk menang seri di zona padat 415–430.",
  },
  {
    profile: "Instansi Pusat Favorit (≥ 50×)",
    twk: "≥ 100",
    tiu: "≥ 145",
    tkp: "≥ 198",
    total: "443+",
    focus: "Bidik zona aman penuh (≥ 440) agar bebas dari fluktuasi cutoff antar-unit.",
  },
] as const;

const SKOR_AMAN_FAQS = [
  {
    question:
      "Apakah skor SKD 350 atau 380 sudah aman untuk lolos ke SKB CPNS 2026?",
    answer:
      "Tergantung rasio pelamar di formasi yang dilamar. Pada formasi dengan rasio kehadiran di bawah 10× per kursi, skor 350–380 kerap sudah cukup masuk peringkat 3× formasi (median cutoff 335). Namun pada formasi ketat dengan rasio di atas 10× hingga 50× seperti di instansi pusat favorit, skor 350–379 hanya memiliki peluang empiris 2,4% menembus SKB dan skor 380–399 sebesar 17,3%.",
  },
  {
    question:
      "Mengapa banyak peserta lolos passing grade (status P) tetapi tetap gagal ke SKB?",
    answer:
      "Karena KepmenPANRB 674/2026 menerapkan dua saringan sekaligus: peserta wajib memenuhi nilai ambang batas (TWK ≥ 65, TIU ≥ 80, TKP ≥ 166 untuk jalur umum) DAN masuk peringkat terbaik paling banyak 3 kali jumlah kebutuhan formasi. Pada data agregat SKD 2024 Kementerian Keuangan (27.419 hadir), 13.006 peserta lolos ambang batas, tetapi 10.140 orang (77,96% dari pelamar lolos PG) tersingkir oleh batas kuota 3× sehingga hanya 2.866 orang (P/L) yang berhak mengikuti SKB.",
  },
  {
    question:
      "Subtes mana yang paling menentukan untuk menaikkan peringkat SKD: TWK, TIU, atau TKP?",
    answer:
      "Ketiganya memiliki peran berbeda. TIU adalah pemisah peringkat terbesar karena menyumbang 54,7% varians total (60,1% di kalangan peserta lolos PG) dengan lompatan median +45 poin antara peserta umum (90) dan peserta lolos SKB (135). TKP adalah fondasi skor tinggi (45 soal, maks 225) sekaligus penentu pertama jika terjadi nilai sama (tie-break BKN). Sementara TWK adalah penjaga ambang batas utama yang menyebabkan 76,7% kasus skor total ≥ 400 tetap gugur karena kurang dari 65.",
  },
  {
    question:
      "Bagaimana aturan jika dua peserta memiliki skor total SKD yang sama persis di batas peringkat 3×?",
    answer:
      "Sesuai ketentuan resmi BKN dan KepmenPANRB 674/2026, penentuan peringkat ketika nilai kumulatif SKD sama dilakukan secara berurutan berdasarkan nilai TKP tertinggi, lalu TIU tertinggi, dan terakhir TWK tertinggi. Jika seluruh subtes masih sama pada batas kuota 3×, peserta pada batas tersebut tetap diikutsertakan ke SKB.",
  },
  {
    question:
      "Apakah angka cutoff di halaman ini berlaku mutlak untuk semua instansi dan pemda?",
    answer:
      "Tidak. Data empiris utama di halaman ini berasal dari agregat publik 27.419 peserta hadir pada 63 unit formasi Kementerian Keuangan CPNS 2024 yang tergolong sangat kompetitif di tingkat instansi pusat. Untuk instansi daerah atau jabatan dengan rasio pelamar rendah (< 10×), cutoff aktual umumnya jauh lebih dekat ke rentang 335–380. Jadikan angka ini sebagai patokan atas agar target latihanmu memiliki margin aman.",
  },
] as const;

export default function SkorAmanSkdCpnsPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Tips CPNS", path: "/tips" },
    { name: "Skor Aman SKD CPNS 2026", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Skor Aman SKD CPNS 2026: Analisis Aturan 3× Formasi"
      description="Riset empiris perbedaan passing grade 311 vs skor kompetitif dan skor aman menembus kuota 3× SKB berbasis KepmenPANRB 674/2026 serta data agregat resmi 27.419 peserta SKD 2024."
      action={
        <Link href="/simulasi-gratis" className="button button-small">
          Ukur Skormu Sekarang
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline:
            "Skor Aman SKD CPNS 2026: Analisis Passing Grade 311 vs Aturan 3× Formasi",
          description:
            "Riset agregat 27.419 peserta SKD CPNS 2024 dan KepmenPANRB 674/2026: perbandingan ambang batas 311, distribusi cutoff 3× formasi, daya ungkit TIU/TKP/TWK, dan matriks target skor.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: PUBLISHED_DATE,
          dateModified: MODIFIED_DATE,
          about: [
            "Skor Aman SKD CPNS 2026",
            "Aturan 3 Kali Formasi SKB",
            "KepmenPANRB Nomor 674 Tahun 2026",
            "Analisis Skor TWK TIU TKP",
          ],
        })}
      />
      <JsonLd data={buildFaqJsonLd(SKOR_AMAN_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Dipublikasikan{" "}
        <time dateTime={PUBLISHED_DATE}>24 Desember 2026</time> · Rujukan
        aturan:{" "}
        <a
          href={kepmenpanrb674Href()}
          target="_blank"
          rel="noopener noreferrer"
          className="markdown-link"
        >
          KepmenPANRB 674/2026 (Salinan Resmi JDIH · PDF)
          <ExternalLink
            size={12}
            aria-hidden="true"
            style={{ display: "inline", marginLeft: 4 }}
          />
        </a>{" "}
        · Dataset agregat publik: Lampiran I Hasil SKD CPNS 2024 Kemenkeu
        (BKN SSCASN, N = 27.419 hadir)
      </p>

      <nav
        aria-label="Daftar isi riset skor aman SKD"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#ringkasan-cepat", label: "Jawaban Ringkas" },
          { href: "#perbandingan-skor", label: "PG 311 vs Skor Aman" },
          { href: "#distribusi-3x", label: "Data Cutoff 3× Formasi" },
          { href: "#daya-ungkit-subtes", label: "Daya Ungkit TIU & TKP" },
          { href: "#matriks-target", label: "Matriks Target" },
          { href: "#faq-skor-aman", label: "FAQ" },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="filter"
            style={{ minHeight: 36, padding: "6px 12px" }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="stack" style={{ maxWidth: 920 }}>
        {/* Direct 2-sentence answer for quick extraction */}
        <section
          className="feature-card stack"
          aria-labelledby="ringkasan-cepat"
          style={{ gap: 16 }}
        >
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              RINGKASAN TEMUAN EMPIRIS
            </p>
            <h2 id="ringkasan-cepat">
              Berapa Skor Aman SKD CPNS 2026 Agar Lolos ke SKB?
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65 }}>
            Melewati <em>passing grade</em> SKD CPNS 2026 jalur umum (total
            minimal <strong>311</strong>: TWK ≥ 65, TIU ≥ 80, TKP ≥ 166) hanya
            meloloskan peserta pada gerbang administratif pertama, bukan jaminan
            masuk SKB karena kuota SKB dibatasi maksimal{" "}
            <strong>3× jumlah formasi</strong>. Pada data agregat resmi hasil
            SKD CPNS 2024 Kementerian Keuangan (<strong>27.419</strong> peserta
            hadir pada <strong>63</strong> unit formasi), median skor peserta
            jalur umum yang benar-benar tembus SKB (<code>P/L</code>) mencapai{" "}
            <strong>419</strong>—dengan zona aman tinggi{" "}
            <strong>420–440+</strong> untuk formasi ketat—sedangkan{" "}
            <strong>77,96%</strong> peserta yang sekadar lolos{" "}
            <em>passing grade</em> tetap tersingkir oleh peringkat.
          </p>

          <div className="score-grid" style={{ margin: "6px 0 0" }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Sampel Hadir</span>
              <strong>27.419</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Dari 30.952 terdaftar (88,59%)
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Lolos PG (P + P/L)</span>
              <strong>47,43%</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                13.006 peserta memenuhi ambang
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Tembus SKB (P/L)</span>
              <strong>10,45%</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                2.866 peserta (22,04% dari PG)
              </span>
            </div>
            <div>
              <span className="eyebrow">Median P/L Umum</span>
              <strong>419</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                P75 = 432 · P90 = 445 (maks 492)
              </span>
            </div>
          </div>
        </section>

        {/* Section 1: Comparison table */}
        <section className="panel stack" aria-labelledby="perbandingan-skor">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KEPMENPANRB 674/2026 VS DATA AGREGAT 2024
              </p>
              <h2 id="perbandingan-skor">
                Perbandingan Passing Grade 311 vs Skor Kompetitif vs Skor Aman
                3× Formasi
              </h2>
            </div>
            <span className="badge badge-green">Jalur Kebutuhan Umum</span>
          </div>

          <div
            role="region"
            aria-label="Tabel perbandingan passing grade 311 vs skor kompetitif dan skor aman"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 640,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <caption className="sr-only">
                Perbandingan ambang batas 311, median peserta hadir, median
                lolos PG, median P/L, dan zona aman P75–P90 jalur umum
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Tingkat Tolok Ukur
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    TWK
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    TIU
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    TKP
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Total SKD
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Arti Praktis di Seleksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {BENCHMARK_TIERS.map((row) => (
                  <tr
                    key={row.level}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>
                      {row.level}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.twk}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.tiu}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.tkp}
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.total}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.makna}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Catatan: Selisih antara ambang batas minimum (311) dan median
            peserta lolos SKB jalur umum (419) mencapai{" "}
            <strong>+108 poin</strong>. Sebanyak{" "}
            <strong>10.140 peserta</strong> (36,98% dari seluruh peserta hadir)
            berstatus <code>P</code>—lolos ambang batas ketiga subtes, tetapi
            tidak masuk daftar 3× formasi.
          </p>
        </section>

        {/* Section 2: 3x formasi cutoff & score bracket probabilities */}
        <section className="panel stack" aria-labelledby="distribusi-3x">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              EFEK NYATA ATURAN 3× FORMASI
            </p>
            <h2 id="distribusi-3x">
              Peluang Empiris Tembus SKB per Rentang Skor &amp; Rasio Pelamar
            </h2>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            Pada <strong>40 unit formasi jalur umum</strong> dalam dataset SKD
            2024 Kemenkeu, median <em>cutoff</em> terendah peserta lolos SKB (
            <code>Min P/L</code>) adalah <strong>413</strong> (P75 ={" "}
            <strong>423</strong>, P90 = <strong>430</strong>, tertinggi{" "}
            <strong>440</strong>). Khusus pada{" "}
            <strong>34 unit formasi umum</strong> yang kuota 3× SKB-nya terisi
            penuh, median <em>cutoff</em> naik menjadi <strong>417</strong> (P75
            = <strong>424</strong>, P90 = <strong>432</strong>). Sebanyak{" "}
            <strong>23 dari 40 formasi umum (57,5%)</strong> mensyaratkan skor
            minimal <strong>≥ 400</strong>, dan{" "}
            <strong>16 formasi (40,0%)</strong> mensyaratkan{" "}
            <strong>≥ 420</strong>.
          </p>

          <h3 style={{ margin: "4px 0 -8px" }}>
            1. Rasio Kelulusan SKB Berdasarkan Rentang Skor Total (Jalur Umum, N
            = 27.078 Hadir)
          </h3>
          <div
            role="region"
            aria-label="Tabel rasio kelulusan SKB per rentang skor total"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 580,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Rentang Skor
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Peserta Hadir
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Lolos PG
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Lolos SKB (P/L)
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Interpretasi
                  </th>
                </tr>
              </thead>
              <tbody>
                {SCORE_BRACKET_ROWS.map((row) => (
                  <tr
                    key={row.bracket}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 650,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.bracket}
                    </td>
                    <td style={{ padding: "10px 12px" }}>{row.hadir}</td>
                    <td style={{ padding: "10px 12px" }}>{row.pgPct}</td>
                    <td style={{ padding: "10px 12px", fontWeight: 700 }}>
                      {row.plPct}{" "}
                      <span className="muted" style={{ fontWeight: 400 }}>
                        ({row.plCount})
                      </span>
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 style={{ margin: "8px 0 -8px" }}>
            2. Lonjakan Cutoff 3× Formasi Menurut Rasio Persaingan Hadir/Kuota
            (40 Formasi Umum)
          </h3>
          <div
            role="region"
            aria-label="Tabel cutoff 3x formasi berdasarkan rasio hadir per kuota"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 580,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Rasio Persaingan
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Cakupan Formasi
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Median Cutoff
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    P75 Cutoff
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Rentang Aktual
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Target Aman
                  </th>
                </tr>
              </thead>
              <tbody>
                {RATIO_BUCKET_ROWS.map((row) => (
                  <tr
                    key={row.ratio}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 650,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.ratio}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.units}
                    </td>
                    <td style={{ padding: "10px 12px", fontWeight: 700 }}>
                      {row.median}
                    </td>
                    <td style={{ padding: "10px 12px" }}>{row.p75}</td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.range}
                    </td>
                    <td style={{ padding: "10px 12px", fontWeight: 650 }}>
                      {row.target}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 3: Subtest leverage analysis */}
        <section className="panel stack" aria-labelledby="daya-ungkit-subtes">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              DEKOMPOSISI VARIANS &amp; AUTOPSI KEGAGALAN
            </p>
            <h2 id="daya-ungkit-subtes">
              Mengapa TIU &amp; TKP Menentukan Pemisahan Skor—Sementara TWK
              Menjadi Jebakan Senyap
            </h2>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            Menghitung porsi kovarians setiap subtes terhadap varians skor total
            (<code>Cov(subtes, Total) / Var(Total)</code>) dari 27.419 peserta
            menunjukkan peran asimetris yang sering luput saat menyusun porsi
            belajar:
          </p>

          <div
            role="region"
            aria-label="Tabel daya ungkit subtes TWK TIU TKP"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 640,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Subtes
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Median Hadir
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Median P/L Umum
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Porsi Varians (Hadir / PG)
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Peran Strategis
                  </th>
                </tr>
              </thead>
              <tbody>
                {SUBTEST_LEVERAGE_ROWS.map((row) => (
                  <tr
                    key={row.subtest}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 650 }}>
                      {row.subtest}
                    </td>
                    <td style={{ padding: "10px 12px" }}>{row.medianHadir}</td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.medianPl}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.varAll} / {row.varPg}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="notice notice-warning">
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
              <strong>Temuan Kritis — Tragedi Gagal Satu Subtes:</strong> Pada
              jalur standar 3-ambang (27.279 peserta hadir; 14.374 gugur{" "}
              <code>TL</code>), sebanyak <strong>54,9% (7.891 peserta)</strong>{" "}
              gugur hanya karena <strong>satu subtes</strong> kurang dari ambang
              batas (TIU saja: 4.268; TWK saja: 2.985; TKP saja: 638). Bahkan
              terdapat <strong>214 peserta</strong> yang total skornya sebenarnya
              melampaui <em>cutoff</em> SKB formasinya sendiri, dan{" "}
              <strong>30 peserta</strong> bertotal skor <strong>≥ 400</strong>{" "}
              (tertinggi <strong>424</strong>) yang tetap gugur—di mana{" "}
              <strong>76,7% (23/30)</strong> tumbang akibat TWK di bawah 65 dan{" "}
              <strong>23,3% (7/30)</strong> akibat TKP di bawah 166.
            </p>
          </div>
        </section>

        {/* Section 4: Practical target matrix */}
        <section className="panel stack" aria-labelledby="matriks-target">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              PERENCANAAN TARGET BELAJAR
            </p>
            <h2 id="matriks-target">
              Matriks Target Skor SKD 2026 Berdasarkan Tingkat Persaingan
            </h2>
          </div>

          <div
            role="region"
            aria-label="Matriks target skor SKD 2026 per tingkat persaingan"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 600,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Profil Formasi
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    TWK
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    TIU
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    TKP
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Target Total
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Prioritas Latihan
                  </th>
                </tr>
              </thead>
              <tbody>
                {TARGET_MATRIX_ROWS.map((row) => (
                  <tr
                    key={row.profile}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 650 }}>
                      {row.profile}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.twk}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.tiu}
                    </td>
                    <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {row.tkp}
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.total}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.focus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="check-list muted">
            {[
              "Skor tryout masih di bawah 400? Amankan dulu TWK ≥ 85 dan pastikan tidak ada subtes yang rawan tergelincir di bawah ambang batas.",
              "Skor tryout sudah stabil di 400–415? Dorong akurasi & kecepatan TIU menuju 135–150 karena setiap tambahan 3 soal benar TIU (+15 poin) melampaui rata-rata selisih antar-peringkat.",
              "Skor sudah di atas 415 untuk formasi favorit? Pertajam konsistensi TKP di kisaran 195–205 agar unggul pada aturan seri resmi BKN.",
            ].map((item) => (
              <li key={item}>
                <Check size={17} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Methodology & Transparency */}
        <section className="panel stack" aria-labelledby="metodologi-data">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              TRANSPARANSI SUMBER &amp; BATASAN
            </p>
            <h2 id="metodologi-data">Metodologi &amp; Cakupan Dataset</h2>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Seluruh angka pada riset ini disusun dari dua sumber publik resmi
            tanpa memuat identitas individu mana pun: (1) aturan ambang batas,
            pembobotan 110 soal, urutan seri, dan batas 3× formasi pada{" "}
            <strong>KepmenPANRB Nomor 674 Tahun 2026</strong>; serta (2)
            statistik agregat hasil pengolahan deterministik atas{" "}
            <strong>
              Lampiran I Pengumuman Hasil SKD CPNS 2024 Kementerian Keuangan
            </strong>{" "}
            (30.952 peserta terdaftar, 27.419 hadir, 63 unit formasi dengan
            1.230 kursi, terekonsiliasi 100% terhadap tabel rekapitulasi resmi
            BKN). Sebagai konteks skala nasional, katalog formasi sarjana SSCASN
            mencakup ratusan ribu rincian kebutuhan lintas 537 instansi pusat
            maupun daerah dengan variasi rasio persaingan yang sangat lebar—oleh
            sebab itu, selalu sesuaikan target skor dengan rasio pelamar aktual
            pada formasi tujuanmu.
          </p>
        </section>

        {/* FAQ */}
        <section className="stack" aria-labelledby="faq-skor-aman">
          <h2 id="faq-skor-aman">
            Pertanyaan Umum Seputar Skor Aman &amp; Aturan 3× Formasi
          </h2>
          {SKOR_AMAN_FAQS.map(({ question, answer }) => (
            <details className="panel" key={question} style={{ padding: 0 }}>
              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 650,
                  padding: "20px 24px",
                }}
              >
                {question}
              </summary>
              <p
                className="muted"
                style={{ padding: "0 24px 20px", marginTop: 0 }}
              >
                {answer}
              </p>
            </details>
          ))}
        </section>

        {/* CTA */}
        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Cek jarak skormu ke zona aman 3× formasi</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Hitung status ambang batas pada kalkulator resmi 2026, uji
              kecepatan pada simulasi CAT 110 soal gratis, atau unduh paket
              drill PDF untuk menambal subtes terlemahmu.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/alat/kalkulator-passing-grade-cpns">
              Buka Kalkulator Passing Grade
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/simulasi-gratis">
              Simulasi CAT Gratis
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Katalog Tryout SKD
            </Link>
            <Link
              className="button button-secondary"
              href="/panduan/bank-soal-pdf"
            >
              Unduh 14 PDF Drill
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
