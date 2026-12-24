import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import rawPdfLibrary from "@/content/pdf-library.json";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  canonicalUrl,
  SITE_URL,
} from "@/lib/seo";
import PdfLibraryClient, {
  type PdfLibraryItem,
} from "./PdfLibraryClient";

const PAGE_PATH = "/panduan/bank-soal-pdf";
const PUBLISHED_DATE = "2026-12-24T19:00:00+07:00";

const pdfLibrary = rawPdfLibrary as PdfLibraryItem[];

const totalQuestions = pdfLibrary.reduce(
  (sum, item) => sum + (item.questionCount ?? 0),
  0,
);
const totalPages = pdfLibrary.reduce((sum, item) => sum + item.pages, 0);

export const metadata: Metadata = buildPageMetadata({
  title: "Download Bank Soal & Drill SKD CPNS 2026 PDF Gratis + Pembahasan",
  description:
    "Perpustakaan 14 PDF bank soal, drill TWK, TIU, TKP, dan panduan cara cepat SKD CPNS 2026 gratis dengan pembahasan lengkap. Unduh langsung tanpa login.",
  path: PAGE_PATH,
  type: "website",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  keywords: [
    "download soal cpns 2026 pdf",
    "bank soal skd cpns pdf pembahasan",
    "drill soal tiu twk tkp pdf",
    "latihan soal cpns pdf gratis",
    "modul cara cepat twk tiu tkp pdf",
    "soal cerita tiu cpns pdf",
  ],
});

function buildCollectionPageJsonLd(items: PdfLibraryItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${canonicalUrl(PAGE_PATH)}#collection`,
    name: "Perpustakaan Bank Soal & Drill SKD CPNS 2026 PDF Gratis",
    description:
      "Kumpulan 14 berkas PDF bank soal, latihan drill polos bebas bocoran, dan modul cara cepat TWK, TIU, TKP sesuai kisi-kisi SKD CPNS 2026.",
    url: canonicalUrl(PAGE_PATH),
    inLanguage: "id-ID",
    datePublished: PUBLISHED_DATE,
    dateModified: PUBLISHED_DATE,
    isAccessibleForFree: true,
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "DigitalDocument",
          name: item.title,
          description: item.description,
          url: canonicalUrl(item.href),
          encodingFormat: "application/pdf",
          inLanguage: "id-ID",
          isAccessibleForFree: true,
          numberOfPages: item.pages,
          about: item.category,
        },
      })),
    },
  };
}

export default function BankSoalPdfPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Tips CPNS", path: "/tips" },
    { name: "Bank Soal & Drill PDF", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Bank Soal & Drill SKD CPNS 2026 PDF"
      description="Unduh gratis 14 modul PDF terverifikasi—mulai dari panduan cara cepat TWK, TIU, TKP hingga paket drill soal polos bebas bocoran lengkap dengan kunci dan pembahasan."
      action={
        <Link href="/simulasi-gratis" className="button button-small">
          Simulasi CAT Gratis
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd data={buildCollectionPageJsonLd(pdfLibrary)} />

      <Breadcrumbs items={breadcrumbs} />

      <div className="stack">
        <section className="panel" aria-label="Ringkasan perpustakaan PDF">
          <div className="score-grid" style={{ margin: 0 }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Total Berkas</span>
              <strong>{pdfLibrary.length} PDF</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                SKD Lengkap, TWK, TIU &amp; TKP
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Butir Drill</span>
              <strong>{totalQuestions}+ Soal</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Ditambah contoh &amp; latihan di modul
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Total Materi</span>
              <strong>{totalPages} Hal</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Siap cetak A4 atau dibaca di tablet
              </span>
            </div>
            <div>
              <span className="eyebrow">Akses</span>
              <strong>100% Gratis</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Unduh langsung tanpa pendaftaran
              </span>
            </div>
          </div>
        </section>

        <PdfLibraryClient items={pdfLibrary} />

        <section
          className="panel stack"
          aria-labelledby="cara-pakai-drill"
          style={{ maxWidth: 920 }}
        >
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              STANDAR LATIHAN EFEKTIF
            </p>
            <h2 id="cara-pakai-drill">
              Cara Memaksimalkan Paket Drill PDF Bebas Bocoran
            </h2>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Paket drill terbaru di TOCPNS sengaja disusun tanpa label submateri
            atau nama rumus di lembar soal agar melatih kepekaan mengenali pola
            seperti kondisi ujian CAT BKN sebenarnya.
          </p>
          <ul className="check-list muted">
            {[
              "Pasang timer mandiri dengan patokan rata-rata 54 detik per soal (batas keras 90 detik pada soal hitung TIU).",
              "Kerjakan Bagian I secara berurutan tanpa mengintip Bagian II/III agar melatih deteksi pola secara nyata.",
              "Cocokkan jawaban dengan tabel kunci cepat, lalu catat pola kesalahan per submateri sebelum beralih ke simulasi CAT penuh 110 soal.",
            ].map((tip) => (
              <li key={tip}>
                <Check size={17} aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 560 }}>
            <h2>Siap uji kecepatan di layar CAT sungguhan?</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Setelah berlatih lewat PDF, ukur daya tahan fokusmu pada simulasi
              CAT 110 soal berdurasi 100 menit dengan evaluasi ambang batas
              KepmenPANRB 674/2026 secara otomatis.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Lihat Katalog Paket SKD
            </Link>
            <Link
              className="button button-secondary"
              href="/panduan/skor-aman-skd-cpns"
            >
              Riset Skor Aman 3× Formasi
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
