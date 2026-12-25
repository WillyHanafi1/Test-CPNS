import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ExternalLink, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP_DISPLAY,
  whatsappHref,
} from "@/lib/contact";
import {
  kepmenpanrb674Href,
  OFFICIAL_REGULATION_URLS,
} from "@/lib/references";
import {
  buildAboutPageJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildPageMetadata,
  CONTENT_DATES,
} from "@/lib/seo";

const PAGE_PATH = "/tentang";

export const metadata: Metadata = buildPageMetadata({
  title: "Tentang TOCPNS — Metodologi & Standar Kurasi Soal SKD CPNS",
  description:
    "Profil independen TOCPNS, acuan regulasi KepmenPANRB 674/2026, standar penyusunan serta verifikasi 110 soal CAT SKD CPNS, dan kebijakan transparansi layanan.",
  path: PAGE_PATH,
  keywords: [
    "tentang tocpns",
    "metodologi soal cpns",
    "simulasi cat skd independen",
    "kurasi soal hots cpns 2026",
  ],
});

const EDITORIAL_STANDARDS = [
  {
    title: "1. Acuan Regulasi Primer",
    detail:
      "Komposisi 110 soal (30 TWK, 35 TIU, 45 TKP), batas waktu 100 menit, serta nilai ambang batas jalur umum dan kebutuhan khusus mengacu langsung pada KepmenPANRB Nomor 674 Tahun 2026.",
  },
  {
    title: "2. Kurasi & Verifikasi Editorial Manual",
    detail:
      "Soal dan pembahasan disusun serta ditinjau secara editorial: soal TWK merujuk pada UUD NRI Tahun 1945, peraturan perundang-undangan berlaku, KBBI VI, dan EYD V; soal TIU diverifikasi ulang perhitungannya; soal TKP disusun dengan tangga bobot skor 5 hingga 1 yang konsisten.",
  },
  {
    title: "3. Keseimbangan Kunci & Integritas Penilaian",
    detail:
      "Distribusi opsi jawaban A–E diseimbangkan per subtes tanpa pola berulang, disertai pemeriksaan kesesuaian antara bobot skor di basis data dan teks pembahasan sebelum paket diterbitkan.",
  },
  {
    title: "4. Koreksi Terbuka dari Peserta",
    detail:
      "Setiap halaman pembahasan dilengkapi tombol pelaporan soal agar kekeliruan ketik, rujukan pasal, atau ambiguitas opsi dapat ditinjau dan diperbaiki secara cepat oleh tim pengelola.",
  },
] as const;

const OFFICIAL_REFERENCES = [
  {
    label: "KepmenPANRB Nomor 674 Tahun 2026 (Salinan Resmi JDIH MenPANRB · PDF)",
    href: kepmenpanrb674Href(),
  },
  {
    label: "Portal Resmi SSCASN BKN",
    href: OFFICIAL_REGULATION_URLS.sscasn,
  },
  {
    label: "Simulasi CAT Resmi BKN",
    href: OFFICIAL_REGULATION_URLS.catBkn,
  },
] as const;

export default function AboutPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Tentang TOCPNS", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Tentang TOCPNS"
      description="Ruang latihan simulasi CAT SKD CPNS independen yang berfokus pada ketepatan materi, transparansi penilaian, dan kenyamanan berlatih."
      action={
        <Link href="/catalog" className="button button-small">
          Lihat Paket Soal
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd data={buildOrganizationJsonLd()} />
      <JsonLd data={buildAboutPageJsonLd()} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Diperbarui{" "}
        <time dateTime={CONTENT_DATES.tentang}>24 Desember 2026</time> ·
        Platform independen, bukan situs resmi BKN atau instansi pemerintah.
      </p>

      <div className="stack" style={{ maxWidth: 860 }}>
        <section className="panel stack" aria-labelledby="profil-tocpns">
          <div className="inline" style={{ gap: 8 }}>
            <ShieldCheck size={20} color="var(--accent)" aria-hidden="true" />
            <h2 id="profil-tocpns" style={{ margin: 0 }}>
              Mengapa TOCPNS Dibangun
            </h2>
          </div>
          <p className="muted">
            TOCPNS dirancang untuk membantu calon peserta CPNS berlatih dalam
            suasana yang mendekati ujian CAT BKN sebenarnya—tanpa gangguan,
            dengan pencatatan waktu per soal, penyimpanan jawaban otomatis,
            serta evaluasi kelemahan submateri setelah ujian selesai.
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Model aksesnya dibuat transparan: peserta dapat mencoba TO 1 secara
            gratis, membuka bonus TO 2 dan TO 3 melalui program undangan, atau
            memilih keanggotaan TOCPNS Pro sekali bayar untuk 365 hari tanpa
            perpanjangan otomatis maupun auto-debit.
          </p>
        </section>

        <section className="panel stack" aria-labelledby="standar-editorial">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              STANDAR KURASI & VERIFIKASI
            </p>
            <h2 id="standar-editorial">
              Bagaimana Soal & Panduan Disusun
            </h2>
          </div>
          <div className="stack" style={{ gap: 14 }}>
            {EDITORIAL_STANDARDS.map((item, idx) => (
              <div
                key={item.title}
                style={{
                  paddingTop: idx === 0 ? 0 : 14,
                  borderTop: idx === 0 ? "none" : "1px solid var(--line)",
                }}
              >
                <h3 style={{ marginBottom: 4 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0 }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="panel stack" aria-labelledby="rujukan-resmi">
          <h2 id="rujukan-resmi">Rujukan Regulasi & Batasan Layanan</h2>
          <p className="muted" style={{ margin: 0 }}>
            TOCPNS adalah platform latihan mandiri dan{" "}
            <strong>tidak berafiliasi dengan BKN maupun KemenPANRB</strong>.
            Kelulusan seleksi CPNS resmi tetap ditentukan sepenuhnya oleh hasil
            ujian CAT instansi pemerintah dan peringkat formasi yang dilamar.
          </p>
          <ul className="check-list muted">
            {OFFICIAL_REFERENCES.map((ref) => (
              <li key={ref.href}>
                <Check size={16} aria-hidden="true" />
                <a
                  href={ref.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="markdown-link"
                >
                  {ref.label}
                  <ExternalLink
                    size={12}
                    aria-hidden="true"
                    style={{ display: "inline", marginLeft: 4 }}
                  />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel stack" aria-labelledby="kontak-pengelola">
          <h2 id="kontak-pengelola">Kontak Pengelola & Pelaporan Koreksi</h2>
          <p className="muted" style={{ margin: 0 }}>
            Masukan mengenai akurasi soal, kendala teknis, maupun pertanyaan
            transaksi dapat dikirim langsung melalui WhatsApp (
            {SUPPORT_WHATSAPP_DISPLAY}) atau email ({SUPPORT_EMAIL}).
          </p>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link href="/support" className="button">
              Buka Halaman Kontak
            </Link>
            <a
              href={whatsappHref("Halo Admin TOCPNS, saya ingin memberi masukan...")}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-secondary"
            >
              WhatsApp Admin
            </a>
            <Link href="/alat/kalkulator-passing-grade-cpns" className="button button-secondary">
              Coba Kalkulator Passing Grade
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
