import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import PassingGradeCalculatorClient from "./PassingGradeCalculatorClient";
import {
  buildBreadcrumbJsonLd,
  buildCalculatorAppJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  CONTENT_DATES,
} from "@/lib/seo";

const PAGE_PATH = "/alat/kalkulator-passing-grade-cpns";

export const metadata: Metadata = buildPageMetadata({
  title: "Kalkulator Passing Grade SKD CPNS 2026 (KepmenPANRB 674/2026)",
  description:
    "Hitung skor TWK, TIU, TKP dan cek otomatis kelulusan passing grade SKD CPNS 2026 untuk jalur umum, Cumlaude, Diaspora, Disabilitas, Papua, plus syarat SKD 2024.",
  path: PAGE_PATH,
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  keywords: [
    "kalkulator passing grade cpns 2026",
    "hitung skor skd cpns",
    "cek kelulusan twk tiu tkp",
    "simulasi nilai ambang batas cpns 2026",
    "cek syarat pakai nilai skd 2024",
  ],
});

const CALCULATOR_FAQS = [
  {
    question: "Bagaimana cara menghitung skor SKD CPNS 2026?",
    answer:
      "TWK (30 soal) dan TIU (35 soal) memberi +5 poin untuk setiap jawaban benar dan 0 untuk salah/kosong. TKP (45 soal) memberi bobot 1 hingga 5 poin per soal dan 0 jika kosong. Total skor maksimal SKD adalah 550 poin.",
  },
  {
    question: "Berapa skor aman agar lolos ke tahap SKB CPNS?",
    answer:
      "Lolos nilai ambang batas (minimal 311 untuk jalur umum) baru syarat pertama. Untuk melaju ke SKB, peserta harus masuk peringkat terbaik maksimal 3 kali jumlah formasi. Banyak formasi populer membutuhkan skor total di atas 390–420.",
  },
  {
    question: "Apakah kalkulator ini bisa dipakai tanpa mendaftar akun?",
    answer:
      "Ya, kalkulator passing grade SKD CPNS 2026 di TOCPNS bisa digunakan gratis dan langsung di browser tanpa perlu login.",
  },
] as const;

export default function PassingGradeCalculatorPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Passing Grade 2026", path: "/panduan/passing-grade-cpns-2026" },
    { name: "Kalkulator Passing Grade", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Kalkulator Passing Grade SKD CPNS 2026"
      description="Simulasikan skor TWK, TIU, dan TKP terhadap nilai ambang batas resmi KepmenPANRB Nomor 674 Tahun 2026 serta cek syarat pemakaian nilai SKD 2024."
      action={
        <Link href="/catalog" className="button button-small">
          Coba Simulasi CAT
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd data={buildCalculatorAppJsonLd()} />
      <JsonLd data={buildFaqJsonLd(CALCULATOR_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Diperbarui{" "}
        <time dateTime={CONTENT_DATES.kalkulatorPassingGrade}>
          24 Desember 2026
        </time>{" "}
        · Mengacu pada Lampiran I & II KepmenPANRB Nomor 674 Tahun 2026.
      </p>

      <div className="stack" style={{ maxWidth: 900, gap: 24 }}>
        <PassingGradeCalculatorClient />

        <section className="stack" aria-labelledby="faq-kalkulator">
          <h2 id="faq-kalkulator">Pertanyaan Umum Seputar Hitungan Skor SKD</h2>
          {CALCULATOR_FAQS.map(({ question, answer }) => (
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
      </div>
    </AppShell>
  );
}
