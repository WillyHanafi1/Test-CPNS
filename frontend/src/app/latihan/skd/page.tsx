import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  FileText,
  Landmark,
  Timer,
  Users,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import library from "@/content/pdf-library.json";
import { buildPageMetadata } from "@/lib/seo";
import s from "./skd.module.css";

export const metadata = buildPageMetadata({
  title: "Latihan SKD CPNS 2026 · TWK, TIU, TKP dan bank soal PDF",
  description:
    "Pilih latihan per materi, unduh PDF dengan pembahasan atau ikuti mini tryout SKD 15 menit tanpa login.",
  path: "/latihan/skd",
});

const topics = [
  [
    "twk",
    "Wawasan Kebangsaan",
    "Latih penalaran kebangsaan dan bedakan pilihan jawaban yang mirip.",
    Landmark,
  ],
  [
    "tiu",
    "Intelegensia Umum",
    "Pilih silogisme, analitis, hitung cepat, deret angka atau soal pekerja.",
    Calculator,
  ],
  [
    "tkp",
    "Karakteristik Pribadi",
    "Bandingkan respons dalam enam domain dan kenali selisih skor 4 dan 5.",
    Users,
  ],
] as const;

export default function SkdPractice() {
  return (
    <AppShell>
      <div className={s.hub}>
        <header className={s.intro}>
          <div>
            <h1>Latihan SKD</h1>
            <p>
              Pilih satu materi untuk dilatih atau uji ketiganya dalam 15 menit.
            </p>
          </div>
          <Link href="/catalog">
            Paket tryout lengkap <ArrowRight size={16} />
          </Link>
        </header>

        <section className={s.topics} aria-label="Latihan per materi">
          {topics.map(([id, title, description, Icon]) => (
            <Link
              href={"/panduan/latihan-" + id}
              key={id}
              className={s.topic}
              data-topic={id}
            >
              <span className={s.subject}>
                <Icon size={21} />
                {id.toUpperCase()}
              </span>
              <h2>{title}</h2>
              <p>{description}</p>
              <span className={s.action}>
                Latihan {id.toUpperCase()} <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </section>

        <section className={s.choices} aria-label="Latihan mandiri gratis">
          <Link href="/panduan/bank-soal-pdf">
            <FileText size={23} />
            <div>
              <h2>Bank soal PDF</h2>
              <p>
                {library.length} PDF gratis berisi panduan, soal dan pembahasan.
                Bisa diunduh atau dicetak.
              </p>
            </div>
            <ArrowRight size={18} />
          </Link>
          <Link href="/simulasi-gratis">
            <Timer size={23} />
            <div>
              <h2>Mini tryout SKD</h2>
              <p>
                15 soal dalam 15 menit. Kerjakan 5 TWK, 5 TIU dan 5 TKP tanpa
                masuk akun.
              </p>
            </div>
            <ArrowRight size={18} />
          </Link>
        </section>

        <nav aria-label="Persiapan SKB" className={s.next}>
          <h2>
            <BookOpen size={17} />
            Persiapan SKB
          </h2>
          <Link href="/latihan">Psikotes</Link>
          <Link href="/latihan/simulasi">Simulasi psikotes</Link>
          <Link href="/latihan/skb-ptk">SKB CAT PTK</Link>
        </nav>
      </div>
    </AppShell>
  );
}
