import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Clock, Layers } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

const PAGE_PATH = "/panduan/deret-angka-tiu-cpns";
const PUBLISHED_DATE = "2026-12-24T20:00:00+07:00";
const MODIFIED_DATE = "2026-12-24T20:00:00+07:00";

export const metadata: Metadata = buildPageMetadata({
  title:
    "Cara Cepat Deret Angka TIU CPNS 2026 — Metode 4-Lapis & 6 Contoh HOTS",
  description:
    "Panduan cara cepat deret angka TIU CPNS 2026 dengan Metode 4-Lapis (selisih langsung, bertingkat, 2–3 larik, kombinasi & kubik), tabel deteksi 15 detik, dan 6 soal HOTS.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: PUBLISHED_DATE,
  modifiedTime: MODIFIED_DATE,
  keywords: [
    "cara cepat deret angka tiu cpns",
    "pola deret angka bertingkat larik",
    "contoh soal deret angka cpns 2026",
    "rumus deret angka tiu hots",
    "deret 2 larik 3 larik cpns",
    "tips mengerjakan deret angka cat bkn",
  ],
});

const FOUR_LAYERS = [
  {
    layer: "Lapis 1",
    title: "Selisih & Rasio Langsung (Aritmetika & Geometri Dasar)",
    badge: "Cek 0–5 detik",
    cue: "Angka bergerak monoton (terus naik atau terus turun) dengan lonjakan seragam atau kelipatan rapi.",
    pattern: "u(n) = u(n−1) + b atau u(n) = u(n−1) × r (termasuk r pecahan seperti ×3/2, ×3/4, atau bolak-balik tanda ×(−2)).",
    tip: "Jika selisih antar-suku tidak tetap namun ikut berlipat dengan perbandingan yang sama, hampir pasti polanya geometri berrasio pecahan (misalnya ×1,5).",
  },
  {
    layer: "Lapis 2",
    title: "Selisih Bertingkat (Tingkat 2 & Tingkat 3)",
    badge: "Cek 5–12 detik",
    cue: "Angka naik makin cepat (kurva mulus), selisih pertama Δ¹ belum tetap, tetapi belum melonjak seekstrem eksponen.",
    pattern: "Hitung Δ¹ = u(n) − u(n−1). Jika belum tetap, hitung Δ² (selisih dari Δ¹). Bila masih bergerak linear, lanjutkan ke Δ³ hingga konstan.",
    tip: "Pada CAT BKN, deret tingkat 2 punya Δ² konstan (fungsi kuadratik) dan deret tingkat 3 punya Δ³ konstan (fungsi kubik). Cukup tulis dua baris selisih di kertas buram—hindari mengawang di kepala.",
  },
  {
    layer: "Lapis 3",
    title: "Larik Selang-Seling (2 Larik & 3 Larik)",
    badge: "Cek 10–15 detik",
    cue: "Suku-suku terlihat naik-turun, besar-kecil bergantian, memuat 8–11 suku, atau menanyakan dua titik kosong sekaligus.",
    pattern: "2 larik memisahkan posisi ganjil (1, 3, 5, 7) dan genap (2, 4, 6, 8). 3 larik melompat dua suku: (1, 4, 7, 10), (2, 5, 8, 11), dan (3, 6, 9).",
    tip: "Begitu melihat deret panjang (≥ 8 angka) dengan dua titik kosong di akhir, langsung uji lompat-1 (2 larik) atau lompat-2 (3 larik) sebelum menghitung selisih bersebelahan.",
  },
  {
    layer: "Lapis 4",
    title: "Kombinasi Operasi (×a ± b), Fibonacci & Jangkar Kuadrat/Kubik",
    badge: "Cek 15–45 detik",
    cue: "Selisih bersebelahan tampak acak atau melonjak drastis mendekati kelipatan 2×–3×, atau angka sangat dekat dengan kuadrat/kubik sempurna.",
    pattern: "Tiga keluarga utama: (1) rekursif ×a ± b atau ×a + n; (2) Fibonacci / jumlah dua suku sebelumnya (mis. 3, 5, 8, 13, 21, 34, 55); (3) jangkar n² ± k dan n³ ± k.",
    tip: "Hafalkan jangkar kuadrat (1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144) dan kubik (1, 8, 27, 64, 125, 216, 343). Begitu melihat 2, 10, 30, 68, 130, jangkar n³ + n langsung terbaca dalam 10 detik.",
  },
] as const;

const DETECTION_MATRIX = [
  {
    symptom: "Angka naik/turun mulus, lonjakan tidak terlalu jauh",
    firstCheck: "Lapis 1 → Lapis 2 (Δ¹, lalu Δ² / Δ³)",
    exampleCue: "3, 8, 19, 40, 75, 128, ...",
    targetTime: "≤ 25 detik",
  },
  {
    symptom: "Angka naik/turun konsisten dengan rasio desimal atau pecahan",
    firstCheck: "Lapis 1 — uji rasio u(n) / u(n−1)",
    exampleCue: "32, 48, 72, 108, 162, ...",
    targetTime: "≤ 20 detik",
  },
  {
    symptom: "Angka naik-turun bergantian (zig-zag), panjang 7–10 suku",
    firstCheck: "Lapis 3 — pisahkan 2 larik (ganjil vs genap)",
    exampleCue: "5, 48, 11, 43, 20, 36, 32, 27, ..., ...",
    targetTime: "≤ 30 detik",
  },
  {
    symptom: "Panjang 9–11 suku, pola berulang tiap tiga langkah",
    firstCheck: "Lapis 3 — pisahkan 3 larik (lompat 2 suku)",
    exampleCue: "4, 90, 7, 12, 81, 14, 36, 72, 21, ..., ...",
    targetTime: "≤ 35 detik",
  },
  {
    symptom: "Suku baru kira-kira 2× atau 3× suku sebelumnya ditambah/dikurangi angka kecil",
    firstCheck: "Lapis 4 — uji ×2 ± b, ×2 + n, atau ×3 ± b",
    exampleCue: "2, 5, 12, 27, 58, ...",
    targetTime: "≤ 35 detik",
  },
  {
    symptom: "Suku baru sama dengan jumlah dua suku sebelumnya",
    firstCheck: "Lapis 4 — uji Fibonacci u(n) = u(n−1) + u(n−2)",
    exampleCue: "3, 5, 8, 13, 21, 34, ...",
    targetTime: "≤ 15 detik",
  },
  {
    symptom: "Suku berada tepat di sekitar 1, 8, 27, 64, 125, 216 atau kuadrat sempurna",
    firstCheck: "Lapis 4 — cek jarak ke n² atau n³",
    exampleCue: "2, 10, 30, 68, 130, ...",
    targetTime: "≤ 20 detik",
  },
] as const;

const WORKED_EXAMPLES = [
  {
    number: "01",
    layerBadge: "Lapis 1 · Rasio Pecahan Langsung",
    sequence: "32, 48, 72, 108, 162, ...",
    question: "Tentukan satu bilangan berikutnya yang tepat.",
    answer: "243",
    clue: "Angka membesar makin cepat, tetapi bukan ×2 (karena 32 × 2 = 64, sedangkan suku kedua 48). Uji rasio u2 / u1 = 48 / 32 = 3/2.",
    steps: [
      "Uji rasio tiap pasangan berurutan: 48/32 = 3/2; 72/48 = 3/2; 108/72 = 3/2; 162/108 = 3/2.",
      "Trik hitung cepat × 3/2 tanpa kalkulator: cukup tambahkan bilangan itu dengan setengahnya sendiri (x + 0,5x).",
      "Cek cepat: 32 + 16 = 48; 48 + 24 = 72; 72 + 36 = 108; 108 + 54 = 162.",
      "Suku berikutnya: 162 + (162 ÷ 2) = 162 + 81 = 243.",
    ],
    trap: "Peserta yang hanya menulis selisih (+16, +24, +36, +54) sering mengira polanya bertingkat biasa. Padahal selisihnya juga berasio ×3/2, sehingga +54 × 3/2 = +81 → 162 + 81 = 243.",
  },
  {
    number: "02",
    layerBadge: "Lapis 2 · Selisih Bertingkat Tingkat 3",
    sequence: "3, 8, 19, 40, 75, 128, ...",
    question: "Tentukan satu bilangan berikutnya pada deret tersebut.",
    answer: "203",
    clue: "Deret naik mulus tanpa tanda zig-zag dan rasionya mengecil (8/3 ≈ 2,67 → 19/8 ≈ 2,38 → 40/19 ≈ 2,11). Ini sinyal kuat polinomial / selisih bertingkat.",
    steps: [
      "Hitung selisih tingkat 1 (Δ¹): 8−3 = 5, 19−8 = 11, 40−19 = 21, 75−40 = 35, 128−75 = 53 → barisan Δ¹ = 5, 11, 21, 35, 53.",
      "Hitung selisih tingkat 2 (Δ²): 11−5 = 6, 21−11 = 10, 35−21 = 14, 53−35 = 18 → barisan Δ² = 6, 10, 14, 18.",
      "Hitung selisih tingkat 3 (Δ³): 10−6 = 4, 14−10 = 4, 18−14 = 4 → Δ³ sudah KONSTAN (+4).",
      "Tarik balik dari bawah ke atas: Δ² berikutnya = 18 + 4 = 22; Δ¹ berikutnya = 53 + 22 = 75; suku berikutnya = 128 + 75 = 203.",
    ],
    trap: "Kesalahan paling sering adalah menjumlahkan Δ² langsung ke suku utama (128 + 22 = 150). Selalu tarik satu tingkat per langkah: Δ³ → Δ² → Δ¹ → suku utama.",
  },
  {
    number: "03",
    layerBadge: "Lapis 3 · Pola 2 Larik Selang-Seling",
    sequence: "5, 48, 11, 43, 20, 36, 32, 27, ..., ...",
    question: "Tentukan dua bilangan berikutnya secara berurutan.",
    answer: "47 dan 16",
    clue: "Angka meloncat naik-turun (5 → 48 → 11 → 43) dengan 8 suku diketahui dan 2 titik kosong. Langsung pecah menjadi larik posisi ganjil dan posisi genap.",
    steps: [
      "Larik ganjil (posisi 1, 3, 5, 7, 9): 5, 11, 20, 32, ... → selisihnya +6, +9, +12 (bertambah +3 tiap langkah).",
      "Maka selisih berikutnya pada larik ganjil adalah +15, sehingga posisi ke-9 = 32 + 15 = 47.",
      "Larik genap (posisi 2, 4, 6, 8, 10): 48, 43, 36, 27, ... → selisihnya −5, −7, −9 (pengurangan membesar 2 tiap langkah).",
      "Maka selisih berikutnya pada larik genap adalah −11, sehingga posisi ke-10 = 27 − 11 = 16.",
    ],
    trap: "Hati-hati tertukar urutan jawaban di opsi (16 dan 47 vs 47 dan 16). Selalu cocokkan indeks: titik kosong pertama adalah posisi ke-9 (ganjil), titik kosong kedua posisi ke-10 (genap).",
  },
  {
    number: "04",
    layerBadge: "Lapis 3 · Pola 3 Larik (Lompat 2 Suku)",
    sequence: "4, 90, 7, 12, 81, 14, 36, 72, 21, ..., ...",
    question: "Tentukan dua bilangan berikutnya secara berurutan.",
    answer: "108 dan 63",
    clue: "Ada 9 angka dengan pola kecil–besar–kecil berulang tiap 3 suku (4, 90, 7 | 12, 81, 14 | 36, 72, 21). Jika uji 2 larik gagal, langsung pecah menjadi 3 larik.",
    steps: [
      "Larik 1 (posisi 1, 4, 7, 10): 4, 12, 36, ... → pola geometri ×3, sehingga posisi ke-10 = 36 × 3 = 108.",
      "Larik 2 (posisi 2, 5, 8, 11): 90, 81, 72, ... → pola aritmetika −9, sehingga posisi ke-11 = 72 − 9 = 63.",
      "Larik 3 (posisi 3, 6, 9): 7, 14, 21 → pola aritmetika +7 (hanya berfungsi sebagai konfirmasi bahwa pemecahan 3 larik valid 100%).",
      "Jadi dua bilangan berikutnya (posisi ke-10 dan ke-11) adalah 108 dan 63.",
    ],
    trap: "Banyak peserta berhenti di uji 2 larik lalu menganggap soal terlalu sulit. Ciri khas 3 larik di TIU CPNS: jumlah suku diketahui biasanya 8–10 angka (kelipatan 3 di sekitarnya).",
  },
  {
    number: "05",
    layerBadge: "Lapis 4 · Kombinasi Operasi (×2 + n)",
    sequence: "2, 5, 12, 27, 58, ...",
    question: "Tentukan satu bilangan berikutnya yang tepat.",
    answer: "121",
    clue: "Tiap suku sedikit di atas 2 kali suku sebelumnya: 2×2=4 (suku 5), 5×2=10 (suku 12), 12×2=24 (suku 27), 27×2=54 (suku 58).",
    steps: [
      "Bandingkan tiap suku terhadap 2 × suku sebelumnya untuk melihat selisih tambahannya.",
      "2 × 2 + 1 = 5; 5 × 2 + 2 = 12; 12 × 2 + 3 = 27; 27 × 2 + 4 = 58.",
      "Terlihat pola rekursif yang sangat rapi: u(n+1) = 2 × u(n) + n, dengan penambah naik +1, +2, +3, +4, lalu +5.",
      "Suku berikutnya = 58 × 2 + 5 = 116 + 5 = 121.",
    ],
    trap: "Jika kamu memakai selisih biasa (Δ¹ = 3, 7, 15, 31), sebenarnya Δ¹ juga membentuk pola ×2 + 1 (31×2 + 1 = 63 → 58 + 63 = 121). Cara ×2 + n langsung memberi jawaban tanpa harus menurunkan dua baris selisih.",
  },
  {
    number: "06",
    layerBadge: "Lapis 4 · Pola Kubik (n³ + n)",
    sequence: "2, 10, 30, 68, 130, ...",
    question: "Tentukan satu bilangan berikutnya yang tepat.",
    answer: "222",
    clue: "Dekatkan setiap angka dengan jangkar kubik sempurna (1, 8, 27, 64, 125, 216): selisihnya masing-masing +1, +2, +3, +4, +5.",
    steps: [
      "Uraikan setiap suku terhadap n³ untuk n = 1, 2, 3, 4, 5:",
      "n = 1 → 1³ + 1 = 2; n = 2 → 2³ + 2 = 10; n = 3 → 3³ + 3 = 30; n = 4 → 4³ + 4 = 68; n = 5 → 5³ + 5 = 130.",
      "Maka untuk n = 6, suku keenam adalah 6³ + 6 = 216 + 6 = 222.",
      "Verifikasi silang via Lapis 2 (Δ³): Δ¹ = 8, 20, 38, 62; Δ² = 12, 18, 24; Δ³ = 6, 6 → Δ² berikut = 30, Δ¹ berikut = 92, hasil = 130 + 92 = 222 (identik!).",
    ],
    trap: "Mengenali jangkar kubik (n³ ± n atau n³ ± k) memangkas waktu pengerjaan dari 45–55 detik (menghitung 3 tingkat selisih) menjadi di bawah 15 detik.",
  },
] as const;

const DERET_FAQS = [
  {
    question:
      "Berapa banyak soal deret angka yang biasanya keluar di TIU SKD CPNS 2026?",
    answer:
      "Dalam 35 soal TIU SKD CPNS (KepmenPANRB 674/2026), submateri kemampuan numerik berhitung, deret angka, perbandingan kuantitatif, dan soal cerita berbagi porsi sekitar 13–15 butir soal. Deret angka biasanya menyumbang 3 hingga 5 butir soal—nilainya setara 15–25 poin penuh bila dikerjakan cepat tanpa salah.",
  },
  {
    question:
      "Bagaimana cara membedakan soal deret bertingkat dengan deret 2 atau 3 larik dalam hitungan detik?",
    answer:
      "Lihat arah geraknya dulu. Jika angka bergerak searah (terus naik atau terus turun dengan kurva mulus), uji selisih bertingkat (Δ¹ lalu Δ²/Δ³) atau rasio pecahan. Jika angka naik-turun bergantian (zig-zag) atau panjang deret mencapai 8–11 suku dengan dua titik kosong, langsung uji pemisahan 2 larik (lompat 1 suku) atau 3 larik (lompat 2 suku).",
  },
  {
    question:
      "Apa yang harus dilakukan jika pola deret angka belum ketemu setelah 60 detik di ujian CAT BKN?",
    answer:
      "Terapkan aturan hard-cap 60–90 detik. Jika di detik ke-60 kamu sudah menyapu Lapis 1 sampai Lapis 4 namun pola tetap buntu, pilih jawaban paling masuk akal berdasarkan estimasi kisaran angka (karena SKD tidak ada sistem minus), klik Ragu-Ragu, lalu segera pindah soal. Satu soal deret yang menyedot 3 menit bisa menghilangkan kesempatan menjawab 3–4 soal silogisme atau figural bernilai 15–20 poin.",
  },
  {
    question:
      "Apakah menghafal bilangan kuadrat dan kubik benar-benar membantu di deret angka CPNS?",
    answer:
      "Sangat membantu. Menghafal kuadrat 1²–20² (terutama 1 hingga 400) dan kubik 1³–10³ (1, 8, 27, 64, 125, 216, 343, 512, 729, 1000) memungkinkan matamu langsung mendeteksi pola n² ± k, n³ ± k, hingga n³ ± n tanpa perlu menulis tiga lapis tabel selisih di kertas buram.",
  },
] as const;

export default function DeretAngkaTiuCpnsPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TIU", path: "/panduan/cara-cepat-tiu" },
    { name: "Deret Angka TIU CPNS", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Cara Cepat Deret Angka TIU CPNS 2026: Metode 4-Lapis & Contoh HOTS"
      description="Panduan terstruktur memecahkan pola deret angka bertingkat, 2–3 larik selang-seling, kombinasi operasi, Fibonacci, dan kubik dalam 15–45 detik tanpa terjebak waktu di CAT BKN."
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
            "Cara Cepat Deret Angka TIU CPNS 2026: Metode 4-Lapis, Pola Bertingkat & Larik, dan 6 Contoh HOTS",
          description:
            "Strategi cepat mengerjakan soal deret angka TIU CPNS 2026 dengan Metode 4-Lapis, tabel deteksi pola 15 detik, aturan hard-cap 60–90 detik, serta 6 contoh soal HOTS berlangkah.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: PUBLISHED_DATE,
          dateModified: MODIFIED_DATE,
          about: [
            "Deret Angka TIU CPNS 2026",
            "Pola Deret Bertingkat dan Larik",
            "Kemampuan Numerik SKD CAT BKN",
          ],
          steps: FOUR_LAYERS.map((item, idx) => ({
            position: idx + 1,
            name: `${item.layer}: ${item.title}`,
            text: `${item.cue} ${item.pattern}`,
          })),
        })}
      />
      <JsonLd data={buildFaqJsonLd(DERET_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Dipublikasikan{" "}
        <time dateTime={PUBLISHED_DATE}>24 Desember 2026</time> · Submateri
        Kemampuan Numerik TIU (KepmenPANRB 674/2026) · Estimasi baca 7 menit
      </p>

      <nav
        aria-label="Daftar isi panduan deret angka TIU"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#ringkasan-cepat", label: "Jawaban Ringkas" },
          { href: "#metode-4-lapis", label: "Metode 4-Lapis" },
          { href: "#deteksi-15-detik", label: "Tabel Deteksi 15 Detik" },
          { href: "#hard-cap-waktu", label: "Aturan 60–90 Detik" },
          { href: "#contoh-soal-hots", label: "6 Contoh HOTS" },
          { href: "#faq-deret-angka", label: "FAQ" },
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
        {/* Direct 2-sentence answer for quick extraction */}
        <section
          className="feature-card stack"
          aria-labelledby="ringkasan-cepat"
          style={{ gap: 14 }}
        >
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              RINGKASAN CEPAT · KEMAMPUAN NUMERIK TIU
            </p>
            <h2 id="ringkasan-cepat">
              Bagaimana Cara Cepat Mengerjakan Deret Angka TIU CPNS 2026?
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65 }}>
            Cara tercepat menaklukkan deret angka TIU CPNS 2026 adalah memindai
            pola secara berurutan lewat <strong>Metode 4-Lapis</strong>—mulai
            dari selisih/rasio langsung (Lapis 1), selisih bertingkat{" "}
            <code>Δ²–Δ³</code> (Lapis 2), pemisahan 2 atau 3 larik
            selang-seling (Lapis 3), hingga kombinasi operasi{" "}
            <code>×a ± b</code>, Fibonacci, dan jangkar kuadrat/kubik (Lapis 4).
            Dengan pemindaian 15 detik pertama dan batas waktu tegas (
            <em>hard-cap</em>) <strong>60–90 detik per soal</strong>, kamu bisa
            mengamankan poin penuh deret angka tanpa mengorbankan durasi untuk
            soal logika dan figural.
          </p>
          <div className="score-grid" style={{ margin: "6px 0 0" }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Alur Pindai</span>
              <strong>4 Lapis</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Langsung → Bertingkat → Larik → Khusus
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Deteksi Awal</span>
              <strong>15 dtk</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Tentukan arah &amp; kandidat lapis
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Hard-Cap</span>
              <strong>60–90 dtk</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Buntu → isi estimasi &amp; tandai ragu
              </span>
            </div>
            <div>
              <span className="eyebrow">Bobot Skor</span>
              <strong>+5 poin</strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                Salah/kosong 0 (tanpa minus)
              </span>
            </div>
          </div>
        </section>

        {/* Section 1: Metode 4-Lapis */}
        <section className="panel stack" aria-labelledby="metode-4-lapis">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KERANGKA PEMECAHAN SISTEMATIS
              </p>
              <h2 id="metode-4-lapis">
                Metode 4-Lapis Deret Angka TIU CPNS
              </h2>
            </div>
            <span className="badge">
              <Layers size={13} aria-hidden="true" />
              Berurutan dari tercepat
            </span>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            Sebagian besar peserta kehilangan waktu karena menebak pola secara
            acak. Gunakan urutan 4 lapis di bawah ini secara disiplin setiap
            kali menghadapi soal deret angka baru:
          </p>

          <div className="stack" style={{ gap: 16 }}>
            {FOUR_LAYERS.map((item) => (
              <article
                key={item.layer}
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: "18px 20px",
                  background: "var(--surface-subtle)",
                }}
              >
                <div
                  className="between"
                  style={{ flexWrap: "wrap", gap: 8, marginBottom: 8 }}
                >
                  <h3 style={{ margin: 0 }}>
                    {item.layer}: {item.title}
                  </h3>
                  <span className="badge badge-green">{item.badge}</span>
                </div>
                <p style={{ margin: "0 0 6px", fontSize: 14 }}>
                  <strong>Ciri visual:</strong> {item.cue}
                </p>
                <p style={{ margin: "0 0 6px", fontSize: 14 }}>
                  <strong>Pola matematis:</strong> {item.pattern}
                </p>
                <p
                  className="muted"
                  style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}
                >
                  <strong>Kunci cepat:</strong> {item.tip}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 2: Decision Table 15 seconds */}
        <section className="panel stack" aria-labelledby="deteksi-15-detik">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              MATRIKS KEPUTUSAN CEPAT
            </p>
            <h2 id="deteksi-15-detik">
              Cara Deteksi Pola Deret Angka dalam 15 Detik
            </h2>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            Begitu soal tampil di layar CAT, baca seluruh baris angka sekali
            lintas (jangan langsung menghitung dari suku pertama saja), lalu
            cocokkan gejalanya dengan tabel keputusan berikut:
          </p>

          <div
            role="region"
            aria-label="Tabel cara deteksi pola deret angka dalam 15 detik"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 640,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <caption className="sr-only">
                Tabel keputusan mendeteksi pola deret angka TIU CPNS dalam 15
                detik berdasarkan gejala visual barisan
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Gejala Visual Barisan
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Langkah Cek Pertama
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Contoh Isyarat
                  </th>
                  <th
                    scope="col"
                    style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                  >
                    Target Waktu
                  </th>
                </tr>
              </thead>
              <tbody>
                {DETECTION_MATRIX.map((row) => (
                  <tr
                    key={row.symptom}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>
                      {row.symptom}
                    </td>
                    <td style={{ padding: "10px 12px" }}>{row.firstCheck}</td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: 13,
                      }}
                      className="muted"
                    >
                      {row.exampleCue}
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 650,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.targetTime}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 3: Hard-Cap 60-90 seconds */}
        <section className="panel stack" aria-labelledby="hard-cap-waktu">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                MANAJEMEN WAKTU CAT BKN
              </p>
              <h2 id="hard-cap-waktu">
                Aturan Hard-Cap 60–90 Detik Agar TIU Tidak Bocor Waktu
              </h2>
            </div>
            <span className="badge badge-amber">
              <Clock size={13} aria-hidden="true" />
              Rata-rata SKD: 54 dtk/soal
            </span>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            SKD menyediakan 100 menit (6.000 detik) untuk 110 soal, sehingga
            anggaran rata-rata adalah <strong>54,5 detik per soal</strong>.
            Satu soal deret angka HOTS yang dipaksakan selama 3 menit bukan
            sekadar membuang waktu—melainkan menghanguskan 15–20 poin dari soal
            silogisme, perbandingan, atau figural yang seharusnya mudah.
          </p>

          <ul className="check-list muted">
            {[
              "Detik 0–15: Pindai panjang barisan, arah gerak (monoton vs zig-zag), dan jangkar kuadrat/kubik untuk memilih lapis prioritas.",
              "Detik 15–60: Tulis selisih/rasio atau pemisahan larik di kertas buram—hindari menghitung Δ² atau Δ³ di luar kepala karena rawan selip satu angka.",
              "Detik 60 (Peringatan Keras): Jika belum ada pola konstan sama sekali, berhenti memaksa. Cek sekilas apakah rentang opsi bisa mengeliminasi 2–3 pilihan ekstrem.",
              "Detik 90 (Hard-Cap Mutlak): Klik jawaban estimasi terbaik (tidak ada pengurangan nilai), tandai Ragu-Ragu, dan segera pindah ke nomor berikutnya. Kembali hanya jika seluruh 110 soal sudah selesai ditinjau.",
            ].map((rule) => (
              <li key={rule}>
                <Check size={17} aria-hidden="true" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>

          <div className="notice notice-warning">
            <span style={{ fontSize: 14 }}>
              <strong>Jebakan ego ujian:</strong> Merasa &ldquo;tinggal sedikit
              lagi ketemu&rdquo; di detik ke-90 adalah penyebab nomor satu
              peserta kehabisan waktu di 10 nomor terakhir TIU. Disiplin{" "}
              <em>skip &amp; revisit</em> selalu menang dibanding menang satu
              soal tapi kalah 4 nomor di belakang.
            </span>
          </div>
        </section>

        {/* Section 4: 6 Worked HOTS Examples */}
        <section className="stack" aria-labelledby="contoh-soal-hots">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              PEMBAHASAN BERLANGKAH · TERVERIFIKASI
            </p>
            <h2 id="contoh-soal-hots">
              6 Contoh Soal Deret Angka CPNS 2026 Tingkat HOTS (Semua 4 Lapis)
            </h2>
            <p className="muted" style={{ marginTop: 6 }}>
              Coba tebak polanya dalam 30 detik sebelum membaca langkah
              penyelesaian. Keenam contoh ini mencakup seluruh 4 lapis yang
              paling sering diujikan di CAT BKN.
            </p>
          </div>

          {WORKED_EXAMPLES.map((ex) => (
            <article key={ex.number} className="panel stack" style={{ gap: 14 }}>
              <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                <div className="inline" style={{ gap: 10 }}>
                  <span className="badge">Contoh {ex.number}</span>
                  <span className="badge badge-neutral">{ex.layerBadge}</span>
                </div>
                <span className="badge badge-green">Jawaban: {ex.answer}</span>
              </div>

              <div
                style={{
                  padding: "14px 18px",
                  borderRadius: 10,
                  background: "var(--surface-subtle)",
                  border: "1px solid var(--line)",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: 17,
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                  overflowX: "auto",
                }}
              >
                {ex.sequence}
              </div>

              <p style={{ margin: 0, fontWeight: 600 }}>{ex.question}</p>

              <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                <strong>Deteksi 15 detik:</strong> {ex.clue}
              </p>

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
                <strong>Catatan jebakan:</strong> {ex.trap}
              </p>
            </article>
          ))}
        </section>

        {/* Section 5: FAQ */}
        <section className="stack" aria-labelledby="faq-deret-angka">
          <h2 id="faq-deret-angka">
            Pertanyaan Umum Seputar Deret Angka TIU CPNS 2026
          </h2>
          {DERET_FAQS.map(({ question, answer }) => (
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
        <section className="panel stack" aria-labelledby="lanjut-belajar-tiu">
          <h2 id="lanjut-belajar-tiu">
            Lanjutkan Penguasaan Materi TIU Lainnya
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Gabungkan kecepatan deret angka dengan penguasaan soal cerita
            pekerja, ringkasan rumus TIU, dan bank soal PDF cetak agar skormu
            konsisten di atas 135.
          </p>
          <div className="inline">
            <Link
              className="button button-small button-secondary"
              href="/panduan/soal-perbandingan-pekerja-tiu"
            >
              Rumus Soal Pekerja &amp; Laju Kerja{" "}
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
              Latihan 30 Soal TIU Gratis{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/bank-soal-pdf"
            >
              Unduh Bank Soal PDF{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Uji kecepatan Metode 4-Lapis di simulasi CAT asli</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Latih refleks deteksi 15 detik dan disiplin hard-cap 60–90 detik
              pada paket simulasi CAT 110 soal dalam 100 menit di TOCPNS,
              lengkap dengan pembahasan dan analitik waktu per soal.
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
