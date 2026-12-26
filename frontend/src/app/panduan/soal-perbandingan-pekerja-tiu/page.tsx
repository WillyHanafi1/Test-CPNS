import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Calculator, Check } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

const PAGE_PATH = "/panduan/soal-perbandingan-pekerja-tiu";
const PUBLISHED_DATE = "2026-12-24T20:00:00+07:00";
const MODIFIED_DATE = "2026-12-24T20:00:00+07:00";

export const metadata: Metadata = buildPageMetadata({
  title:
    "Soal Perbandingan Pekerja & Laju Kerja TIU CPNS 2026 — 6 Varian + Rumus Cepat",
  description:
    "Kupas tuntas 6 varian soal perbandingan berbalik nilai pekerja TIU CPNS 2026: proyek berhenti di tengah jalan, 3 variabel, laju gabungan, pipa isi-kuras, dan jebakan ceil.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: PUBLISHED_DATE,
  modifiedTime: MODIFIED_DATE,
  keywords: [
    "soal perbandingan berbalik nilai pekerja tiu cpns",
    "rumus cepat laju kerja cpns 2026",
    "soal pekerja berhenti di tengah jalan",
    "soal pipa mengisi dan menguras tangki tiu",
    "perbandingan campuran 3 variabel cpns",
    "pembulatan ke atas pekerja tiu cpns",
  ],
});

const SIX_VARIANTS = [
  {
    code: "Varian 1",
    name: "Perbandingan Berbalik Nilai Dasar",
    formula: "P1 × H1 = P2 × H2",
    whenToUse:
      "Beban proyek tetap (1 proyek yang sama), jam kerja harian sama, hanya jumlah pekerja dan lama hari yang berubah.",
    watchOut:
      "Cek pertanyaan akhir: apakah meminta TOTAL pekerja (P2) atau TAMBAHAN pekerja (P2 − P1).",
  },
  {
    code: "Varian 2",
    name: "Pekerjaan Terhenti di Tengah Jalan",
    formula: "Sisa Beban = P × (H_total − H_jalan); P_baru = Sisa Beban ÷ H_sisa",
    whenToUse:
      "Proyek sudah berjalan beberapa hari, lalu libur/terhenti sementara, tetapi harus tetap rampung pada tenggat semula.",
    watchOut:
      "Rumus kilat tambahan pekerja: ΔP = (P × H_henti) ÷ H_sisa. H_sisa = H_total − H_jalan − H_henti.",
  },
  {
    code: "Varian 3",
    name: "Perbandingan Campuran 3 Variabel vs Output",
    formula: "O1 / (P1 · H1 · J1) = O2 / (P2 · H2 · J2)",
    whenToUse:
      "Output (seragam, meja, meter jalan), jumlah pekerja (P), hari (H), dan jam kerja/hari (J) berubah bersamaan.",
    watchOut:
      "Letakkan Output (hasil kerja) di pembilang dan seluruh sumber daya (P × H × J) di penyebut agar tidak tertukar senilai vs berbalik nilai.",
  },
  {
    code: "Varian 4",
    name: "Laju Kerja Gabungan 2–3 Orang/Mesin",
    formula: "1/T = 1/A + 1/B (+ 1/C)",
    whenToUse:
      "Beberapa orang atau mesin dengan kecepatan berbeda bekerja bersama menyelesaikan satu pekerjaan yang sama.",
    watchOut:
      "Untuk soal bertahap (mis. A+B kerja dulu lalu C bergabung), metode unit KPK jauh lebih cepat dan minim salah pecahan.",
  },
  {
    code: "Varian 5",
    name: "Tangki / Pipa Isi vs Kuras",
    formula: "1/T = 1/A + 1/B − 1/C",
    whenToUse:
      "Satu atau lebih pipa mengisi tandon sementara satu saluran/kebocoran menguras secara bersamaan.",
    watchOut:
      "Pipa pengisi bertanda positif (+), saluran kuras/bocor bertanda negatif (−). Pastikan laju neto positif agar tandon bisa penuh.",
  },
  {
    code: "Varian 6",
    name: "Pembulatan ke Atas (ceil) Pekerja Minimum",
    formula: "P_min = ceil(Sisa Beban ÷ H_sisa)",
    whenToUse:
      "Hasil bagi pekerja berbentuk desimal (mis. 17,23 pekerja atau tambahan 3,23 orang) dan syarat soal adalah selesai tepat waktu / tidak terlambat.",
    watchOut:
      "Jangan pernah pakai pembulatan biasa! 3,23 orang WAJIB dibulatkan ke atas menjadi 4 orang; jika dibulatkan ke 3 orang, proyek pasti molor.",
  },
] as const;

const WORKED_EXAMPLES = [
  {
    number: "01",
    variant: "Varian 1 · Berbalik Nilai Dasar",
    problem:
      "Sebuah proyek pengaspalan jalan desa direncanakan selesai dalam 24 hari oleh 15 pekerja dengan kecepatan kerja seragam. Karena jadwal peresmian dimajukan, proyek harus rampung dalam 18 hari. Berapa tambahan pekerja yang diperlukan?",
    answer: "5 pekerja",
    steps: [
      "Hitung total beban proyek dalam satuan orang-hari: P1 × H1 = 15 × 24 = 360 orang-hari.",
      "Karena target hari berubah menjadi H2 = 18 hari, total pekerja yang diperlukan adalah P2 = 360 ÷ 18 = 20 pekerja.",
      "Soal menanyakan TAMBAHAN pekerja, bukan total pekerja: ΔP = 20 − 15 = 5 pekerja.",
    ],
    check:
      "Verifikasi: 20 pekerja × 18 hari = 360 orang-hari (cocok 100% dengan beban awal).",
  },
  {
    number: "02",
    variant: "Varian 2 · Pekerjaan Terhenti di Tengah Jalan",
    problem:
      "Renovasi gedung arsip ditargetkan selesai dalam 30 hari oleh 24 pekerja. Setelah berjalan selama 12 hari, pekerjaan terpaksa dihentikan selama 6 hari akibat keterlambatan material. Agar proyek tetap selesai tepat waktu sesuai jadwal awal, berapa tambahan pekerja yang dibutuhkan?",
    answer: "12 pekerja",
    steps: [
      "Tentukan sisa hari rencana sebelum berhenti: 30 − 12 = 18 hari, sehingga sisa beban = 24 × 18 = 432 orang-hari.",
      "Hitung sisa hari efektif setelah terhenti 6 hari: H_sisa = 30 − 12 − 6 = 12 hari.",
      "Total pekerja yang dibutuhkan pada 12 hari terakhir: P_baru = 432 ÷ 12 = 36 pekerja.",
      "Tambahan pekerja = 36 − 24 = 12 pekerja. (Cek rumus kilat: ΔP = (24 × 6) ÷ 12 = 144 ÷ 12 = 12 pekerja).",
    ],
    check:
      "Verifikasi: (24 × 12) + (36 × 12) = 288 + 432 = 720 orang-hari = 24 × 30.",
  },
  {
    number: "03",
    variant: "Varian 3 · Perbandingan Campuran 3 Variabel",
    problem:
      "Sebanyak 8 penjahit mampu menyelesaikan 360 seragam dinas dalam 6 hari dengan jam kerja 5 jam/hari. Jika instansi memesan 630 seragam yang harus selesai dalam 7 hari dan jam kerja ditambah menjadi 6 jam/hari, berapa total penjahit yang diperlukan (asumsi produktivitas identik)?",
    answer: "10 penjahit",
    steps: [
      "Gunakan rasio produktivitas tetap: O1 / (P1 · H1 · J1) = O2 / (P2 · H2 · J2).",
      "Hitung produktivitas per orang-jam pada kondisi awal: 360 / (8 × 6 × 5) = 360 / 240 = 3/2 = 1,5 seragam per orang-jam.",
      "Masukkan kondisi kedua: 630 / (P2 × 7 × 6) = 3/2 → 630 / (42 · P2) = 3/2.",
      "Sederhanakan: 42 · P2 = 630 × 2 ÷ 3 = 420 → P2 = 420 ÷ 42 = 10 penjahit.",
    ],
    check:
      "Verifikasi: 10 penjahit × 7 hari × 6 jam × 1,5 seragam/jam = 420 × 1,5 = 630 seragam.",
  },
  {
    number: "04",
    variant: "Varian 4 · Laju Kerja Gabungan 3 Mesin (Bertahap)",
    problem:
      "Untuk mendigitalisasi 1 batch arsip kepegawaian, Mesin A dapat menyelesaikan sendirian dalam 12 jam, Mesin B dalam 15 jam, dan Mesin C dalam 20 jam. Jika Mesin A dan B bekerja bersama selama 2 jam pertama lalu Mesin C ikut membantu hingga selesai, berapa total waktu dari awal sampai seluruh batch rampung?",
    answer: "5,5 jam (5 jam 30 menit)",
    steps: [
      "Cara cepat metode KPK: ambil total pekerjaan = KPK(12, 15, 20) = 60 unit arsip.",
      "Hitung laju tiap mesin: A = 60÷12 = 5 unit/jam, B = 60÷15 = 4 unit/jam, C = 60÷20 = 3 unit/jam.",
      "Selama 2 jam pertama (A + B): hasil = 2 × (5 + 4) = 18 unit. Sisa pekerjaan = 60 − 18 = 42 unit.",
      "Setelah C bergabung, laju bersama (A + B + C) = 5 + 4 + 3 = 12 unit/jam. Sisa waktu = 42 ÷ 12 = 3,5 jam.",
      "Total waktu dari awal hingga selesai = 2 + 3,5 = 5,5 jam (5 jam 30 menit).",
    ],
    check:
      "Cek rumus pecahan: 2(1/12 + 1/15) = 3/10 selesai → sisa 7/10 dibagi laju gabungan (1/12 + 1/15 + 1/20 = 1/5) = 3,5 jam → total 5,5 jam.",
  },
  {
    number: "05",
    variant: "Varian 5 · Tangki / Pipa Isi vs Kuras",
    problem:
      "Sebuah tandon air kantor dapat diisi penuh oleh Pipa A sendirian dalam 6 jam, dan oleh Pipa B sendirian dalam 9 jam. Sementara itu, saluran kuras C dapat mengosongkan tandon penuh dalam 18 jam. Jika tandon awalnya kosong dan ketiga katup (A, B, dan C) dibuka bersamaan, berapa lama tandon terisi penuh?",
    answer: "4,5 jam (4 jam 30 menit)",
    steps: [
      "Tulis persamaan laju neto: 1/T = 1/A + 1/B − 1/C = 1/6 + 1/9 − 1/18.",
      "Samakan penyebut ke KPK(6, 9, 18) = 18: 1/T = (3 + 2 − 1) / 18 = 4/18 = 2/9 bagian per jam.",
      "Balikkan pecahan untuk mendapatkan waktu penuh: T = 9/2 = 4,5 jam = 4 jam 30 menit.",
    ],
    check:
      "Cek metode unit (kapasitas 18 liter): A mengisi +3 L/jam, B mengisi +2 L/jam, C menguras −1 L/jam → neto +4 L/jam → 18 ÷ 4 = 4,5 jam.",
  },
  {
    number: "06",
    variant: "Varian 6 · Pembulatan ke Atas (ceil) — Jebakan Utama HOTS",
    problem:
      "Proyek perbaikan drainase direncanakan selesai dalam 25 hari oleh 14 pekerja. Setelah bekerja selama 9 hari, proyek terhenti 3 hari karena hujan deras. Berapa tambahan pekerja minimum yang harus direkrut agar proyek selesai tidak melewati tenggat 25 hari?",
    answer: "4 pekerja (bukan 3!)",
    steps: [
      "Sisa beban setelah 9 hari berjalan = 14 × (25 − 9) = 14 × 16 = 224 orang-hari.",
      "Sisa hari efektif setelah terhenti 3 hari = 25 − 9 − 3 = 13 hari.",
      "Hitung tambahan pekerja eksak dengan rumus kilat: ΔP = (14 × 3) ÷ 13 = 42 ÷ 13 ≈ 3,23 pekerja (total eksak = 17,23 pekerja).",
      "Terapkan pembulatan ke atas (ceil): ceil(3,23) = 4 pekerja tambahan (total 18 pekerja).",
    ],
    check:
      "Bukti mengapa 3 pekerja SALAH: jika hanya menambah 3 orang (total 17 pekerja), kapasitas 13 hari = 17 × 13 = 221 orang-hari < 224 (kurang 3 orang-hari, proyek telat!). Dengan +4 orang (18 pekerja), kapasitas = 18 × 13 = 234 ≥ 224 orang-hari (rampung tepat waktu).",
  },
] as const;

const COMMON_TRAPS = [
  {
    title: "Tertukar Perbandingan Senilai vs Berbalik Nilai",
    detail:
      "Jika jumlah pekerja bertambah dan waktu justru makin cepat (turun), itu BERBALIK NILAI (kalikan sejajar: P1 × H1 = P2 × H2). Sebaliknya, jika jumlah pekerja bertambah dan hasil produksi (output) ikut naik, itu SENILAI (bandingkan silang). Paling aman: pakai rumus universal O / (P · H · J) = konstan.",
  },
  {
    title: "Lupa Mengurangi Pekerja Awal saat Ditanya 'Tambahan Pekerja'",
    detail:
      "Di opsi jawaban CAT BKN, nilai total pekerja (mis. 20 atau 36) hampir selalu dipasang sebagai pengecoh di samping nilai tambahan pekerja (5 atau 12). Garis bawahi kata kunci 'tambahan' atau 'total' sebelum menandai opsi.",
  },
  {
    title: "Membulatkan Desimal ke Bawah (Pembulatan Biasa) pada Soal Tenggat",
    detail:
      "Hasil seperti 3,23 pekerja tidak boleh dibulatkan menjadi 3 walaupun angka di belakang koma di bawah 0,5. Karena pekerja tidak bisa dipecah dan syarat soal adalah selesai tepat waktu (kapasitas ≥ beban), pembulatan WAJIB ke atas (ceil).",
  },
  {
    title: "Salah Memasukkan Hari Berhenti pada Sisa Beban",
    detail:
      "Saat proyek terhenti di tengah jalan, sisa beban hanya dikurangi hari yang BENAR-BENAR BEKERJA (H_total − H_jalan), bukan dikurangi hari berhenti. Hari berhenti hanya memangkas penyebut sisa hari efektif (H_total − H_jalan − H_henti).",
  },
] as const;

const PEKERJA_FAQS = [
  {
    question:
      "Kapan saya boleh memakai rumus kilat ΔP = (P × H_henti) ÷ H_sisa?",
    answer:
      "Rumus kilat ΔP = (P × H_henti) ÷ H_sisa berlaku persis ketika proyek sudah berjalan sebagian hari, lalu berhenti selama H_henti hari, dengan produktivitas pekerja seragam dan target selesai tetap di hari semula. Jika hasil akhirnya desimal (misalnya 3,23), langsung bulatkan ke atas (ceil) menjadi 4 pekerja.",
  },
  {
    question:
      "Mana yang lebih cepat untuk soal laju gabungan 3 orang/mesin: rumus 1/T atau metode KPK?",
    answer:
      "Untuk soal sederhana (semua mulai dan selesai bersamaan), keduanya sama cepat. Namun untuk soal HOTS bertahap—seperti A dan B bekerja 2 jam dulu lalu C bergabung, atau salah satu mesin rusak di tengah jalan—metode unit KPK jauh lebih cepat dan tahan salah hitung karena kamu hanya mengoperasikan bilangan bulat.",
  },
  {
    question:
      "Bagaimana jika pada soal perbandingan 3 variabel, satuan jam kerja atau output berbeda?",
    answer:
      "Samakan satuan terlebih dahulu sebelum memasukkan ke rumus O1 / (P1 · H1 · J1) = O2 / (P2 · H2 · J2). Misalnya minggu ubah ke hari (×7), menit ubah ke jam, atau lusin ubah ke buah agar konstanta produktivitas konsisten.",
  },
  {
    question:
      "Mengapa soal pekerja dengan hasil 17,23 harus dibulatkan menjadi 18, bukan 17?",
    answer:
      "Angka 17,23 berarti 17 pekerja masih belum sanggup menyelesaikan 100% sisa beban dalam waktu yang tersisa (kapasitasnya kurang 0,23 pekerja × sisa hari). Karena jumlah manusia harus bilangan bulat dan proyek tidak boleh melewati tenggat, jumlah minimum yang memenuhi syarat kapasitas ≥ beban adalah ceil(17,23) = 18 pekerja.",
  },
] as const;

export default function SoalPerbandinganPekerjaTiuPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TIU", path: "/panduan/cara-cepat-tiu" },
    { name: "Perbandingan Pekerja & Laju Kerja", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Soal Perbandingan Pekerja & Laju Kerja TIU CPNS 2026: 6 Varian Lengkap"
      description="Kumpulan rumus cepat perbandingan berbalik nilai pekerja, proyek terhenti di tengah jalan, campuran 3 variabel, laju gabungan, pipa isi-kuras, dan jebakan pembulatan ceil beserta 6 contoh HOTS."
      action={
        <Link href="/panduan/latihan-tiu" className="button button-small">
          Latihan Soal TIU
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline:
            "Soal Perbandingan Berbalik Nilai Pekerja & Laju Kerja TIU CPNS 2026: 6 Varian + Rumus Cepat",
          description:
            "Panduan 6 varian soal pekerja dan laju kerja TIU CPNS 2026 (berbalik nilai dasar, proyek terhenti, 3 variabel, laju gabungan, tangki isi-kuras, dan ceil) dengan 6 contoh HOTS terverifikasi.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: PUBLISHED_DATE,
          dateModified: MODIFIED_DATE,
          about: [
            "Perbandingan Berbalik Nilai Pekerja TIU CPNS",
            "Rumus Cepat Laju Kerja CPNS 2026",
            "Soal Pekerja Terhenti di Tengah Jalan",
          ],
          steps: SIX_VARIANTS.map((item, idx) => ({
            position: idx + 1,
            name: `${item.code}: ${item.name}`,
            text: `${item.formula}. ${item.whenToUse}`,
          })),
        })}
      />
      <JsonLd data={buildFaqJsonLd(PEKERJA_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Dipublikasikan{" "}
        <time dateTime={PUBLISHED_DATE}>24 Desember 2026</time> · Submateri
        Soal Cerita &amp; Perbandingan Kuantitatif TIU (KepmenPANRB 674/2026) ·
        Estimasi baca 8 menit
      </p>

      <nav
        aria-label="Daftar isi panduan perbandingan pekerja TIU"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#ringkasan-cepat", label: "Jawaban Ringkas" },
          { href: "#tabel-6-varian", label: "Tabel 6 Varian" },
          { href: "#contoh-soal-hots", label: "6 Contoh HOTS" },
          { href: "#jebakan-umum", label: "Jebakan Umum" },
          { href: "#faq-pekerja-tiu", label: "FAQ" },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="filter"
            style={{ minHeight: 36, padding: "6px 12px" }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="stack" style={{ maxWidth: 920 }}>
        {/* Direct 2-sentence answer */}
        <section
          className="feature-card stack"
          aria-labelledby="ringkasan-cepat"
          style={{ gap: 14 }}
        >
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              RINGKASAN RUMUS INTI · TIU NUMERIK
            </p>
            <h2 id="ringkasan-cepat">
              Bagaimana Rumus Cepat Soal Perbandingan Pekerja &amp; Laju Kerja
              TIU CPNS 2026?
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65 }}>
            Seluruh soal pekerja dan laju kerja di TIU CPNS bertumpu pada dua
            prinsip universal: <strong>kekekalan beban orang-hari</strong> (
            <code>O / (P · H · J) = konstan</code>, yang menyederhana menjadi{" "}
            <code>P1 × H1 = P2 × H2</code> saat output dan jam kerja tetap)
            serta <strong>penjumlahan laju kerja</strong> (
            <code>1/T = 1/A + 1/B − 1/C</code> atau metode unit KPK). Jika
            proyek terhenti di tengah jalan, langsung hitung tambahan pekerja
            dengan rumus kilat{" "}
            <code>ΔP = (P × H_henti) ÷ H_sisa</code> lalu wajib bulatkan ke atas
            (<code>ceil</code>) bila hasilnya desimal agar proyek tidak melewati
            tenggat.
          </p>

          <div className="score-grid" style={{ margin: "6px 0 0" }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Cakupan Pola</span>
              <strong>6 Varian</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Dari dasar hingga pipa &amp; ceil
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Rumus Kilat</span>
              <strong>P×H_h/H_s</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Tambahan proyek terhenti
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Target Waktu</span>
              <strong>40–60 dtk</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Dengan metode orang-hari/KPK
              </span>
            </div>
            <div>
              <span className="eyebrow">Jebakan Kritis</span>
              <strong>ceil()</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Desimal pekerja selalu naik
              </span>
            </div>
          </div>
        </section>

        {/* Section 1: Summary Formula Table for all 6 variants */}
        <section className="panel stack" aria-labelledby="tabel-6-varian">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                RINGKASAN 6 VARIAN LENGKAP
              </p>
              <h2 id="tabel-6-varian">
                Tabel Rumus Cepat 6 Varian Soal Pekerja &amp; Laju Kerja TIU
              </h2>
            </div>
            <span className="badge">
              <Calculator size={13} aria-hidden="true" />
              Siap pakai di kertas buram
            </span>
          </div>

          <div
            role="region"
            aria-label="Tabel rumus cepat 6 varian soal perbandingan pekerja dan laju kerja TIU CPNS"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 680,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <caption className="sr-only">
                Ringkasan rumus cepat, kondisi penggunaan, dan titik waspada
                untuk 6 varian soal pekerja dan laju kerja TIU CPNS 2026
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Varian Soal
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Rumus Cepat
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Kapan Dipakai
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Titik Waspada
                  </th>
                </tr>
              </thead>
              <tbody>
                {SIX_VARIANTS.map((v) => (
                  <tr
                    key={v.code}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 650 }}>
                      <span
                        className="eyebrow"
                        style={{ display: "block", marginBottom: 2 }}
                      >
                        {v.code}
                      </span>
                      {v.name}
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {v.formula}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {v.whenToUse}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {v.watchOut}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2: 6 Worked HOTS Examples */}
        <section className="stack" aria-labelledby="contoh-soal-hots">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              BEDAH SOAL PER VARIAN · TERVERIFIKASI
            </p>
            <h2 id="contoh-soal-hots">
              6 Contoh Soal HOTS Pekerja &amp; Laju Kerja TIU CPNS 2026
            </h2>
            <p className="muted" style={{ marginTop: 6 }}>
              Setiap contoh mewakili satu varian penuh beserta verifikasi
              silangnya agar kamu paham bukan hanya rumusnya, tetapi juga alasan
              logis di balik setiap angka.
            </p>
          </div>

          {WORKED_EXAMPLES.map((ex) => (
            <article key={ex.number} className="panel stack" style={{ gap: 14 }}>
              <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                <div className="inline" style={{ gap: 10 }}>
                  <span className="badge">Contoh {ex.number}</span>
                  <span className="badge badge-neutral">{ex.variant}</span>
                </div>
                <span className="badge badge-green">Jawaban: {ex.answer}</span>
              </div>

              <div
                style={{
                  padding: "14px 18px",
                  borderRadius: 10,
                  background: "var(--surface-subtle)",
                  border: "1px solid var(--line)",
                  fontSize: 15,
                  lineHeight: 1.6,
                }}
              >
                {ex.problem}
              </div>

              <ol
                style={{
                  margin: 0,
                  paddingLeft: 20,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  fontSize: 14,
                }}
              >
                {ex.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              <p
                className="muted"
                style={{
                  margin: 0,
                  fontSize: 13.5,
                  paddingTop: 10,
                  borderTop: "1px solid var(--line)",
                }}
              >
                <strong>Verifikasi cepat:</strong> {ex.check}
              </p>
            </article>
          ))}
        </section>

        {/* Section 3: Common Traps Box */}
        <section className="panel stack" aria-labelledby="jebakan-umum">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                AUDIT KESALAHAN PESERTA
              </p>
              <h2 id="jebakan-umum">
                4 Jebakan Paling Sering Membuat Kehilangan 5 Poin di Soal
                Pekerja
              </h2>
            </div>
            <span className="badge badge-danger">
              <AlertTriangle size={13} aria-hidden="true" />
              Wajib cek sebelum klik opsi
            </span>
          </div>

          <div className="stack" style={{ gap: 12 }}>
            {COMMON_TRAPS.map((trap) => (
              <div
                key={trap.title}
                style={{
                  borderLeft: "3px solid var(--warning-solid)",
                  padding: "12px 16px",
                  borderRadius: "0 10px 10px 0",
                  background: "var(--surface-subtle)",
                }}
              >
                <h3 style={{ margin: "0 0 4px", fontSize: 15.5 }}>
                  {trap.title}
                </h3>
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                  {trap.detail}
                </p>
              </div>
            ))}
          </div>

          <ul className="check-list muted" style={{ marginTop: 4 }}>
            {[
              "Checklist 3 detik sebelum klik jawaban: (1) Ditanya total atau tambahan pekerja? (2) Sudah bulatkan ke atas bila desimal? (3) Satuan waktu sudah seragam (jam/menit/hari)?",
            ].map((item) => (
              <li key={item}>
                <Check size={17} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Section 4: FAQ */}
        <section className="stack" aria-labelledby="faq-pekerja-tiu">
          <h2 id="faq-pekerja-tiu">
            Pertanyaan Umum Seputar Soal Pekerja &amp; Laju Kerja TIU CPNS
          </h2>
          {PEKERJA_FAQS.map(({ question, answer }) => (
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

        {/* Internal Links Hub */}
        <section className="panel stack" aria-labelledby="materi-tiu-terkait">
          <h2 id="materi-tiu-terkait">
            Lengkapi Strategi Numerik &amp; Logika TIU
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Pasangkan penguasaan 6 varian pekerja dengan Metode 4-Lapis deret
            angka serta latihan terfokus per submateri agar skor TIU melesat di
            atas ambang batas 80 menuju zona aman 135+.
          </p>
          <div className="inline">
            <Link
              className="button button-small button-secondary"
              href="/panduan/deret-angka-tiu-cpns"
            >
              Metode 4-Lapis Deret Angka{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/cara-cepat-tiu"
            >
              Panduan Lengkap Cara Cepat TIU{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/latihan-tiu"
            >
              Latihan 70 Soal TIU Gratis{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Latih kecepatan hitungmu di simulasi CAT 110 soal</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Terapkan langsung rumus orang-hari, metode unit KPK, dan aturan
              pembulatan <code>ceil</code> pada paket tryout CAT SKD TOCPNS
              dengan timer 100 menit dan evaluasi per submateri.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Lihat Katalog Tryout
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
