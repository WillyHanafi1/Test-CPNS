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

const PAGE_PATH = "/panduan/kisi-kisi-skd-twk-tiu-tkp";

export const metadata: Metadata = buildPageMetadata({
  title: "Kisi-Kisi SKD CPNS 2026 — Materi TWK, TIU & TKP Lengkap",
  description:
    "Kisi-kisi resmi SKD CPNS 2026 (KepmenPANRB 674/2026): 30 soal TWK, 35 soal TIU verbal/numerik/figural, dan 45 soal TKP lengkap dengan fokus indikator HOTS.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: CONTENT_DATES.kisiKisiPublished,
  modifiedTime: CONTENT_DATES.kisiKisiModified,
  keywords: [
    "kisi-kisi skd cpns 2026",
    "materi twk tiu tkp cpns 2026",
    "subtes tiu figural matriks induktif",
    "materi tkp anti radikalisme tik",
    "jumlah soal skd cpns 2026",
    "kepmenpanrb 674 2026",
  ],
});

const TWK_TOPICS = [
  {
    name: "Nasionalisme",
    detail:
      "Memahami, menghayati, dan mengaktualisasikan sikap cinta tanah air, kesadaran berbangsa/bernegara, penghargaan keberagaman, dan persatuan bangsa.",
  },
  {
    name: "Integritas",
    detail:
      "Keselarasan pikiran, perkataan, sikap, dan tindakan berdasarkan kejujuran, tanggung jawab, konsistensi, dan keteguhan moral birokrasi.",
  },
  {
    name: "Bela Negara",
    detail:
      "Aktualisasi nilai bela negara sesuai peran, profesi, tanggung jawab, dan peraturan perundang-undangan untuk menjaga kedaulatan dan keselamatan bangsa.",
  },
  {
    name: "Empat Konsensus Kebangsaan",
    detail:
      "Analisis dan penerapan nilai Pancasila, UUD NRI Tahun 1945, NKRI (termasuk hubungan pusat–daerah), serta Bhinneka Tunggal Ika.",
  },
  {
    name: "Bahasa Indonesia",
    detail:
      "Gunakan bahasa Indonesia dengan baik dan benar. Latih pemahaman, evaluasi dan refleksi informasi, misalnya dengan menguji bukti sebuah klaim atau menerapkan isi teks pada konteks baru.",
  },
];

const TIU_GROUPS = [
  {
    group: "Kemampuan Verbal",
    items: [
      {
        name: "Silogisme",
        detail:
          "Penalaran deduktif murni dari premis yang diberikan (Modus Ponens, Modus Tollens, Silogisme Hipotetis) tanpa asumsi tambahan.",
      },
      {
        name: "Penalaran Induktif",
        detail:
          "Mengidentifikasi pola hubungan, tren, atau prinsip umum dari serangkaian pengamatan untuk merumuskan generalisasi atau prediksi yang paling didukung.",
      },
      {
        name: "Penalaran Analitis",
        detail:
          "Mengurai informasi kompleks, memetakan relasi antarvariabel, dan mengevaluasi kombinasi keputusan valid sesuai syarat/batasan.",
      },
    ],
  },
  {
    group: "Kemampuan Numerik",
    items: [
      {
        name: "Berhitung",
        detail: "Operasi hitung cepat, pecahan, desimal, persen, dan sifat aljabar sederhana.",
      },
      {
        name: "Deret Angka",
        detail: "Menemukan pola hubungan angka bertingkat, larik bergantian, atau kombinasi operasi.",
      },
      {
        name: "Perbandingan Kuantitatif",
        detail: "Menarik kesimpulan relasi nilai dari dua atau tiga besaran kuantitatif.",
      },
      {
        name: "Soal Cerita",
        detail:
          "Analisis kuantitatif kontekstual seperti perbandingan senilai/berbalik nilai, kecepatan–waktu, rasio, dan aritmetika sosial.",
      },
    ],
  },
  {
    group: "Kemampuan Figural",
    items: [
      {
        name: "Serial Gambar",
        detail: "Melacak pola perpindahan, rotasi, atau perubahan elemen antarpanel gambar berurutan.",
      },
      {
        name: "Analogi Gambar",
        detail: "Menemukan aturan transformasi pada pasangan gambar contoh lalu menerapkannya ke gambar sasaran.",
      },
      {
        name: "Penalaran Matriks",
        detail:
          "Memahami pola gambar lintas baris/kolom (seperti superposisi dan pembatalan elemen) untuk melengkapi sel kosong.",
      },
    ],
  },
];

const TKP_DOMAINS = [
  {
    name: "Pelayanan Publik",
    focus: "Ramah, respons cekatan, proaktif mencari solusi tanpa pamrih, dan menjaga mutu layanan sesuai prosedur.",
  },
  {
    name: "Jejaring Kerja",
    focus: "Kolaboratif lintas tim internal/eksternal, komunikatif, inklusif, dan terbuka pada masukan konstruktif.",
  },
  {
    name: "Sosial Budaya",
    focus: "Menghargai keragaman adat/latar belakang, mudah beradaptasi, empatik, dan menjaga keharmonisan lingkungan.",
  },
  {
    name: "Adaptasi terhadap Perkembangan TIK",
    focus: "Pemanfaatan teknologi informasi secara bijak untuk efektivitas kerja sambil mematuhi etika dan keamanan data.",
  },
  {
    name: "Profesionalisme",
    focus: "Akuntabel, menjaga komitmen tugas, memisahkan urusan pribadi dan pekerjaan, tetap fokus saat tekanan tinggi.",
  },
  {
    name: "Anti Radikalisme",
    focus: "Kritis terhadap hoaks/SARA, menolak kekerasan maupun pemaksaan kehendak, dan berpegang teguh pada ideologi bangsa.",
  },
];

const KISI_FAQS = [
  {
    question: "Apa pembaruan materi TIU yang perlu diperhatikan pada KepmenPANRB 674/2026?",
    answer:
      "Pada kemampuan verbal TIU, kisi-kisi 2026 mencakup silogisme, penalaran induktif, dan analitis. Pada kemampuan figural, materinya mencakup serial, analogi, dan penalaran matriks. Pastikan latihanmu mencakup penalaran induktif dan matriks 3×3, bukan hanya analogi verbal lama.",
  },
  {
    question: "Subtes mana yang memiliki bobot skor maksimal paling besar?",
    answer:
      "TKP memiliki bobot maksimal paling besar, yaitu 225 poin (45 soal × maks 5 poin), diikuti TIU sebesar 175 poin (35 soal × 5 poin) dan TWK sebesar 150 poin (30 soal × 5 poin), sehingga total skor maksimal SKD adalah 550 poin.",
  },
  {
    question: "Bagaimana urutan belajar paling efektif untuk pemula?",
    answer:
      "Mulailah dengan mengerjakan 1 simulasi penuh (110 soal, 100 menit) untuk memetakan skor awal tiap subtes, lalu fokus melatih sub-topik yang paling sering salah melalui pembahasan dan evaluasi statistik secara rutin setiap hari.",
  },
] as const;

export default function KisiKisiSkdPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Tips CPNS", path: "/tips" },
    { name: "Kisi-Kisi SKD TWK, TIU & TKP", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Kisi-Kisi SKD CPNS 2026"
      description="Rincian resmi materi TWK (30 soal), TIU (35 soal), dan TKP (45 soal) sesuai Lampiran I huruf F KepmenPANRB Nomor 674 Tahun 2026."
      action={
        <Link href="/catalog" className="button button-small">
          Latihan Soal HOTS
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline:
            "Kisi-Kisi Materi SKD CPNS 2026: TWK, TIU, dan TKP Lengkap (KepmenPANRB 674/2026)",
          description:
            "Panduan resmi kisi-kisi 110 soal SKD CPNS 2026 meliputi 5 materi TWK, 10 subtes TIU (verbal, numerik, figural), dan 6 domain TKP.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: CONTENT_DATES.kisiKisiPublished,
          dateModified: CONTENT_DATES.kisiKisiModified,
          about: [
            "Kisi-Kisi SKD CPNS 2026",
            "Tes Wawasan Kebangsaan (TWK)",
            "Tes Intelegensia Umum (TIU)",
            "Tes Karakteristik Pribadi (TKP)",
          ],
        })}
      />
      <JsonLd data={buildFaqJsonLd(KISI_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Diperbarui{" "}
        <time dateTime={CONTENT_DATES.kisiKisiModified}>13 Desember 2026</time> ·
        Sumber resmi:{" "}
        <a
          href={kepmenpanrb674Href()}
          target="_blank"
          rel="noopener noreferrer"
          className="markdown-link"
        >
          KepmenPANRB Nomor 674 Tahun 2026 (Salinan Resmi · Lampiran I)
          <ExternalLink
            size={12}
            aria-hidden="true"
            style={{ display: "inline", marginLeft: 4 }}
          />
        </a>
      </p>
      <nav
        aria-label="Daftar isi kisi-kisi SKD"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#kisi-twk", label: "TWK (30 soal)" },
          { href: "#kisi-tiu", label: "TIU (35 soal)" },
          { href: "#kisi-tkp", label: "TKP (45 soal)" },
          { href: "#faq-kisi", label: "FAQ" },
        ].map((item) => (
          <a key={item.href} href={item.href} className="filter" style={{ minHeight: 36, padding: "6px 12px" }}>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="stack" style={{ maxWidth: 900 }}>
        <section className="panel stack" aria-labelledby="kisi-twk">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                SUBTES 1 · 30 SOAL · AMBANG BATAS UMUM ≥ 65
              </p>
              <h2 id="kisi-twk">Tes Wawasan Kebangsaan (TWK)</h2>
            </div>
            <span className="badge badge-neutral">Benar +5 · Maks 150</span>
          </div>
          <div className="stack" style={{ gap: 12 }}>
            {TWK_TOPICS.map((topic, idx) => (
              <div
                key={topic.name}
                style={{
                  paddingTop: idx === 0 ? 0 : 12,
                  borderTop: idx === 0 ? "none" : "1px solid var(--line)",
                }}
              >
                <h3 style={{ marginBottom: 4 }}>
                  {idx + 1}. {topic.name}
                </h3>
                <p className="muted" style={{ margin: 0 }}>
                  {topic.detail}
                </p>
              </div>
            ))}
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/panduan/latihan-twk">Latihan TWK per submateri</Link>
            <Link className="button button-secondary" href="/panduan/cara-cepat-twk">
              Buka panduan cara cepat TWK <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="kisi-tiu">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                SUBTES 2 · 35 SOAL · AMBANG BATAS UMUM ≥ 80
              </p>
              <h2 id="kisi-tiu">Tes Intelegensia Umum (TIU)</h2>
            </div>
            <span className="badge badge-neutral">Benar +5 · Maks 175</span>
          </div>

          <div className="stack" style={{ gap: 18 }}>
            {TIU_GROUPS.map((group) => (
              <div key={group.group} className="stack" style={{ gap: 10 }}>
                <h3>{group.group}</h3>
                <ul className="check-list muted">
                  {group.items.map((item) => (
                    <li key={item.name}>
                      <Check size={16} aria-hidden="true" />
                      <span>
                        <strong style={{ color: "var(--ink)" }}>
                          {item.name}:
                        </strong>{" "}
                        {item.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/panduan/latihan-tiu">
              Latihan TIU per submateri
            </Link>
            <Link className="button button-secondary" href="/panduan/cara-cepat-tiu">
              Buka panduan cara cepat TIU <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="kisi-tkp">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                SUBTES 3 · 45 SOAL · AMBANG BATAS UMUM ≥ 166
              </p>
              <h2 id="kisi-tkp">Tes Karakteristik Pribadi (TKP)</h2>
            </div>
            <span className="badge badge-green">Skala 1–5 · Maks 225</span>
          </div>

          <div
            role="region"
            aria-label="Tabel Domain TKP SKD CPNS 2026"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 480,
                borderCollapse: "collapse",
                fontSize: 14,
              }}
            >
              <caption className="sr-only">
                6 domain resmi Tes Karakteristik Pribadi (TKP) dan indikator skor tertinggi
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Domain TKP
                  </th>
                  <th scope="col" style={{ padding: "10px 12px" }}>
                    Fokus Indikator Skor Tertinggi (Poin 5)
                  </th>
                </tr>
              </thead>
              <tbody>
                {TKP_DOMAINS.map((item) => (
                  <tr
                    key={item.name}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>
                      {item.name}
                    </td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {item.focus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/panduan/latihan-tkp">
              Latihan TKP 6 domain
            </Link>
            <Link className="button button-secondary" href="/panduan/cara-cepat-tkp">
              Buka panduan cara cepat TKP <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="stack" aria-labelledby="faq-kisi">
          <h2 id="faq-kisi">Pertanyaan Umum Seputar Kisi-Kisi SKD</h2>
          {KISI_FAQS.map(({ question, answer }) => (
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

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Langsung praktikkan pada 21+ paket simulasi CAT</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Seluruh paket di TOCPNS diselaraskan dengan komposisi 30 TWK, 35
              TIU, dan 45 TKP sesuai KepmenPANRB 674/2026 lengkap dengan
              pembahasan per soal.
            </p>
          </div>
          <div className="inline">
            <Link className="button" href="/catalog">
              Lihat Paket Soal
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              className="button button-secondary"
              href="/panduan/passing-grade-cpns-2026"
            >
              Cek Passing Grade 2026
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
