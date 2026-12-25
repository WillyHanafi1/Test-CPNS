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
  CONTENT_DATES,
} from "@/lib/seo";

const PAGE_PATH = "/panduan/passing-grade-cpns-2026";

export const metadata: Metadata = buildPageMetadata({
  title: "Passing Grade SKD CPNS 2026 — KepmenPANRB 674/2026 Lengkap",
  description:
    "Tabel resmi passing grade SKD CPNS 2026 (KepmenPANRB 674/2026): jalur umum TWK 65, TIU 80, TKP 166; Cumlaude/Diaspora, Disabilitas/Papua, dan aturan SKD 2024.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: CONTENT_DATES.passingGradePublished,
  modifiedTime: CONTENT_DATES.passingGradeModified,
  keywords: [
    "passing grade cpns 2026",
    "nilai ambang batas skd cpns 2026",
    "kepmenpanrb 674 tahun 2026",
    "passing grade cumlaude diaspora cpns 2026",
    "passing grade disabilitas papua cpns 2026",
    "pakai nilai skd 2024 di cpns 2026",
  ],
});

const THRESHOLD_ROWS = [
  {
    jalur: "Kebutuhan Umum",
    twk: "≥ 65",
    tiu: "≥ 80",
    tkp: "≥ 166",
    kumulatif: "Wajib lulus ketiganya (min. 311)",
  },
  {
    jalur: "Lulusan Terbaik (Cum Laude)",
    twk: "—",
    tiu: "≥ 85",
    tkp: "—",
    kumulatif: "≥ 311",
  },
  {
    jalur: "Diaspora",
    twk: "—",
    tiu: "≥ 85",
    tkp: "—",
    kumulatif: "≥ 311",
  },
  {
    jalur: "Penyandang Disabilitas",
    twk: "—",
    tiu: "≥ 60",
    tkp: "—",
    kumulatif: "≥ 286",
  },
  {
    jalur: "Putra/Putri Papua",
    twk: "—",
    tiu: "≥ 60",
    tkp: "—",
    kumulatif: "≥ 286",
  },
  {
    jalur: "Olahragawan Berprestasi",
    twk: "—",
    tiu: "—",
    tkp: "—",
    kumulatif: "Mengikuti nilai terendah pelamar kebutuhan khusus tersebut",
  },
];

const SCORING_SUMMARY = [
  { label: "TWK", count: "30 soal", weight: "Benar +5 · Salah/kosong 0", max: "Maks 150" },
  { label: "TIU", count: "35 soal", weight: "Benar +5 · Salah/kosong 0", max: "Maks 175" },
  { label: "TKP", count: "45 soal", weight: "Skala poin 1–5 · Kosong 0", max: "Maks 225" },
  { label: "Total SKD", count: "110 soal", weight: "100 menit (130 mnt netra)", max: "Maks 550" },
];

const PASSING_GRADE_FAQS = [
  {
    question: "Apakah nilai total 400 sudah pasti lolos SKD CPNS 2026 jalur umum?",
    answer:
      "Belum tentu. Pada kebutuhan umum, peserta wajib memenuhi ketiga nilai ambang batas sekaligus (TWK ≥ 65, TIU ≥ 80, dan TKP ≥ 166). Jika salah satu subtes kurang 1 poin saja—misalnya TWK 60—status tetap tidak memenuhi ambang batas. Selain itu, peserta yang lanjut ke SKB dibatasi paling banyak 3 kali jumlah formasi berdasarkan peringkat terbaik.",
  },
  {
    question: "Apakah nilai SKD CPNS 2024 bisa dipakai kembali di CPNS 2026?",
    answer:
      "Bisa, sesuai Lampiran I huruf F angka 6 KepmenPANRB 674/2026. Syaratnya: menggunakan NIK yang sama di SSCASN, melamar jenjang pendidikan yang sama, memenuhi nilai ambang batas SKD 2026 pada jenis kebutuhan yang dilamar, dan lulus seleksi administrasi 2026. Pelamar yang memilih memakai nilai SKD 2024 tidak dapat mengikuti ujian SKD 2026.",
  },
  {
    question: "Berapa durasi ujian SKD CAT BKN tahun 2026?",
    answer:
      "Durasi standar SKD adalah 100 menit untuk 110 butir soal. Khusus pelamar penyandang disabilitas sensorik netra yang melamar pada kebutuhan khusus penyandang disabilitas diberikan waktu 130 menit.",
  },
  {
    question: "Apakah ada pengurangan nilai (minus) jika jawaban salah?",
    answer:
      "Tidak ada sistem minus pada SKD CAT BKN. Pada TWK dan TIU, jawaban salah atau kosong bernilai 0. Pada TKP, setiap opsi bernilai 1 hingga 5 poin dan kosong bernilai 0, sehingga seluruh 110 soal sebaiknya selalu terisi.",
  },
] as const;

export default function PassingGradeCpns2026Page() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Tips CPNS", path: "/tips" },
    { name: "Passing Grade CPNS 2026", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Passing Grade SKD CPNS 2026"
      description="Ringkasan resmi nilai ambang batas SKD, pembobotan 110 soal, durasi CAT BKN, dan ketentuan pemakaian nilai SKD 2024 berdasarkan KepmenPANRB Nomor 674 Tahun 2026."
      action={
        <Link href="/catalog" className="button button-small">
          Coba Simulasi SKD
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline:
            "Passing Grade SKD CPNS 2026 Resmi (KepmenPANRB Nomor 674 Tahun 2026)",
          description:
            "Tabel lengkap nilai ambang batas SKD CPNS 2026 jalur umum (TWK 65, TIU 80, TKP 166) dan kebutuhan khusus serta ketentuan penggunaan nilai SKD 2024.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: CONTENT_DATES.passingGradePublished,
          dateModified: CONTENT_DATES.passingGradeModified,
          about: [
            "Nilai Ambang Batas SKD CPNS 2026",
            "KepmenPANRB Nomor 674 Tahun 2026",
            "Seleksi Kompetensi Dasar (SKD)",
          ],
        })}
      />
      <JsonLd data={buildFaqJsonLd(PASSING_GRADE_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Diperbarui{" "}
        <time dateTime={CONTENT_DATES.passingGradeModified}>
          2 Desember 2026
        </time>{" "}
        · Sumber resmi:{" "}
        <a
          href={kepmenpanrb674Href()}
          target="_blank"
          rel="noopener noreferrer"
          className="markdown-link"
        >
          KepmenPANRB Nomor 674 Tahun 2026 (Salinan Resmi JDIH · PDF)
          <ExternalLink
            size={12}
            aria-hidden="true"
            style={{ display: "inline", marginLeft: 4 }}
          />
        </a>
      </p>
      <nav
        aria-label="Daftar isi passing grade"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#tabel-ambang-batas", label: "Tabel Ambang Batas" },
          { href: "#pembobotan-skd", label: "Pembobotan & Durasi" },
          { href: "#aturan-nilai-2024", label: "Nilai SKD 2024" },
          { href: "#faq-passing-grade", label: "FAQ" },
        ].map((item) => (
          <a key={item.href} href={item.href} className="filter" style={{ minHeight: 36, padding: "6px 12px" }}>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="stack" style={{ maxWidth: 900 }}>
        <section className="panel stack" aria-labelledby="tabel-ambang-batas">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                LAMPIRAN II · KEPMENPANRB 674/2026
              </p>
              <h2 id="tabel-ambang-batas">
                Tabel Nilai Ambang Batas SKD CPNS 2026
              </h2>
            </div>
            <span className="badge badge-green">Ditetapkan 20 Nov 2026</span>
          </div>

          <div
            role="region"
            aria-label="Tabel Nilai Ambang Batas SKD CPNS 2026"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 560,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <caption className="sr-only">
                Nilai ambang batas SKD CPNS 2026 untuk jalur umum dan kebutuhan khusus
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Jenis Kebutuhan
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                    TWK
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                    TIU
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                    TKP
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Nilai Kumulatif
                  </th>
                </tr>
              </thead>
              <tbody>
                {THRESHOLD_ROWS.map((row) => (
                  <tr
                    key={row.jalur}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>
                      {row.jalur}
                    </td>
                    <td
                      style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                      aria-label={row.twk === "—" ? "Tidak ditetapkan secara terpisah" : undefined}
                    >
                      {row.twk}
                    </td>
                    <td
                      style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                      aria-label={row.tiu === "—" ? "Tidak ditetapkan secara terpisah" : undefined}
                    >
                      {row.tiu}
                    </td>
                    <td
                      style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                      aria-label={row.tkp === "—" ? "Tidak ditetapkan secara terpisah" : undefined}
                    >
                      {row.tkp}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.kumulatif}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="muted" style={{ fontSize: 13 }}>
            Alokasi kebutuhan khusus di Instansi Pusat meliputi Cum Laude,
            Penyandang Disabilitas, Diaspora, Putra/Putri Papua, dan Olahragawan
            Berprestasi. Di Instansi Daerah mencakup Cum Laude, Penyandang
            Disabilitas, dan Diaspora.
          </p>
        </section>

        <section className="panel stack" aria-labelledby="pembobotan-skd">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              LAMPIRAN I HURUF F · SISTEM SKORING
            </p>
            <h2 id="pembobotan-skd">
              Jumlah Soal, Pembobotan Nilai, dan Durasi CAT
            </h2>
          </div>

          <div className="score-grid">
            {SCORING_SUMMARY.map((item) => (
              <div key={item.label} style={{ paddingRight: 12 }}>
                <span className="eyebrow">{item.label}</span>
                <strong>{item.count}</strong>
                <span
                  className="muted"
                  style={{ display: "block", fontSize: 12, marginTop: 4 }}
                >
                  {item.weight} · {item.max}
                </span>
              </div>
            ))}
          </div>

          <p className="muted">
            Untuk lulus ke tahap Seleksi Kompetensi Bidang (SKB), peserta tidak
            cukup hanya melewati nilai ambang batas—peserta juga harus masuk
            peringkat terbaik paling banyak <strong>3 kali jumlah kebutuhan</strong>{" "}
            jabatan yang dilamar.
          </p>
        </section>

        <section className="panel stack" aria-labelledby="aturan-nilai-2024">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              KETENTUAN KHUSUS 2026
            </p>
            <h2 id="aturan-nilai-2024">
              Syarat Penggunaan Nilai SKD 2024 pada CPNS 2026
            </h2>
          </div>
          <p className="muted">
            Berdasarkan Lampiran I huruf F angka 6 KepmenPANRB 674/2026, pelamar
            CPNS 2026 boleh memilih memakai nilai SKD tahun anggaran 2024 jika
            memenuhi kelima syarat berikut:
          </p>
          <ul className="check-list muted">
            {[
              "Melamar di SSCASN menggunakan NIK yang sama dengan pendaftaran tahun anggaran 2024.",
              "Melamar pada jenjang pendidikan yang sama dengan tahun anggaran 2024.",
              "Boleh melamar pada jabatan dan/atau instansi yang sama maupun berbeda.",
              "Nilai SKD 2024 memenuhi Nilai Ambang Batas SKD 2026 sesuai jenis kebutuhan yang dilamar.",
              "Dinyatakan lulus seleksi administrasi pada pengadaan PNS tahun anggaran 2026.",
            ].map((item) => (
              <li key={item}>
                <Check size={17} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="muted" style={{ fontSize: 13 }}>
            Catatan penting: jika memilih menggunakan nilai SKD 2024, peserta
            tidak bisa mengikuti ujian SKD 2026. Sebaliknya, jika memilih ikut
            SKD 2026, nilai yang dipakai adalah hasil SKD 2026.
          </p>
        </section>

        <section className="stack" aria-labelledby="faq-passing-grade">
          <h2 id="faq-passing-grade">
            Pertanyaan Umum Seputar Passing Grade CPNS 2026
          </h2>
          {PASSING_GRADE_FAQS.map(({ question, answer }) => (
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

        <section className="panel stack" aria-labelledby="panduan-cara-cepat">
          <h2 id="panduan-cara-cepat">Pelajari Cara Cepat Tiap Subtes SKD</h2>
          <p className="muted" style={{ margin: 0 }}>
            Siapkan strategi pengerjaan cepat per subtes agar skor aman di atas
            ambang batas.
          </p>
          <div className="inline">
            <Link
              className="button button-small button-secondary"
              href="/panduan/cara-cepat-twk"
            >
              Cara Cepat TWK <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/cara-cepat-tiu"
            >
              Cara Cepat TIU <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/cara-cepat-tkp"
            >
              Cara Cepat TKP <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Uji posisimu terhadap ambang batas sekarang</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Kerjakan simulasi CAT 110 soal dalam 100 menit di TOCPNS dan lihat
              otomatis rincian skor TWK, TIU, TKP serta status ambang batasnya.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/alat/kalkulator-passing-grade-cpns">
              Buka Kalkulator Passing Grade
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Mulai paket gratis
            </Link>
            <Link
              className="button button-secondary"
              href="/panduan/kisi-kisi-skd-twk-tiu-tkp"
            >
              Lihat Kisi-Kisi SKD
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
