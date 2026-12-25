import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, ExternalLink, Flame, Lightbulb } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { kepmenpanrb674Href } from "@/lib/references";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildTipsArticleJsonLd,
  CONTENT_DATES,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Tips CPNS — Strategi & Panduan Lulus SKD CAT BKN 2026",
  description:
    "10 strategi SKD CPNS 2026, dari ambang batas KepmenPANRB 674/2026 hingga latihan TWK per submateri, cara membandingkan opsi dan pembagian waktu.",
  path: "/tips",
  type: "article",
  ogImagePath: "/tips/opengraph-image",
  publishedTime: CONTENT_DATES.tipsPublished,
  modifiedTime: CONTENT_DATES.tipsModified,
  keywords: [
    "tips cpns 2026",
    "strategi lulus skd cpns",
    "passing grade cpns 2026",
    "kepmenpanrb 674 2026",
    "urutan mengerjakan skd tkp twk tiu",
    "latihan TWK per submateri",
  ],
});

interface TipItem {
  number: string;
  tag: string;
  title: string;
  summary: string;
  featured?: boolean;
}

const TIPS: TipItem[] = [
  {
    number: "01",
    tag: "Kunci Utama",
    title: "Latih Satu Kelemahan, Lalu Uji dengan Soal Baru",
    summary:
      "Kerjakan 10 soal satu topik tanpa membuka catatan. Tandai tebakan meski benar. Bedakan kesalahan fakta, salah membaca perintah, dan kesimpulan yang terlalu jauh. Ulangi beberapa hari kemudian, lalu ukur ketepatan dengan soal baru dalam simulasi penuh. Mengingat letak kunci dapat menaikkan skor latihan tanpa memperbaiki pemahaman.",
    featured: true,
  },
  {
    number: "02",
    tag: "Aturan Resmi",
    title: "Pahami Komposisi Soal & Wajib Lolos Ketiga Passing Grade",
    summary:
      "SKD terdiri dari 110 soal dalam 100 menit (maksimal 550 poin). Pada jalur umum, kamu perlu memenuhi ketiga ambang batas sekaligus, yaitu TWK minimal 65 (30 soal, benar +5), TIU minimal 80 (35 soal, benar +5), dan TKP minimal 166 (45 soal, skala poin 1–5). Nilai total tinggi tetap gugur jika salah satu subtes di bawah ambang batas.",
  },
  {
    number: "03",
    tag: "Navigasi CAT",
    title: "Dahulukan Soal yang Bisa Kamu Selesaikan",
    summary:
      "Jika menemui soal sulit, catat nomor itu untuk diperiksa kembali. Pada TWK, sisihkan dulu pilihan yang salah pelaku, waktu, atau dasar hukumnya. Kembali ke dua opsi tersisa dengan membaca ulang perintah.",
  },
  {
    number: "04",
    tag: "Simulasi",
    title: "Uji Pembagian Waktu dalam Simulasi",
    summary:
      "Coba 35 menit untuk TKP, 25 menit untuk TWK, 37 menit untuk TIU, lalu 3 menit untuk pemeriksaan. Ini contoh pembagian 100 menit. Ubah urutan dan alokasi sesuai hasil latihan, terutama bila banyak salah membaca bacaan TWK karena terburu-buru.",
  },
  {
    number: "05",
    tag: "Manajemen Waktu",
    title: "Gunakan Rata-Rata Waktu sebagai Patokan",
    summary:
      "Untuk 110 soal dalam 100 menit, rata-ratanya sekitar 55 detik per soal. Contoh alokasi 25 menit untuk 30 soal TWK memberi rata-rata 50 detik. Simpan waktu dari pertanyaan singkat untuk menimbang dua jawaban mirip dan membaca argumen yang panjang.",
  },
  {
    number: "06",
    tag: "Strategi TKP",
    title: "Posisikan Diri sebagai ASN Profesional saat Menjawab TKP",
    summary:
      "Kunci skor tinggi TKP ada pada sudut pandang birokrasi ideal: pilih opsi yang paling solutif, proaktif, ramah pelayanan publik, terbuka terhadap teknologi dan kritik, mengutamakan kerja sama tim, serta taat SOP. Hindari jawaban pasif atau menyalahkan pihak lain.",
  },
  {
    number: "07",
    tag: "Strategi TIU",
    title: "Sapu Bersih Soal Berpola Cepat Lebih Dulu",
    summary:
      "Pada subtes TIU, kerjakan terlebih dahulu soal yang cepat diselesaikan seperti penalaran induktif, silogisme, deret angka, dan figural. Setelah poin cepat aman, barulah fokus mengerjakan soal cerita atau perhitungan numerik panjang.",
  },
  {
    number: "08",
    tag: "Strategi TWK",
    title: "Bedakan Konsep dengan Mengubah Pertanyaan",
    summary:
      "Misalnya, warga bermusyawarah agar dusun terjauh mendapat tambahan jam layanan. Jika ditanya cara memutuskan, pilih sila keempat. Jika ditanya dasar pemerataan akses, pilih sila kelima. Untuk argumen, cari bukti yang membedakan dua penjelasan. Antrean yang turun setelah aplikasi hadir belum membuktikan aplikasi penyebabnya bila petugas juga bertambah.",
  },
  {
    number: "09",
    tag: "Tanpa Minus",
    title: "Jangan Pernah Kosongkan Satu Pun Jawaban",
    summary:
      "Ujian SKD CAT BKN tidak menerapkan sistem pengurangan nilai (minus). Jawaban salah pada TWK dan TIU bernilai 0, sedangkan TKP minimal bernilai 1 jika diisi. Sisakan 2–3 menit terakhir untuk memastikan seluruh 110 nomor terisi penuh.",
  },
  {
    number: "10",
    tag: "Evaluasi & Hari-H",
    title: "Evaluasi Kelemahan Sub-Topik & Jaga Kondisi Fisik",
    summary:
      "Usai setiap tryout, tinjau Riwayat & Pembahasan untuk mencatat sub-topik yang masih sering salah lalu latih ulang secara terfokus. Menjelang hari-H, tidur cukup, bawa KTP dan Kartu Ujian, datang lebih awal, serta abaikan kecepatan peserta lain agar ritme ujianmu tetap tenang.",
  },
];

const SUBTEST_RULES = [
  { label: "TWK", value: "≥ 65", detail: "30 soal · benar +5 · maks 150" },
  { label: "TIU", value: "≥ 80", detail: "35 soal · benar +5 · maks 175" },
  { label: "TKP", value: "≥ 166", detail: "45 soal · bobot 1–5 · maks 225" },
  { label: "Waktu CAT", value: "100 mnt", detail: "110 soal · ~55 dtk/soal · 0 minus" },
];

export default function TipsCpnsPage() {
  return (
    <AppShell
      title="Tips CPNS"
      description="10 saran terbaik dan ringkas untuk membantu kamu membangun kebiasaan latihan yang kuat serta memaksimalkan skor SKD CAT BKN."
      action={
        <Link href="/catalog" className="button button-small">
          Mulai Tryout
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Tips CPNS", path: "/tips" },
        ])}
      />
      <JsonLd data={buildTipsArticleJsonLd(TIPS)} />
      <Breadcrumbs
        items={[
          { name: "Beranda", path: "/" },
          { name: "Tips CPNS", path: "/tips" },
        ]}
      />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Diperbarui{" "}
        <time dateTime={CONTENT_DATES.tipsModified}>13 Desember 2026</time> ·
        Mengacu KepmenPANRB Nomor 674 Tahun 2026
      </p>
      <nav
        aria-label="Loncat ke bagian"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#acuan-skd", label: "Passing Grade" },
          { href: "#panduan-cepat-skd", label: "Panduan PDF Gratis" },
          { href: "#daftar-tips", label: "10 Strategi SKD" },
          { href: "#panduan-terkait", label: "Aturan & Kisi-Kisi" },
        ].map((item) => (
          <a key={item.href} href={item.href} className="filter" style={{ minHeight: 36, padding: "6px 12px" }}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className="stack" style={{ maxWidth: 880 }}>
        <section className="panel" aria-labelledby="acuan-skd">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                Acuan SKD CPNS · Jalur Umum
              </p>
              <h2 id="acuan-skd">Ambang batas &amp; waktu pengerjaan</h2>
            </div>
            <a
              className="badge badge-green"
              href={kepmenpanrb674Href()}
              title="Buka salinan resmi PDF KepmenPANRB Nomor 674 Tahun 2026"
              target="_blank"
              rel="noopener noreferrer"
            >
              KepmenPANRB 674/2026 (PDF)
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>

          <div className="score-grid" style={{ marginBottom: 14 }}>
            {SUBTEST_RULES.map((item) => (
              <div key={item.label} style={{ paddingRight: 12 }}>
                <span className="eyebrow">{item.label}</span>
                <strong>{item.value}</strong>
                <span
                  className="muted"
                  style={{ display: "block", fontSize: 12, marginTop: 4 }}
                >
                  {item.detail}
                </span>
              </div>
            ))}
          </div>

          <p className="muted" style={{ fontSize: 13 }}>
            Formasi khusus: <strong>Cumlaude &amp; Diaspora</strong> kumulatif
            &ge; 311 (TIU &ge; 85);{" "}
            <strong>Disabilitas &amp; Putra/Putri Papua</strong> kumulatif &ge;
            286 (TIU &ge; 60). Waktu 130 menit berlaku bagi pelamar disabilitas sensorik netra yang melamar pada kebutuhan khusus penyandang disabilitas. Ambang olahragawan berprestasi mengikuti nilai terendah pelamar pada kebutuhan khusus tersebut.
          </p>
        </section>

        <section className="panel stack" aria-labelledby="panduan-cepat-skd">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              PANDUAN PDF GRATIS · TRILOGI SKD 2026
            </p>
            <h2 id="panduan-cepat-skd">Cara Cepat TWK, TIU &amp; TKP CPNS</h2>
            <p className="muted" style={{ margin: "6px 0 0" }}>
              Pelajari contoh, cara memilih jawaban dan latihan berkunci. Cakupan materi mengacu pada KepmenPANRB 674/2026.
            </p>
          </div>
          <div
            className="two-column"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))", gap: 14 }}
          >
            <article className="panel stack" style={{ padding: 18 }}>
              <span className="eyebrow" style={{ margin: 0 }}>TWK · 30 SOAL</span>
              <h3 style={{ margin: 0 }}>Cara Cepat TWK CPNS</h3>
              <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
                Bandingkan dua jawaban mirip, bedakan kewenangan lembaga dan uji argumen. Tersedia 6 sesi interaktif berisi 10 soal per sesi.
              </p>
              <Link className="button button-small" href="/panduan/latihan-twk">
                Latihan TWK per submateri <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link className="button button-small button-secondary" href="/panduan/cara-cepat-twk">
                Buka panduan TWK <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
            <article className="panel stack" style={{ padding: 18 }}>
              <span className="eyebrow" style={{ margin: 0 }}>TIU · 35 SOAL</span>
              <h3 style={{ margin: 0 }}>Cara Cepat TIU CPNS</h3>
              <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
                Cara cepat soal pekerja, deret, silogisme, induktif, dan figural lengkap dengan diagram.
              </p>
              <Link className="button button-small button-secondary" href="/panduan/cara-cepat-tiu">
                Buka panduan TIU <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
            <article className="panel stack" style={{ padding: 18 }}>
              <span className="eyebrow" style={{ margin: 0 }}>TKP · 45 SOAL</span>
              <h3 style={{ margin: 0 }}>Cara Cepat TKP CPNS</h3>
              <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
                Kompas Skor 5 vs Skor 4, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP.
              </p>
              <Link className="button button-small button-secondary" href="/panduan/cara-cepat-tkp">
                Buka panduan TKP <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
          </div>
        </section>

        <section className="stack" aria-labelledby="daftar-tips">
          <div className="inline" style={{ gap: 10 }}>
            <Lightbulb size={20} color="var(--accent)" aria-hidden="true" />
            <h2 id="daftar-tips">10 poin strategi terbaik lulus SKD</h2>
          </div>

          <ol
            className="stack"
            style={{ listStyle: "none", padding: 0, margin: 0, gap: 16 }}
          >
            {TIPS.map((tip) => (
              <li
                key={tip.number}
                className="panel"
                style={
                  tip.featured
                    ? {
                        borderColor: "var(--accent-border)",
                        background: "var(--surface)",
                        boxShadow: "var(--shadow)",
                      }
                    : undefined
                }
              >
                <div
                  className="inline"
                  style={{
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 10,
                  }}
                >
                  <div className="inline" style={{ gap: 8 }}>
                    <span
                      className={
                        tip.featured ? "badge badge-green" : "badge"
                      }
                    >
                      {tip.featured && <Flame size={13} aria-hidden="true" />}
                      Poin {tip.number}
                    </span>
                    <span className="badge badge-neutral">{tip.tag}</span>
                  </div>
                </div>
                <h3 style={{ marginBottom: 8 }}>{tip.title}</h3>
                <p className="muted" style={{ margin: 0 }}>
                  {tip.summary}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="panel stack" aria-labelledby="panduan-terkait">
          <div className="inline" style={{ gap: 10 }}>
            <BookOpen size={19} color="var(--accent)" aria-hidden="true" />
            <h2 id="panduan-terkait">Pelajari aturan &amp; kisi-kisi lengkap 2026</h2>
          </div>
          <div
            className="two-column"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 16 }}
          >
            <article className="panel stack" style={{ padding: 20 }}>
              <span className="eyebrow" style={{ margin: 0 }}>KEPMENPANRB 674/2026</span>
              <h3>Passing Grade SKD CPNS 2026</h3>
              <p className="muted" style={{ fontSize: 14 }}>
                Tabel lengkap ambang batas jalur umum, Cumlaude, Diaspora, Disabilitas, Putra/Putri Papua, dan aturan pakai nilai SKD 2024.
              </p>
              <Link
                className="button button-small button-secondary"
                href="/panduan/passing-grade-cpns-2026"
              >
                Baca tabel passing grade
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
            <article className="panel stack" style={{ padding: 20 }}>
              <span className="eyebrow" style={{ margin: 0 }}>LAMPIRAN I SKD</span>
              <h3>Kisi-Kisi Materi TWK, TIU &amp; TKP</h3>
              <p className="muted" style={{ fontSize: 14 }}>
                Rincian resmi 30 soal TWK, 35 soal TIU (verbal, numerik, figural), dan 45 soal TKP beserta fokus indikator jawaban tertinggi.
              </p>
              <Link
                className="button button-small button-secondary"
                href="/panduan/kisi-kisi-skd-twk-tiu-tkp"
              >
                Lihat kisi-kisi lengkap
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
            <article className="panel stack" style={{ padding: 20 }}>
              <span className="eyebrow" style={{ margin: 0 }}>RISET DATA RESMI</span>
              <h3>Analisis Skor Aman 3× Formasi</h3>
              <p className="muted" style={{ fontSize: 14 }}>
                Bandingkan ambang batas 311 dengan skor aman tembus SKB berdasarkan data agregat 27.419 peserta hadir.
              </p>
              <Link
                className="button button-small button-secondary"
                href="/panduan/skor-aman-skd-cpns"
              >
                Baca riset skor aman
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
            <article className="panel stack" style={{ padding: 20 }}>
              <span className="eyebrow" style={{ margin: 0 }}>14 PDF GRATIS</span>
              <h3>Bank Soal &amp; Drill PDF SKD</h3>
              <p className="muted" style={{ fontSize: 14 }}>
                Unduh kumpulan PDF panduan cara cepat, drill soal polos tanpa spoiler, dan pembahasan lengkap TWK, TIU, TKP.
              </p>
              <Link
                className="button button-small button-secondary"
                href="/panduan/bank-soal-pdf"
              >
                Buka perpustakaan PDF
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="bedah-submateri-kunci">
          <h2 id="bedah-submateri-kunci">Bedah mendalam submateri paling sering keluar</h2>
          <div
            className="two-column"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 14 }}
          >
            {[
              {
                href: "/panduan/deret-angka-tiu-cpns",
                eyebrow: "TIU NUMERIK",
                title: "Deret Angka Metode 4-Lapis",
                desc: "Deteksi selisih langsung, bertingkat, larik, dan kombinasi operasi dalam 15 detik.",
              },
              {
                href: "/panduan/soal-perbandingan-pekerja-tiu",
                eyebrow: "TIU SOAL CERITA",
                title: "6 Kasus Pekerja & Laju Kerja",
                desc: "Berbalik nilai, proyek terhenti, 3 variabel, pipa isi-kuras, hingga jebakan ceil.",
              },
              {
                href: "/panduan/pasal-uud-1945-twk-cpns",
                eyebrow: "TWK PILAR NEGARA",
                title: "Pasal Kunci UUD 1945 & KECUALI",
                desc: "Rangkuman Amandemen I–IV, pasangan pasal rawan tertukar, dan protokol anti-jebakan.",
              },
              {
                href: "/panduan/jebakan-skor-1-tkp-cpns",
                eyebrow: "TKP 6 DOMAIN",
                title: "Skor 5 vs 4 & Anti-Jebakan Skor 1",
                desc: "Kompas A-S-S-P, aturan dilema ganda, dan 5 studi kasus berperingkat Skor 5–1.",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="panel stack"
                style={{ padding: 18, textDecoration: "none", color: "inherit" }}
              >
                <span className="eyebrow" style={{ margin: 0 }}>{item.eyebrow}</span>
                <h3 style={{ margin: 0, fontSize: 16 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>{item.desc}</p>
              </Link>
            ))}
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button button-small" href="/simulasi-gratis">
              Mini Tryout 15 Soal Tanpa Login
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link className="button button-small button-secondary" href="/alat/kalkulator-passing-grade-cpns">
              Kalkulator Passing Grade
            </Link>
            <Link className="button button-small button-secondary" href="/formasi">
              Data Formasi 50 Instansi
            </Link>
            <Link className="button button-small button-secondary" href="/kisi-kisi-skb">
              Kisi-Kisi SKB 50 Jabatan
            </Link>
          </div>
        </section>

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 520 }}>
            <h2>Uji hasil latihan di simulasi lengkap</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Bandingkan waktu dan akurasi pada paket baru, lalu tinjau kembali soal yang salah atau masih diragukan.
            </p>
          </div>
          <div className="inline">
            <Link className="button" href="/catalog">
              Pilih Paket Soal
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/faq">
              Lihat FAQ
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
