import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import SkbHubClient from "./SkbHubClient";
import {
  formatNumber,
  getAllJabatan,
  getJabatanDatasetMeta,
} from "@/lib/pseo";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  canonicalUrl,
  SITE_URL,
} from "@/lib/seo";

const PAGE_PATH = "/kisi-kisi-skb";

export const metadata: Metadata = buildPageMetadata({
  title: "Kisi-Kisi SKB & Data Formasi 50 Jabatan CPNS Terbanyak",
  description:
    "Pelajari peta kuota nasional, rasio keketatan, sebaran instansi pembuka, dan rujukan materi pokok SKB CAT BKN untuk 50 jabatan CPNS sarjana terpopuler.",
  path: PAGE_PATH,
  keywords: [
    "kisi kisi skb cpns",
    "materi pokok skb cat bkn",
    "jabatan cpns terbanyak",
    "keketatan jabatan cpns",
    "formasi pranata komputer auditor perencana",
    "skb cpns 2026",
  ],
});

export default function KisiKisiSkbHubPage() {
  const items = getAllJabatan();
  const meta = getJabatanDatasetMeta();

  const totalFormasiTop50 = items.reduce((sum, j) => sum + j.totalFormasi, 0);
  const totalPelamarTop50 = items.reduce((sum, j) => sum + j.totalPelamarMs, 0);
  const withSyllabusCount = items.filter((j) => j.skbMateri.length > 0).length;

  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Kisi-Kisi SKB & Jabatan", path: PAGE_PATH },
  ];

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${canonicalUrl(PAGE_PATH)}#collection`,
    name: "Kisi-Kisi SKB CAT BKN & Formasi 50 Jabatan CPNS Teratas",
    description:
      "Direktori 50 jabatan CPNS jenjang sarjana teratas lengkap dengan kuota nasional, sebaran instansi, rasio keketatan, dan rujukan materi pokok SKB CAT BKN resmi.",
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
        url: canonicalUrl(`/kisi-kisi-skb/${item.slug}`),
      })),
    },
  };

  return (
    <AppShell
      title="Kisi-Kisi SKB & Peta Formasi 50 Jabatan CPNS"
      description="Bandingkan kuota nasional, jumlah instansi pembuka, rasio persaingan, dan rujukan materi pokok SKB CAT BKN untuk 50 jabatan fungsional & pelaksana CPNS paling banyak dibuka."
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
        · Sumber formasi: {meta.sourceDataset} (
        {formatNumber(meta.totalEntitiesInDataset)} jabatan unik) · Silabus SKB:{" "}
        {meta.skbSource}.
      </p>

      <div className="stack">
        <section
          className="panel"
          aria-label="Ringkasan agregat 50 jabatan teratas"
        >
          <p className="eyebrow" style={{ marginBottom: 4 }}>
            PETA JABATAN PRIORITAS
          </p>
          <h2 style={{ marginBottom: 0 }}>
            Ringkasan 50 Jabatan CPNS Sarjana Terpadat
          </h2>
          <div className="score-grid" style={{ marginBottom: 8 }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Jabatan Terkurasi</span>
              <strong>{items.length}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Fungsional & pelaksana
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Total Kuota</span>
              <strong>{formatNumber(totalFormasiTop50)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Akumulasi seluruh instansi
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Pelamar MS</span>
              <strong>{formatNumber(totalPelamarTop50)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Pesaing terverifikasi
              </span>
            </div>
            <div>
              <span className="eyebrow">Rujukan Lampiran II</span>
              <strong>{withSyllabusCount}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Butir materi pokok resmi
              </span>
            </div>
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Materi pokok SKB hanya ditampilkan apabila tersedia kecocokan
            langsung pada dokumen resmi Lampiran II CAT BKN. Untuk jabatan di
            luar lampiran tersebut, halaman menyajikan data formasi, keketatan,
            dan daftar instansi pembuka secara akurat tanpa karangan silabus.
          </p>
        </section>

        <SkbHubClient items={items} />

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 560 }}>
            <h2>Lolos SKD dulu sebelum menghadapi SKB</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
              Hanya peserta yang lulus ambang batas SKD sekaligus masuk
              peringkat 3× formasi yang berhak mengikuti SKB. Latih kecepatan
              110 soal CAT SKD sekarang.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/formasi">
              Jelajahi 50 Instansi
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Lihat Katalog Paket
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
