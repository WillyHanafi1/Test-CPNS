import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import FormasiHubClient from "./FormasiHubClient";
import {
  formatNumber,
  formatRatio,
  getAllInstansi,
  getInstansiDatasetMeta,
} from "@/lib/pseo";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  canonicalUrl,
  SITE_URL,
} from "@/lib/seo";

const PAGE_PATH = "/formasi";

export const metadata: Metadata = buildPageMetadata({
  title: "Formasi CPNS 50 Instansi Teratas — Kuota, Keketatan & Gaji SSCASN",
  description:
    "Bandingkan kuota formasi, pelamar MS, rasio keketatan, sebaran jalur, dan rentang gaji pada 50 kementerian, lembaga, dan pemda CPNS berdasarkan data SSCASN BKN.",
  path: PAGE_PATH,
  keywords: [
    "formasi cpns 2026",
    "rasio keketatan cpns",
    "daftar instansi cpns terbanyak",
    "pelamar ms sscasn bkn",
    "gaji cpns kementerian pemda",
    "data formasi sscasn",
  ],
});

export default function FormasiHubPage() {
  const items = getAllInstansi();
  const meta = getInstansiDatasetMeta();

  const totalFormasiTop50 = items.reduce((sum, i) => sum + i.totalFormasi, 0);
  const totalPelamarTop50 = items.reduce((sum, i) => sum + i.totalPelamarMs, 0);
  const avgRatio =
    totalFormasiTop50 > 0
      ? Math.round((totalPelamarTop50 / totalFormasiTop50) * 10) / 10
      : 0;

  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Formasi Instansi", path: PAGE_PATH },
  ];

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${canonicalUrl(PAGE_PATH)}#collection`,
    name: "Direktori 50 Instansi CPNS Teratas — Data Formasi & Keketatan SSCASN",
    description:
      "Ringkasan terdeduplikasi kuota formasi, pelamar memenuhi syarat (MS), rasio keketatan, dan rentang gaji pada 50 instansi pusat dan daerah.",
    url: canonicalUrl(PAGE_PATH),
    inLanguage: "id-ID",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        url: canonicalUrl(`/formasi/${item.slug}`),
      })),
    },
  };

  return (
    <AppShell
      title="Data Formasi & Keketatan 50 Instansi CPNS"
      description="Eksplorasi kuota formasi, jumlah pelamar memenuhi syarat (MS), rasio persaingan, dan rentang gaji 50 kementerian, lembaga, dan pemerintah daerah dari data resmi SSCASN BKN."
      action={
        <Link href="/simulasi-gratis" className="button button-small">
          Coba Simulasi SKD
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd data={collectionJsonLd} />

      <Breadcrumbs items={breadcrumbs} />

      <p className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
        Diperbarui{" "}
        <time dateTime={`${meta.generatedAt}T19:00:00+07:00`}>
          24 Desember 2026
        </time>{" "}
        · Sumber: {meta.sourceDataset} ({formatNumber(meta.totalDatasetRows)}{" "}
        formasi unik dari {formatNumber(meta.totalEntitiesInDataset)} instansi).
      </p>

      <div className="stack">
        <section
          className="panel"
          aria-label="Ringkasan agregat 50 instansi teratas"
        >
          <p className="eyebrow" style={{ marginBottom: 4 }}>
            RINGKASAN DATA TERKURASI
          </p>
          <h2 style={{ marginBottom: 0 }}>
            Peta Kuota & Persaingan 50 Instansi Prioritas
          </h2>
          <div className="score-grid" style={{ marginBottom: 8 }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Instansi Terkurasi</span>
              <strong>{items.length}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Pusat & Daerah terpadat
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Total Kuota</span>
              <strong>{formatNumber(totalFormasiTop50)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Formasi jenjang sarjana
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Pelamar MS</span>
              <strong>{formatNumber(totalPelamarTop50)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Lolos seleksi administrasi
              </span>
            </div>
            <div>
              <span className="eyebrow">Rasio Gabungan</span>
              <strong>{formatRatio(avgRatio)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Rata-rata pelamar per kursi
              </span>
            </div>
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Setiap baris pada dataset mentah SSCASN telah dideduplikasi
            berdasarkan <code>formasi_id</code> unik sebelum dijumlahkan agar
            angka kuota dan pelamar MS tidak terhitung ganda.
          </p>
        </section>

        <FormasiHubClient items={items} />

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 560 }}>
            <h2>Sudah memilih instansi incaran?</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
              Bandingkan kisi-kisi SKB per jabatan, ukur skor aman di kalkulator
              passing grade KepmenPANRB 674/2026, lalu uji kesiapanmu lewat
              simulasi CAT SKD gratis.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/kisi-kisi-skb">
              Lihat 50 Jabatan & SKB
            </Link>
            <Link
              className="button button-secondary"
              href="/alat/kalkulator-passing-grade-cpns"
            >
              Kalkulator Passing Grade
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
