import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  canonicalUrl,
  SITE_URL,
} from "@/lib/seo";
import MiniTryoutClient from "./MiniTryoutClient";

const PAGE_PATH = "/simulasi-gratis";
const PAGE_TITLE =
  "Mini Tryout CAT SKD CPNS 2026 Gratis Tanpa Login (15 Soal, 15 Menit)";
const PAGE_DESCRIPTION =
  "Coba simulasi CAT BKN gratis tanpa login: 15 soal HOTS SKD CPNS 2026 (5 TWK, 5 TIU, 5 TKP) dalam 15 menit, proyeksi nilai KepmenPANRB 674/2026, dan pembahasan lengkap.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  keywords: [
    "mini tryout cpns gratis tanpa login",
    "simulasi cat skd cpns 2026",
    "latihan cat bkn gratis",
    "tryout cpns gratis 2026",
    "contoh soal hots twk tiu tkp",
    "simulasi skd tanpa daftar",
  ],
});

function buildMiniTryoutQuizJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Quiz",
    "@id": `${canonicalUrl(PAGE_PATH)}#quiz`,
    name: "Mini Tryout CAT SKD CPNS 2026 — 15 Soal Tanpa Login",
    description: PAGE_DESCRIPTION,
    url: canonicalUrl(PAGE_PATH),
    inLanguage: "id-ID",
    educationalLevel: "Seleksi CPNS (SKD)",
    isAccessibleForFree: true,
    timeRequired: "PT15M",
    numberOfQuestions: 15,
    provider: {
      "@id": `${SITE_URL}/#organization`,
    },
    about: [
      { "@type": "Thing", name: "TWK (Tes Wawasan Kebangsaan)" },
      { "@type": "Thing", name: "TIU (Tes Intelegensia Umum)" },
      { "@type": "Thing", name: "TKP (Tes Karakteristik Pribadi)" },
      { "@type": "Thing", name: "KepmenPANRB Nomor 674 Tahun 2026" },
    ],
  };
}

export default function SimulasiGratisPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Simulasi CAT Gratis", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Mini Tryout CAT SKD CPNS 2026 Gratis"
      description="Latihan cepat 15 soal HOTS (5 TWK, 5 TIU, 5 TKP) berbatas waktu 15 menit langsung di browser tanpa login, lengkap dengan proyeksi skor 110 soal dan pembahasan seluruh opsi."
      action={
        <Link href="/catalog" className="button button-small">
          TO 1 Gratis (110 Soal)
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd data={buildMiniTryoutQuizJsonLd()} />

      <Breadcrumbs items={breadcrumbs} />

      <div className="stack" style={{ gap: 28, marginTop: 12 }}>
        <MiniTryoutClient />

        <section
          className="panel stack"
          style={{ gap: 14 }}
          aria-labelledby="tentang-mini-tryout"
        >
          <span className="eyebrow">FORMAT PENILAIAN &amp; PROYEKSI SKD</span>
          <h2 id="tentang-mini-tryout">
            Cara Membaca Proyeksi Nilai Mini Tryout ke SKD 110 Soal
          </h2>
          <p className="muted">
            Ujian SKD CPNS 2026 resmi sesuai KepmenPANRB Nomor 674 Tahun 2026
            terdiri atas 110 soal (30 TWK, 35 TIU, dan 45 TKP) yang dikerjakan
            dalam 100 menit dengan skor maksimal 550. Pada mini tryout 15 soal
            ini, setiap subtes diwakili 5 butir soal sehingga skor proyeksi
            dihitung secara proporsional:
          </p>
          <ul className="prose-list muted">
            <li>
              <strong>TWK (5 soal → 30 soal):</strong> skor aktual (maks 25)
              dikalikan <strong>6</strong> (maks proyeksi 150, ambang batas
              jalur umum ≥ 65).
            </li>
            <li>
              <strong>TIU (5 soal → 35 soal):</strong> skor aktual (maks 25)
              dikalikan <strong>7</strong> (maks proyeksi 175, ambang batas
              jalur umum ≥ 80).
            </li>
            <li>
              <strong>TKP (5 soal → 45 soal):</strong> skor aktual (maks 25)
              dikalikan <strong>9</strong> (maks proyeksi 225, ambang batas
              jalur umum ≥ 166).
            </li>
          </ul>
          <div className="inline">
            <Link href="/catalog" className="button button-small">
              Kerjakan TO 1 Gratis — 110 Soal, 100 Menit
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              href="/alat/kalkulator-passing-grade-cpns"
              className="button button-small button-secondary"
            >
              <Calculator size={15} aria-hidden="true" />
              Kalkulator Passing Grade 2026
            </Link>
            <Link
              href="/panduan/passing-grade-cpns-2026"
              className="button button-small button-secondary"
            >
              Panduan Passing Grade 2026
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
