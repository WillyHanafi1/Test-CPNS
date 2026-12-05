export interface ParticipantRow {
  rank: number;
  name: string;
  twk: number;
  tiu: number;
  tkp: number;
  score: number;
  passed: boolean;
  delta?: number;
  isCurrentUser?: boolean;
}

export type UserScenarioId = "rank3" | "rank11" | "rank17";

export interface ScenarioConfig {
  id: UserScenarioId;
  label: string;
  shortLabel: string;
  description: string;
  userRank: number;
}

export const PASSING = {
  twk: 65,
  tiu: 80,
  tkp: 166,
  total: 311,
  max: 550,
  competitive: 400,
} as const;

export const SCENARIOS: ScenarioConfig[] = [
  {
    id: "rank11",
    label: "Kamu di #11 (Tepat di luar Top 10)",
    shortLabel: "Kamu #11",
    description:
      "Skenario kunci: lulus passing grade, tertinggal tipis 4 poin dari posisi #10.",
    userRank: 11,
  },
  {
    id: "rank3",
    label: "Kamu di #3 (Masuk Top 10)",
    shortLabel: "Kamu #3",
    description:
      "Skenario performa tinggi: sudah di Zona Kompetitif dan mengejar posisi #1–#2.",
    userRank: 3,
  },
  {
    id: "rank17",
    label: "Kamu di #17 (Belum Lulus PG)",
    shortLabel: "Kamu #17",
    description:
      "Skenario rawan demotivasi: TWK belum memenuhi ambang batas 65, butuh dorongan remedial.",
    userRank: 17,
  },
];

const BASE_PARTICIPANTS: Omit<ParticipantRow, "rank" | "score" | "passed">[] = [
  { name: "Peserta 9f4a21", twk: 120, tiu: 155, tkp: 201, delta: 14 },
  { name: "Peserta 3c8b10", twk: 115, tiu: 150, tkp: 198, delta: 8 },
  { name: "Peserta 7e1d44", twk: 110, tiu: 145, tkp: 196, delta: 19 },
  { name: "Peserta 5a2c89", twk: 105, tiu: 140, tkp: 194, delta: 5 },
  { name: "Peserta b09f12", twk: 100, tiu: 140, tkp: 192, delta: -3 },
  { name: "Peserta 6d4e77", twk: 100, tiu: 135, tkp: 191, delta: 11 },
  { name: "Peserta 1f8a35", twk: 95, tiu: 135, tkp: 189, delta: 6 },
  { name: "Peserta c24b60", twk: 95, tiu: 130, tkp: 186, delta: 2 },
  { name: "Peserta 8e7d03", twk: 90, tiu: 125, tkp: 188, delta: 9 },
  { name: "Peserta 4b5c91", twk: 90, tiu: 120, tkp: 185, delta: -4 },
  { name: "Peserta d71a28", twk: 85, tiu: 115, tkp: 191, delta: 12 },
  { name: "Peserta 2a9e56", twk: 85, tiu: 115, tkp: 184, delta: 4 },
  { name: "Peserta e34c19", twk: 80, tiu: 110, tkp: 186, delta: -2 },
  { name: "Peserta 9b6f04", twk: 80, tiu: 105, tkp: 182, delta: 7 },
  { name: "Peserta 5c0d82", twk: 75, tiu: 100, tkp: 179, delta: 1 },
  { name: "Peserta f12e67", twk: 70, tiu: 95, tkp: 177, delta: -5 },
  { name: "Peserta 3e8a40", twk: 60, tiu: 95, tkp: 175, delta: 10 },
  { name: "Peserta a65b23", twk: 65, tiu: 75, tkp: 172, delta: 3 },
  { name: "Peserta 7d1c98", twk: 55, tiu: 80, tkp: 168, delta: -6 },
  { name: "Peserta 0f9e15", twk: 55, tiu: 70, tkp: 161, delta: 4 },
];

export function buildScenarioRows(scenarioId: UserScenarioId): {
  rows: ParticipantRow[];
  me: ParticipantRow;
  top10Cutoff: number;
  avg: { score: number; twk: number; tiu: number; tkp: number };
  median: number;
  percentile: number;
  gapToPrev: number;
  gapToTop10: number;
  prevRow: ParticipantRow | null;
} {
  const cfg = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const rows: ParticipantRow[] = BASE_PARTICIPANTS.map((p, idx) => {
    const score = p.twk + p.tiu + p.tkp;
    const passed =
      p.twk >= PASSING.twk && p.tiu >= PASSING.tiu && p.tkp >= PASSING.tkp;
    const rank = idx + 1;
    const isCurrentUser = rank === cfg.userRank;
    return {
      ...p,
      rank,
      score,
      passed,
      name: isCurrentUser ? "Kamu" : p.name,
      isCurrentUser,
    };
  });

  const me = rows[cfg.userRank - 1];
  const prevRow = cfg.userRank > 1 ? rows[cfg.userRank - 2] : null;
  const top10Row = rows[9];
  const sum = rows.reduce(
    (acc, r) => ({
      score: acc.score + r.score,
      twk: acc.twk + r.twk,
      tiu: acc.tiu + r.tiu,
      tkp: acc.tkp + r.tkp,
    }),
    { score: 0, twk: 0, tiu: 0, tkp: 0 },
  );
  const n = rows.length;
  const avg = {
    score: Math.round(sum.score / n),
    twk: Math.round(sum.twk / n),
    tiu: Math.round(sum.tiu / n),
    tkp: Math.round(sum.tkp / n),
  };
  const sortedScores = [...rows].map((r) => r.score).sort((a, b) => a - b);
  const median = Math.round((sortedScores[9] + sortedScores[10]) / 2);
  const belowCount = rows.filter((r) => r.score < me.score).length;
  const percentile = Math.round((belowCount / n) * 100);
  const gapToPrev = prevRow ? Math.max(1, prevRow.score - me.score + 1) : 0;
  const gapToTop10 =
    me.rank <= 10 ? 0 : Math.max(1, top10Row.score - me.score + 1);

  return {
    rows,
    me,
    top10Cutoff: top10Row.score,
    avg,
    median,
    percentile,
    gapToPrev,
    gapToTop10,
    prevRow,
  };
}

export interface DesignMeta {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  technique: string;
  bestFor: string;
  pros: string;
  tradeoff: string;
}

export const LEADERBOARD_DESIGNS: DesignMeta[] = [
  {
    id: "bell-curve",
    number: "01",
    title: "Kurva Distribusi & Persentil",
    subtitle: "Recharts AreaChart · Makro sebaran + 3 tetangga terdekat",
    technique: "Recharts AreaChart",
    bestFor: "Halaman Hasil (Results.tsx)",
    pros: "Elegan, anti-minder, langsung memperlihatkan posisi terhadap kurva peserta dan ambang lulus.",
    tradeoff: "Daftar nama 20 peserta tidak langsung terlihat semua sekaligus (fokus ke tetangga ±1).",
  },
  {
    id: "lollipop",
    number: "02",
    title: "Lollipop Stem-Line",
    subtitle: "Garis tipis berujung titik + batas rata-rata & Top 10",
    technique: "Custom SVG Vector",
    bestFor: "Halaman Hasil & /leaderboard",
    pros: "Tipografi editorial bersih ala The Economist; jarak poin antarperingkat langsung terbaca visual.",
    tradeoff: "Perlu klik ekspansi untuk melihat posisi #12–#20 saat mode ringkas aktif.",
  },
  {
    id: "stacked-bar",
    number: "03",
    title: "Stacked Bar TWK · TIU · TKP",
    subtitle: "Recharts Stacked Bar · Pembedah komposisi 3 subtes",
    technique: "Recharts Stacked Bar",
    bestFor: "Halaman /leaderboard & Analisis",
    pros: "Paling informatif untuk CPNS: langsung terlihat subtes mana yang membuat Kamu kalah dari #10.",
    tradeoff: "Visual lebih padat di layar ponsel 320px dibanding garis tunggal.",
  },
  {
    id: "dot-strip",
    number: "04",
    title: "Dot Strip 1-Garis (Beeswarm)",
    subtitle: "Seluruh 20 peserta dalam 1 garis angka horizontal interaktif",
    technique: "Interactive SVG Strip",
    bestFor: "Halaman Hasil (Paling Ringkas!)",
    pros: "Seluruh 20 peserta muat dalam tinggi ~140px tanpa memakan layar; super elegan & modern.",
    tradeoff: "Untuk melihat skor rinci peserta lain, pengguna perlu klik/hover titiknya.",
  },
  {
    id: "neighbor-window",
    number: "05",
    title: "Jendela Fokus Relatif (±2)",
    subtitle: "Anchor #1 + tetangga tepat di atas dan bawah Kamu",
    technique: "Relative Focus Card",
    bestFor: "Halaman Hasil (Motivasi Maksimal)",
    pros: "Juara psikologi motivasi: target menyalip #10 terasa sangat dekat dan tidak mengintimidasi.",
    tradeoff: "Tidak menampilkan penuh peringkat #2–#8 kecuali klik lihat semua.",
  },
  {
    id: "left-rail-split",
    number: "06",
    title: "Split Left-Rail + Top 10",
    subtitle: "Kartu posisi Kamu (#11) berdiri di kiri · Top 10 di kanan",
    technique: "2-Column Sticky Split",
    bestFor: "Halaman /leaderboard (Ide Anda!)",
    pros: "Posisi sendiri tidak pernah tenggelam; sangat cocok untuk skenario Top 10 + orang ke-11 di sisi kiri.",
    tradeoff: "Di layar mobile sempit, kolom kiri otomatis bertumpuk di atas daftar Top 10.",
  },
  {
    id: "swiss-table",
    number: "07",
    title: "Tabel Editorial Swiss",
    subtitle: "Angka presisi tabular + micro-bar + status PG per subtes",
    technique: "Tabular + Micro-Bars",
    bestFor: "Halaman /leaderboard Penuh",
    pros: "Akrab bagi peserta CPNS yang terbiasa membaca rekap BKN (TWK/TIU/TKP) dan selisih poin eksak.",
    tradeoff: "Lebih formal dan padat angka dibanding kurva atau dot strip.",
  },
  {
    id: "dumbbell-gap",
    number: "08",
    title: "Dumbbell Gap (Kamu vs Target)",
    subtitle: "Garis rentang Kamu ↔ Rata-rata ↔ Puncak per subtes",
    technique: "Custom SVG Dumbbell",
    bestFor: "Remedial & Konversi Pro",
    pros: "Paling actionable: langsung menghubungkan selisih poin per subtes dengan strategi latihan berikutnya.",
    tradeoff: "Lebih terasa seperti analitik komparatif daripada daftar urutan nama klasik.",
  },
  {
    id: "cutoff-zones",
    number: "09",
    title: "Zona Kelulusan BKN",
    subtitle: "Kelompokkan 20 peserta ke 3 zona nyata (Kompetitif · PG · Belum PG)",
    technique: "Grouped Cutoff Tiers",
    bestFor: "Halaman Hasil & /leaderboard",
    pros: "Paling jujur dengan realitas CPNS: yang menentukan masuk SKB adalah lolos PG dan zona aman 3× formasi.",
    tradeoff: "Memerlukan tinggi vertikal lebih banyak jika ketiga zona dibuka penuh sekaligus.",
  },
  {
    id: "step-trajectory",
    number: "10",
    title: "Kurva Tangga 20 Peringkat",
    subtitle: "Recharts Line + Scatter · Peta kepadatan skor #1 sampai #20",
    technique: "Recharts ComposedChart",
    bestFor: "Halaman /leaderboard & Analitik",
    pros: "Memperlihatkan bentuk persaingan: saat kurva melandai, naik 10 poin bisa melompat 4–5 peringkat sekaligus.",
    tradeoff: "Membutuhkan sumbu grafik sehingga paling nyaman dibaca di layar sedang hingga lebar.",
  },
];
