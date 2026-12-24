import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, BookOpen } from "lucide-react";
import AppShell from "@/components/AppShell";
import HomeTrustStrip from "@/components/HomeTrustStrip";
import HomeExamPreview from "@/components/HomeExamPreview";
import HomeProPrice from "@/components/HomeProPrice";
import JsonLd from "@/components/JsonLd";
import {
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
  buildWebSiteJsonLd,
  DEFAULT_DESCRIPTION,
  DEFAULT_KEYWORDS,
  DEFAULT_TITLE,
} from "@/lib/seo";
import {
  fetchPublicMembershipOffer,
  fetchPublicStats,
} from "@/lib/server-api";

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: DEFAULT_TITLE,
  absoluteTitle: true,
  description: DEFAULT_DESCRIPTION,
  path: "/",
  keywords: DEFAULT_KEYWORDS,
});

const HOME_FAQS = [
  {
    question: "Jenis soal apa yang ada di TOCPNS?",
    answer:
      "Latihan mencakup soal pengetahuan, penerapan, dan penalaran (HOTS) dalam simulasi TWK, TIU, dan TKP.",
  },
  {
    question: "Apakah saya bisa mencoba latihan gratis?",
    answer:
      "Semua peserta bisa mengerjakan TO 1 gratis. Kalau kamu daftar lewat undangan, kamu juga bisa buka TO 2 setelah menyelesaikan TO 1 sesuai syarat. Kamu bisa buka TO 2 dengan 1 teman aktif dan TO 3 dengan total 2 teman aktif.",
  },
  {
    question: "Apakah Paket Pro diperpanjang otomatis?",
    answer:
      "Satu pembayaran memberi 365 hari akses Pro. Untuk memperpanjang, kamu bisa membeli akses lagi.",
  },
  {
    question:
      "Siapa yang bisa saya hubungi jika ada kendala akun atau pembayaran?",
    answer:
      "Hubungi admin melalui WhatsApp atau email di halaman Kontak. Halaman tersebut bisa dibuka sebelum masuk akun.",
  },
] as const;

export default async function Home() {
  const [initialStats, initialOffer] = await Promise.all([
    fetchPublicStats(),
    fetchPublicMembershipOffer(),
  ]);

  return (
    <AppShell>
      <JsonLd data={buildWebSiteJsonLd()} />
      <JsonLd data={buildOrganizationJsonLd()} />
      <JsonLd data={buildWebApplicationJsonLd(initialOffer?.price ?? 50000)} />
      <JsonLd data={buildFaqJsonLd(HOME_FAQS)} />
      <section className="hero-home">
        <div>
          <span className="badge hero-label">
            Simulasi CAT SKD CPNS 2026 · KepmenPANRB 674/2026
          </span>
          <h1 style={{ marginTop: 24 }}>
            Latihan terarah.
            <br />
            <span style={{ color: "var(--accent)" }}>Langkah lebih yakin.</span>
          </h1>
          <p className="muted">
            Simulasi CAT SKD CPNS 2026 dengan 110 soal penalaran (HOTS) TWK,
            TIU, dan TKP berdurasi 100 menit lengkap dengan pembahasan per opsi
            dan evaluasi ambang batas.
          </p>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/catalog">
              Coba paket gratis
              <ArrowRight size={17} />
            </Link>
            <Link className="button button-secondary" href="/simulasi-gratis">
              Mini Tryout Tanpa Login
            </Link>
            <Link className="button button-secondary" href="/catalog/upgrade">
              Lihat TOCPNS Pro
            </Link>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            Bisa digunakan di ponsel dan komputer.
          </p>
        </div>
        <section className="hero-art" aria-labelledby="cara-berlatih">
          <div className="panel stack">
            <BookOpen aria-hidden="true" color="var(--accent)" size={30} />
            <h2 id="cara-berlatih">Cara berlatih</h2>
            <ol className="hero-steps" role="list">
              {[
                "Pilih paket soal",
                "Kerjakan simulasi soal dengan waktu terukur",
                "Tinjau jawabanmu",
              ].map((text, i) => (
                <li key={text}>
                  <span className="badge" aria-hidden="true">0{i + 1}</span>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </section>

      <HomeTrustStrip initialStats={initialStats} />

      <div className="home-section">
        <HomeExamPreview />
      </div>

      <section className="home-section">
        <div className="package-grid">
          {[
            [
              "Simulasi CAT",
              "Pantau sisa waktu dan pindah antarsoal dengan mudah. Jawabanmu tersimpan otomatis saat berlatih.",
            ],
            [
              "Pembahasan per soal",
              "Pelajari alasan di balik jawaban dan lihat bobot poin untuk mengevaluasi hasil latihanmu.",
            ],
            [
              "Leaderboard & Statistik",
              "Bandingkan skor percobaan pertama secara adil dan pantau penguasaan sub-topik terlemahmu.",
            ],
          ].map(([title, description]) => (
            <article className="panel stack" key={title}>
              <Check size={21} color="var(--accent)" aria-hidden="true" />
              <h2>{title}</h2>
              <p className="muted">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section stack">
        <h2>Paket gratis dan Pro</h2>
        <div
          className="two-column"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
          }}
        >
          <article className="panel stack">
            <div className="between">
              <span className="badge badge-neutral">Gratis</span>
              <strong>Rp0</strong>
            </div>
            <h3>Coba simulasi SKD</h3>
            <ul className="check-list muted">
              <li>
                <Check size={18} aria-hidden="true" />
                <span>
                  Mulai dengan 110 soal TO 1 gratis. Buka TO 2 dan TO 3 lewat{" "}
                  <Link className="markdown-link" href="/referral">
                    Referral
                  </Link>
                  .
                </span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>
                  Kerjakan simulasi CAT dengan batas waktu. Jawaban tersimpan
                  otomatis.
                </span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>
                  Lihat nilai per subtes dan pembahasan setelah selesai.
                </span>
              </li>
            </ul>
            <Link className="button button-secondary" href="/catalog">
              Lihat Paket Gratis
            </Link>
          </article>

          <article
            className="panel stack"
            style={{ borderColor: "var(--accent-border)" }}
          >
            <HomeProPrice initialOffer={initialOffer} />
            <h3>Latihan dengan lebih banyak paket</h3>
            <ul className="check-list muted">
              <li>
                <Check size={18} aria-hidden="true" />
                <span>
                  Akses semua paket soal Pro yang tersedia, termasuk paket baru
                  yang dirilis selama masa aktif.
                </span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>
                  Baca pembahasan, lihat tren nilai, dan kenali sub-topik yang
                  perlu dilatih lagi.
                </span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>
                  Sekali bayar untuk 1 tahun (365 hari). Tidak ada perpanjangan
                  otomatis / auto-debit.
                </span>
              </li>
            </ul>
            <Link className="button" href="/catalog/upgrade">
              Lihat detail Pro
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>

      <section className="home-section stack" aria-labelledby="panduan-alat-gratis">
        <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
          <div>
            <h2 id="panduan-alat-gratis">Panduan & alat gratis SKD CPNS 2026</h2>
            <p className="muted" style={{ marginTop: 6 }}>
              Bisa langsung dipakai tanpa masuk akun untuk memetakan ambang
              batas, kisi-kisi resmi, dan cara cepat pengerjaan.
            </p>
          </div>
          <Link className="button button-small button-secondary" href="/tips">
            Semua panduan
          </Link>
        </div>
        <div className="package-grid">
          {[
            {
              href: "/simulasi-gratis",
              badge: "15 Soal · 15 Menit",
              title: "Mini Tryout CAT Tanpa Login",
              description:
                "Langsung rasakan simulasi 5 TWK, 5 TIU, dan 5 TKP di browser tanpa daftar akun, lengkap pembahasan.",
            },
            {
              href: "/alat/kalkulator-passing-grade-cpns",
              badge: "Alat Gratis",
              title: "Kalkulator Passing Grade 2026",
              description:
                "Hitung skor TWK, TIU, TKP untuk 6 jalur resmi KepmenPANRB 674/2026, plus cek syarat nilai SKD 2024.",
            },
            {
              href: "/panduan/bank-soal-pdf",
              badge: "14 PDF Gratis",
              title: "Bank Soal & Drill PDF SKD",
              description:
                "Unduh kumpulan PDF panduan cara cepat serta drill soal TWK, TIU, TKP dan pembahasan lengkap.",
            },
            {
              href: "/panduan/skor-aman-skd-cpns",
              badge: "Riset Data Resmi",
              title: "Analisis Skor Aman 3× Formasi",
              description:
                "Pelajari jarak antara passing grade 311 dan skor aman menembus SKB berdasarkan data agregat resmi.",
            },
            {
              href: "/panduan/latihan-tiu",
              badge: "Latihan Mandiri",
              title: "Latihan TWK, TIU & TKP per Topik",
              description:
                "Pilih submateri deret angka, pekerja, silogisme, atau studi kasus TKP 6 domain tanpa batas waktu.",
            },
            {
              href: "/formasi",
              badge: "50 Instansi & SKB",
              title: "Data Formasi & Keketatan SSCASN",
              description:
                "Bandingkan kuota, jumlah pelamar MS, rasio keketatan, rentang gaji, dan kisi-kisi SKB jabatan populer.",
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="panel stack"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <span className="badge badge-neutral" style={{ alignSelf: "flex-start" }}>
                {item.badge}
              </span>
              <h3 style={{ margin: 0 }}>{item.title}</h3>
              <p className="muted" style={{ margin: 0 }}>
                {item.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section stack">
        <div className="between" style={{ flexWrap: "wrap" }}>
          <h2>Pertanyaan umum</h2>
          <div className="inline">
            <Link className="button button-small button-secondary" href="/faq">
              Lihat semua pertanyaan
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/support"
            >
              Hubungi admin
            </Link>
          </div>
        </div>
        <div className="stack">
          {HOME_FAQS.map(({ question, answer }) => (
            <details className="panel" key={question}>
              <summary style={{ cursor: "pointer", fontWeight: 650 }}>
                {question}
              </summary>
              <p className="muted" style={{ marginTop: 12 }}>
                {answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <div className="home-section">
        <section className="feature-card between">
          <div>
            <h2>Siap berlatih?</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Pilih paket sesuai kebutuhan latihanmu.
            </p>
          </div>
          <Link className="button" href="/catalog">
            Lihat Paket Soal
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
