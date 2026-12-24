import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Building2, Calculator, Check } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  badgeClassForTone,
  competitionLabel,
  formatNumber,
  formatRatio,
  formatRupiah,
  formatRupiahShort,
  getAllInstansi,
  getInstansiBySlug,
  getInstansiDatasetMeta,
  getRelatedInstansi,
  skdAdvanceRatePercent,
  skdSlotLimit,
} from "@/lib/pseo";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  canonicalUrl,
  SITE_URL,
} from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getAllInstansi().map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getInstansiBySlug(slug);
  if (!item) {
    return buildPageMetadata({
      title: "Instansi Tidak Ditemukan",
      description: "Halaman data formasi instansi CPNS tidak tersedia.",
      path: `/formasi/${slug}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: `Formasi CPNS ${item.name} — ${formatNumber(item.totalFormasi)} Kuota & Keketatan`,
    description: `Data SSCASN ${item.name}: ${formatNumber(item.totalFormasi)} formasi, ${formatNumber(item.totalPelamarMs)} pelamar MS (rasio ${formatRatio(item.competitionRatio)}), gaji ${formatRupiahShort(item.salaryMin)}–${formatRupiahShort(item.salaryMax)}, dan daftar jabatan teratas.`,
    path: `/formasi/${item.slug}`,
    keywords: [
      `formasi cpns ${item.name.toLowerCase()}`,
      `keketatan cpns ${item.name.toLowerCase()}`,
      `gaji cpns ${item.name.toLowerCase()}`,
      "data sscasn bkn",
      "passing grade cpns 2026",
    ],
  });
}

export default async function InstansiDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getInstansiBySlug(slug);
  if (!item) {
    notFound();
  }

  const meta = getInstansiDatasetMeta();
  const comp = competitionLabel(item.competitionRatio);
  const slot3x = skdSlotLimit(item.totalFormasi);
  const advancePct = skdAdvanceRatePercent(
    item.totalFormasi,
    item.totalPelamarMs,
  );
  const related = getRelatedInstansi(item, 6);
  const topPosition = item.topJabatan[0];

  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Formasi Instansi", path: "/formasi" },
    { name: item.name, path: `/formasi/${item.slug}` },
  ];

  const faqs = [
    {
      question: `Berapa total formasi dan pelamar MS CPNS di ${item.name}?`,
      answer: `Berdasarkan data SSCASN BKN jenjang sarjana yang telah dideduplikasi per formasi_id, ${item.name} membuka ${formatNumber(item.totalFormasi)} formasi pada ${formatNumber(item.distinctJabatanCount)} ragam jabatan dengan total ${formatNumber(item.totalPelamarMs)} pelamar memenuhi syarat (MS), atau rasio keketatan ${formatRatio(item.competitionRatio)} (${comp.label}).`,
    },
    {
      question: `Berapa kisaran gaji CPNS di ${item.name}?`,
      answer: `Rentang penghasilan tercantum pada data formasi SSCASN untuk ${item.name} berada di kisaran ${formatRupiah(item.salaryMin)} hingga ${formatRupiah(item.salaryMax)} per bulan, bergantung pada jabatan, golongan, dan unit penempatan.`,
    },
    {
      question: `Bagaimana peluang lolos SKD menuju tahap SKB di ${item.name}?`,
      answer: `Sesuai ketentuan KepmenPANRB 674/2026, peserta jalur umum wajib memenuhi nilai ambang batas (TWK ≥ 65, TIU ≥ 80, TKP ≥ 166) sekaligus masuk peringkat terbaik maksimal 3× jumlah formasi. Secara agregat pada ${item.name}, batas 3× formasi setara ${formatNumber(slot3x)} kursi SKB dari ${formatNumber(item.totalPelamarMs)} pelamar MS (sekitar ${advancePct.toLocaleString("id-ID")}% pelamar MS).`,
    },
  ] as const;

  const pageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${canonicalUrl(`/formasi/${item.slug}`)}#webpage`,
    name: `Formasi CPNS ${item.name} — Kuota, Rasio Keketatan & Rentang Gaji`,
    description: `Ringkasan data SSCASN terdeduplikasi untuk ${item.name}: ${formatNumber(item.totalFormasi)} formasi, ${formatNumber(item.totalPelamarMs)} pelamar MS, rasio ${formatRatio(item.competitionRatio)}.`,
    url: canonicalUrl(`/formasi/${item.slug}`),
    inLanguage: "id-ID",
    dateModified: `${meta.generatedAt}T19:00:00+07:00`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: {
      "@type": "GovernmentOrganization",
      name: item.name,
    },
  };

  return (
    <AppShell
      title={`Formasi CPNS ${item.name}`}
      description={`Analisis kuota ${formatNumber(item.totalFormasi)} formasi, ${formatNumber(item.totalPelamarMs)} pelamar MS, tingkat keketatan ${formatRatio(item.competitionRatio)}, sebaran jalur kebutuhan, dan jabatan terbanyak di ${item.name}.`}
      action={
        <Link href="/simulasi-gratis" className="button button-small">
          Latihan SKD Gratis
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd data={pageJsonLd} />
      <JsonLd data={buildFaqJsonLd(faqs)} />

      <Breadcrumbs items={breadcrumbs} />

      <div
        className="inline muted"
        style={{ fontSize: 13, marginBottom: 18, gap: 10 }}
      >
        <span className="badge badge-neutral">
          <Building2 size={13} aria-hidden="true" />
          {item.category}
        </span>
        <span className={badgeClassForTone(comp.tone)}>
          Persaingan {comp.label}
        </span>
        <span>
          Diperbarui{" "}
          <time dateTime={`${meta.generatedAt}T19:00:00+07:00`}>
            24 Desember 2026
          </time>{" "}
          · Sumber: {meta.sourceDataset}
        </span>
      </div>

      <div className="stack" style={{ maxWidth: 960 }}>
        <section className="panel stack" aria-labelledby="ringkasan-instansi">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                DATA AGREGAT TERDEDUPLIKASI
              </p>
              <h2 id="ringkasan-instansi">
                Ringkasan Formasi & Keketatan {item.name}
              </h2>
            </div>
            <span className="muted" style={{ fontSize: 13 }}>
              {formatNumber(item.unitCount)} unit penempatan ·{" "}
              {formatNumber(item.distinctJabatanCount)} ragam jabatan
            </span>
          </div>

          <div className="score-grid" style={{ margin: "8px 0" }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Total Formasi</span>
              <strong>{formatNumber(item.totalFormasi)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Kuota jenjang sarjana
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Pelamar MS</span>
              <strong>{formatNumber(item.totalPelamarMs)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Memenuhi syarat berkas
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Rasio Keketatan</span>
              <strong>{formatRatio(item.competitionRatio)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Kategori: {comp.label}
              </span>
            </div>
            <div>
              <span className="eyebrow">Rentang Gaji</span>
              <strong style={{ fontSize: 22 }}>
                {formatRupiahShort(item.salaryMin)} –{" "}
                {formatRupiahShort(item.salaryMax)}
              </strong>
              <span className="muted" style={{ fontSize: 12 }}>
                {formatRupiah(item.salaryMin)} s.d.{" "}
                {formatRupiah(item.salaryMax)}
              </span>
            </div>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            {comp.summary}{" "}
            {topPosition ? (
              <>
                Jabatan dengan alokasi terbesar di {item.name} adalah{" "}
                <strong>{topPosition.name}</strong> sebanyak{" "}
                <strong>{formatNumber(topPosition.formasi)} formasi</strong>{" "}
                (rasio {formatRatio(topPosition.competitionRatio)}).
              </>
            ) : null}
          </p>
        </section>

        <section className="panel stack" aria-labelledby="jabatan-teratas">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              PETA JABATAN UTAMA
            </p>
            <h2 id="jabatan-teratas">
              Daftar Jabatan Terbanyak di {item.name}
            </h2>
          </div>

          <div
            role="region"
            aria-label={`Jabatan terbanyak di ${item.name}`}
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
                    Jabatan
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Formasi
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Pelamar MS
                  </th>
                  <th
                    scope="col"
                    style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                  >
                    Keketatan
                  </th>
                  <th
                    scope="col"
                    style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                  >
                    Kisi-Kisi SKB
                  </th>
                </tr>
              </thead>
              <tbody>
                {item.topJabatan.map((jab) => {
                  const jabComp = competitionLabel(jab.competitionRatio);
                  return (
                    <tr
                      key={jab.name}
                      style={{ borderBottom: "1px solid var(--line)" }}
                    >
                      <td style={{ padding: "11px 12px", fontWeight: 600 }}>
                        {jab.jabatanSlug ? (
                          <Link
                            href={`/kisi-kisi-skb/${jab.jabatanSlug}`}
                            style={{ color: "var(--accent)" }}
                            className="hover:underline"
                          >
                            {jab.name}
                          </Link>
                        ) : (
                          jab.name
                        )}
                      </td>
                      <td
                        style={{
                          padding: "11px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatNumber(jab.formasi)}
                      </td>
                      <td
                        style={{
                          padding: "11px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                        className="muted"
                      >
                        {formatNumber(jab.pelamarMs)}
                      </td>
                      <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                        <div className="inline" style={{ gap: 6 }}>
                          <span>{formatRatio(jab.competitionRatio)}</span>
                          <span className={badgeClassForTone(jabComp.tone)}>
                            {jabComp.label}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                        {jab.jabatanSlug ? (
                          <Link
                            href={`/kisi-kisi-skb/${jab.jabatanSlug}`}
                            className="markdown-link"
                            style={{ fontSize: 13 }}
                          >
                            Lihat SKB →
                          </Link>
                        ) : (
                          <span className="muted" style={{ fontSize: 12 }}>
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="sebaran-jalur">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              JENIS KEBUTUHAN FORMASI
            </p>
            <h2 id="sebaran-jalur">Sebaran Jalur Kebutuhan {item.name}</h2>
          </div>

          <div
            role="region"
            aria-label={`Sebaran jalur kebutuhan ${item.name}`}
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 500,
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
                    Jalur Kebutuhan
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Kuota
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Porsi
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Pelamar MS
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Rasio Jalur
                  </th>
                </tr>
              </thead>
              <tbody>
                {item.formasiTypes.map((ft) => {
                  const share =
                    item.totalFormasi > 0
                      ? Math.round((ft.formasi / item.totalFormasi) * 1000) / 10
                      : 0;
                  const jalurRatio =
                    ft.formasi > 0
                      ? Math.round((ft.pelamarMs / ft.formasi) * 10) / 10
                      : 0;
                  return (
                    <tr
                      key={ft.label}
                      style={{ borderBottom: "1px solid var(--line)" }}
                    >
                      <td style={{ padding: "10px 12px", fontWeight: 600 }}>
                        {ft.label}
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatNumber(ft.formasi)}
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                        className="muted"
                      >
                        {share.toLocaleString("id-ID")}%
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                        className="muted"
                      >
                        {formatNumber(ft.pelamarMs)}
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatRatio(jalurRatio)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="target-skd-instansi">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              STRATEGI LOLOS SKD → SKB (KEPMENPANRB 674/2026)
            </p>
            <h2 id="target-skd-instansi">
              Target Peringkat 3× Formasi di {item.name}
            </h2>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Untuk melaju dari SKD ke tahap SKB, pelamar harus melampaui nilai
            ambang batas sekaligus masuk peringkat terbaik paling banyak{" "}
            <strong>3 kali jumlah formasi</strong>. Pada {item.name}, estimasi
            kuota lolos ke SKB secara agregat mencapai{" "}
            <strong>{formatNumber(slot3x)} kursi</strong> dari{" "}
            <strong>{formatNumber(item.totalPelamarMs)} pelamar MS</strong>{" "}
            (sekitar <strong>{advancePct.toLocaleString("id-ID")}%</strong>{" "}
            pelamar MS).
          </p>
          <ul className="check-list muted">
            <li>
              <Check size={17} aria-hidden="true" />
              <span>
                Jalur Umum wajib lulus seluruh ambang batas: TWK ≥ 65, TIU ≥ 80,
                dan TKP ≥ 166 (total minimal 311 dari 550).
              </span>
            </li>
            <li>
              <Check size={17} aria-hidden="true" />
              <span>
                Untuk tingkat keketatan {formatRatio(item.competitionRatio)},
                fokuskan surplus poin pada TIU dan TKP agar posisi peringkat
                tetap aman di batas 3× formasi.
              </span>
            </li>
            <li>
              <Check size={17} aria-hidden="true" />
              <span>
                Gunakan{" "}
                <Link
                  href="/alat/kalkulator-passing-grade-cpns"
                  className="markdown-link"
                >
                  Kalkulator Passing Grade CPNS 2026
                </Link>{" "}
                untuk memverifikasi skor latihanmu terhadap ketentuan
                KepmenPANRB 674/2026.
              </span>
            </li>
          </ul>
        </section>

        <section className="stack" aria-labelledby="faq-instansi">
          <h2 id="faq-instansi">Pertanyaan Umum Formasi {item.name}</h2>
          {faqs.map(({ question, answer }) => (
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

        <section className="panel stack" aria-labelledby="instansi-terkait">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <h2 id="instansi-terkait">Bandingkan dengan Instansi Serupa</h2>
            <Link href="/formasi" className="markdown-link" style={{ fontSize: 13 }}>
              Lihat semua 50 instansi →
            </Link>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 12,
            }}
          >
            {related.map((rel) => (
              <Link
                key={rel.slug}
                href={`/formasi/${rel.slug}`}
                className="panel"
                style={{
                  padding: "14px 16px",
                  textDecoration: "none",
                  color: "var(--ink)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                <span style={{ fontWeight: 650, fontSize: 14 }}>
                  {rel.name}
                </span>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  {formatNumber(rel.totalFormasi)} formasi · Rasio{" "}
                  {formatRatio(rel.competitionRatio)}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Siap bersaing di {item.name}?</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
              Latih manajemen waktu 110 soal TWK, TIU, TKP dalam 100 menit
              dengan simulasi CAT standar BKN dan pembahasan lengkap.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              className="button button-secondary"
              href="/alat/kalkulator-passing-grade-cpns"
            >
              <Calculator size={15} aria-hidden="true" />
              Kalkulator Passing Grade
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
