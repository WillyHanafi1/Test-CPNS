import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Briefcase, Check, Info } from "lucide-react";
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
  getAllJabatan,
  getJabatanBySlug,
  getJabatanDatasetMeta,
  getRelatedJabatan,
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
  return getAllJabatan().map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getJabatanBySlug(slug);
  if (!item) {
    return buildPageMetadata({
      title: "Jabatan Tidak Ditemukan",
      description: "Halaman kisi-kisi SKB dan formasi jabatan tidak tersedia.",
      path: `/kisi-kisi-skb/${slug}`,
      noIndex: true,
    });
  }

  const syllabusHint =
    item.skbMateri.length > 0
      ? "Dilengkapi materi pokok SKB CAT BKN resmi (Lampiran II)."
      : "Lengkap dengan sebaran instansi pembuka dan target peringkat 3× SKD.";

  return buildPageMetadata({
    title: `Kisi-Kisi SKB & Formasi ${item.name} — ${formatNumber(item.totalFormasi)} Kuota`,
    description: `Formasi CPNS ${item.name}: ${formatNumber(item.totalFormasi)} kuota di ${formatNumber(item.agencyCount)} instansi, ${formatNumber(item.totalPelamarMs)} pelamar MS (${formatRatio(item.competitionRatio)}). ${syllabusHint}`,
    path: `/kisi-kisi-skb/${item.slug}`,
    keywords: [
      `kisi kisi skb ${item.name.toLowerCase()}`,
      `formasi cpns ${item.name.toLowerCase()}`,
      `keketatan ${item.name.toLowerCase()}`,
      "materi pokok skb cat bkn",
      "passing grade skd cpns 2026",
    ],
  });
}

export default async function JabatanDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getJabatanBySlug(slug);
  if (!item) {
    notFound();
  }

  const meta = getJabatanDatasetMeta();
  const comp = competitionLabel(item.competitionRatio);
  const slot3x = skdSlotLimit(item.totalFormasi);
  const advancePct = skdAdvanceRatePercent(
    item.totalFormasi,
    item.totalPelamarMs,
  );
  const related = getRelatedJabatan(item, 6);
  const hasSkb = item.skbMateri.length > 0;
  const totalSkbBullets = item.skbMateri.reduce(
    (sum, sec) => sum + sec.items.length,
    0,
  );
  const topAgency = item.topInstansi[0];

  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Kisi-Kisi SKB & Jabatan", path: "/kisi-kisi-skb" },
    { name: item.name, path: `/kisi-kisi-skb/${item.slug}` },
  ];

  const faqs = [
    {
      question: `Berapa kuota formasi dan tingkat keketatan jabatan ${item.name}?`,
      answer: `Pada dataset SSCASN BKN jenjang sarjana yang telah dideduplikasi per formasi_id, jabatan ${item.name} dibuka sebanyak ${formatNumber(item.totalFormasi)} formasi di ${formatNumber(item.agencyCount)} instansi dengan total ${formatNumber(item.totalPelamarMs)} pelamar MS, menghasilkan rasio keketatan rata-rata ${formatRatio(item.competitionRatio)} (${comp.label}).`,
    },
    {
      question: `Instansi mana yang membuka formasi ${item.name} paling banyak?`,
      answer: topAgency
        ? `Instansi dengan alokasi terbesar pada dataset ini adalah ${topAgency.name} sebanyak ${formatNumber(topAgency.formasi)} formasi (${formatNumber(topAgency.pelamarMs)} pelamar MS, rasio ${formatRatio(topAgency.competitionRatio)}).`
        : `Data instansi pembuka dapat dilihat pada tabel sebaran instansi di halaman ini.`,
    },
    {
      question: `Bagaimana syarat lolos dari SKD ke SKB untuk jabatan ${item.name}?`,
      answer: `Peserta jalur umum wajib melampaui seluruh nilai ambang batas SKD KepmenPANRB 674/2026 (TWK ≥ 65, TIU ≥ 80, TKP ≥ 166) serta masuk peringkat terbaik maksimal 3× jumlah formasi di unit penempatan yang dilamar. Secara nasional, batas 3× formasi untuk ${item.name} setara ${formatNumber(slot3x)} kursi SKB.`,
    },
  ] as const;

  const pageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${canonicalUrl(`/kisi-kisi-skb/${item.slug}`)}#webpage`,
    name: `Kisi-Kisi SKB & Formasi CPNS ${item.name}`,
    description: `Data formasi, rasio keketatan, sebaran instansi, dan panduan SKB CAT BKN untuk jabatan ${item.name}.`,
    url: canonicalUrl(`/kisi-kisi-skb/${item.slug}`),
    inLanguage: "id-ID",
    dateModified: `${meta.generatedAt}T19:00:00+07:00`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: {
      "@type": "Occupation",
      name: item.name,
      occupationLocation: {
        "@type": "Country",
        name: "Indonesia",
      },
    },
  };

  return (
    <AppShell
      title={`Kisi-Kisi SKB & Formasi ${item.name}`}
      description={`Peta nasional ${formatNumber(item.totalFormasi)} formasi di ${formatNumber(item.agencyCount)} instansi, rasio keketatan ${formatRatio(item.competitionRatio)}, kisaran gaji, serta panduan persiapan SKD & SKB untuk ${item.name}.`}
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
          <Briefcase size={13} aria-hidden="true" />
          {formatNumber(item.agencyCount)} Instansi Pembuka
        </span>
        <span className={badgeClassForTone(comp.tone)}>
          Persaingan {comp.label}
        </span>
        {hasSkb ? (
          <span className="badge badge-green">
            <BookOpen size={12} aria-hidden="true" />
            Silabus Resmi Lampiran II ({totalSkbBullets} poin)
          </span>
        ) : null}
        <span>
          Diperbarui{" "}
          <time dateTime={`${meta.generatedAt}T19:00:00+07:00`}>
            24 Desember 2026
          </time>
        </span>
      </div>

      <div className="stack" style={{ maxWidth: 960 }}>
        <section className="panel stack" aria-labelledby="ringkasan-jabatan">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                STATISTIK NASIONAL TERDEDUPLIKASI
              </p>
              <h2 id="ringkasan-jabatan">
                Ringkasan Formasi & Keketatan {item.name}
              </h2>
            </div>
            <span className="muted" style={{ fontSize: 13 }}>
              {formatNumber(item.unitCount)} titik penempatan
            </span>
          </div>

          <div className="score-grid" style={{ margin: "8px 0" }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Total Formasi</span>
              <strong>{formatNumber(item.totalFormasi)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Di {formatNumber(item.agencyCount)} instansi
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Pelamar MS</span>
              <strong>{formatNumber(item.totalPelamarMs)}</strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Lolos seleksi administrasi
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
            {comp.summary}
          </p>
        </section>

        <section className="panel stack" aria-labelledby="materi-pokok-skb">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                MATERI POKOK SKB DENGAN CAT BKN
              </p>
              <h2 id="materi-pokok-skb">Kisi-Kisi SKB {item.name}</h2>
            </div>
            {hasSkb ? (
              <span className="badge badge-green">
                Rujukan Resmi KemenPANRB / BKN
              </span>
            ) : (
              <span className="badge badge-neutral">
                Verifikasi Pengumuman Instansi
              </span>
            )}
          </div>

          {hasSkb ? (
            <>
              <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
                Daftar materi pokok berikut dikutip langsung dari dokumen resmi{" "}
                <strong>{meta.skbSource}</strong> untuk jabatan{" "}
                <strong>{item.name}</strong>:
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: 16,
                }}
              >
                {item.skbMateri.map((sec) => (
                  <div
                    key={sec.section}
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 12,
                      padding: "16px 18px",
                      background: "var(--surface-subtle)",
                    }}
                  >
                    <h3 style={{ marginBottom: 10 }}>{sec.section}</h3>
                    <ol
                      className="muted"
                      style={{
                        margin: 0,
                        paddingLeft: 20,
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        fontSize: 13.5,
                      }}
                    >
                      {sec.items.map((bullet, idx) => (
                        <li key={`${sec.section}-${idx}`}>{bullet}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
              <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
                Catatan: Instansi tertentu dapat menambahkan SKB non-CAT
                (wawancara, praktik kerja, atau psikotes) sesuai pengumuman
                resmi masing-masing instansi.
              </p>
            </>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              <div className="notice" style={{ alignItems: "flex-start" }}>
                <div className="inline" style={{ alignItems: "flex-start", gap: 10 }}>
                  <Info size={18} aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
                  <p style={{ margin: 0, fontSize: 13.5 }}>
                    Dokumen rujukan parsial Lampiran II yang terindeks pada
                    halaman ini belum memuat rincian butir SKB khusus untuk{" "}
                    <strong>{item.name}</strong>. TOCPNS tidak mengarang
                    silabus; pastikan mengacu pada Surat Edaran Menteri PANRB
                    tentang Materi Pokok Soal SKB dengan CAT serta pengumuman
                    resmi instansi tujuanmu.
                  </p>
                </div>
              </div>
              <ul className="check-list muted">
                <li>
                  <Check size={17} aria-hidden="true" />
                  <span>
                    Materi SKB CAT BKN disusun oleh Instansi Pembina Jabatan
                    Fungsional atau Instansi Teknis yang terdiri atas{" "}
                    <strong>Kemampuan Umum</strong> (regulasi dasar & konsep
                    umum bidang) dan <strong>Kemampuan Khusus</strong> (teknis
                    pelaksanaan tugas jabatan).
                  </span>
                </li>
                <li>
                  <Check size={17} aria-hidden="true" />
                  <span>
                    Bobot integrasi nilai akhir CPNS secara umum adalah{" "}
                    <strong>40% SKD</strong> dan <strong>60% SKB</strong>,
                    sehingga keunggulan di kedua tahap saling menopang.
                  </span>
                </li>
              </ul>
            </div>
          )}
        </section>

        <section className="panel stack" aria-labelledby="instansi-pembuka">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              SEBARAN INSTANSI PEMBUKA
            </p>
            <h2 id="instansi-pembuka">
              Instansi dengan Kuota {item.name} Terbesar
            </h2>
          </div>

          <div
            role="region"
            aria-label={`Instansi pembuka terbesar untuk ${item.name}`}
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
                    Instansi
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
                    Profil Instansi
                  </th>
                </tr>
              </thead>
              <tbody>
                {item.topInstansi.map((ins) => {
                  const insComp = competitionLabel(ins.competitionRatio);
                  return (
                    <tr
                      key={ins.name}
                      style={{ borderBottom: "1px solid var(--line)" }}
                    >
                      <td style={{ padding: "11px 12px", fontWeight: 600 }}>
                        {ins.instansiSlug ? (
                          <Link
                            href={`/formasi/${ins.instansiSlug}`}
                            style={{ color: "var(--accent)" }}
                            className="hover:underline"
                          >
                            {ins.name}
                          </Link>
                        ) : (
                          ins.name
                        )}
                      </td>
                      <td
                        style={{
                          padding: "11px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatNumber(ins.formasi)}
                      </td>
                      <td
                        style={{
                          padding: "11px 12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                        className="muted"
                      >
                        {formatNumber(ins.pelamarMs)}
                      </td>
                      <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                        <div className="inline" style={{ gap: 6 }}>
                          <span>{formatRatio(ins.competitionRatio)}</span>
                          <span className={badgeClassForTone(insComp.tone)}>
                            {insComp.label}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                        {ins.instansiSlug ? (
                          <Link
                            href={`/formasi/${ins.instansiSlug}`}
                            className="markdown-link"
                            style={{ fontSize: 13 }}
                          >
                            Detail Formasi →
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

        <section className="panel stack" aria-labelledby="target-skd-jabatan">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              ANALISIS PERSAINGAN & TARGET SKD 3× FORMASI
            </p>
            <h2 id="target-skd-jabatan">
              Syarat Tembus Tahap SKB untuk {item.name}
            </h2>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Sebelum menghadapi SKB, pelamar wajib lolos SKD dan menempati
            peringkat <strong>3× jumlah kebutuhan</strong>. Secara nasional,
            jabatan {item.name} menyediakan estimasi{" "}
            <strong>{formatNumber(slot3x)} slot peserta SKB</strong> dari{" "}
            <strong>{formatNumber(item.totalPelamarMs)} pelamar MS</strong>{" "}
            (sekitar <strong>{advancePct.toLocaleString("id-ID")}%</strong>{" "}
            pelamar MS yang dapat melaju ke SKB).
          </p>
          <div className="inline" style={{ flexWrap: "wrap", gap: 8 }}>
            {item.formasiTypes.map((ft) => (
              <span key={ft.label} className="badge badge-neutral">
                {ft.label}: {formatNumber(ft.formasi)} formasi
              </span>
            ))}
          </div>
        </section>

        <section className="stack" aria-labelledby="faq-jabatan">
          <h2 id="faq-jabatan">Pertanyaan Umum Jabatan {item.name}</h2>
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

        <section className="panel stack" aria-labelledby="jabatan-terkait">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <h2 id="jabatan-terkait">Bandingkan dengan Jabatan Terkait</h2>
            <Link
              href="/kisi-kisi-skb"
              className="markdown-link"
              style={{ fontSize: 13 }}
            >
              Lihat semua 50 jabatan →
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
                href={`/kisi-kisi-skb/${rel.slug}`}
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
            <h2>Amankan tiket SKB lewat skor SKD tinggi</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
              Kerjakan simulasi CAT SKD 110 soal dalam 100 menit sesuai
              KepmenPANRB 674/2026 untuk mengukur posisimu terhadap batas 3×
              formasi.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Lihat Katalog Paket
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
