export interface SkdBenchmarkEntry {
  rank: number;
  name: string;
  score: number;
  twk: number;
  tiu: number;
  tkp: number;
  isBenchmark: true;
}

export interface BoardDisplayRow {
  rank: number;
  name: string;
  score: number;
  twk: number;
  tiu: number;
  tkp: number;
  isBenchmark?: boolean;
  isMine?: boolean;
}

/**
 * Threshold of real participants on a revision before the leaderboard
 * automatically switches from transparent SKD benchmarks to 100% real peers.
 */
export const BENCHMARK_GRADUATION_THRESHOLD = 10;

/**
 * 10 calibrated SKD CPNS 2026 benchmark tiers grounded in KepmenPANRB 674/2026
 * passing grades (TWK 65 · TIU 80 · TKP 166 = 311) and BKN SKD score distributions.
 */
export const SKD_BENCHMARKS: Omit<SkdBenchmarkEntry, "rank">[] = [
  { name: "Top 1% Instansi Pusat", twk: 115, tiu: 155, tkp: 198, score: 468, isBenchmark: true },
  { name: "Top 3% Instansi Pusat", twk: 110, tiu: 145, tkp: 195, score: 450, isBenchmark: true },
  { name: "Top 5% Nasional", twk: 105, tiu: 140, tkp: 192, score: 437, isBenchmark: true },
  { name: "Aman 3× Formasi Pusat", twk: 100, tiu: 130, tkp: 192, score: 422, isBenchmark: true },
  { name: "Kompetitif Pusat", twk: 95, tiu: 125, tkp: 190, score: 410, isBenchmark: true },
  { name: "Aman 3× Formasi Pemda", twk: 90, tiu: 120, tkp: 188, score: 398, isBenchmark: true },
  { name: "Rata-rata Kuat", twk: 90, tiu: 110, tkp: 186, score: 386, isBenchmark: true },
  { name: "Lulus PG Nyaman", twk: 85, tiu: 105, tkp: 184, score: 374, isBenchmark: true },
  { name: "Lulus PG Dasar", twk: 75, tiu: 95, tkp: 178, score: 348, isBenchmark: true },
  { name: "Ambang Batas Umum", twk: 65, tiu: 80, tkp: 166, score: 311, isBenchmark: true },
];

function compareBknScore(a: BoardDisplayRow, b: BoardDisplayRow): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.tkp !== a.tkp) return b.tkp - a.tkp;
  if (b.tiu !== a.tiu) return b.tiu - a.tiu;
  if (b.twk !== a.twk) return b.twk - a.twk;
  // On exact tie, place real participant ahead of benchmark reference
  return Number(Boolean(a.isBenchmark)) - Number(Boolean(b.isBenchmark));
}

/**
 * Combine real participants (including currentUser) with the 10 transparent SKD
 * benchmarks, ordered by official BKN tie-breaking (Total -> TKP -> TIU -> TWK).
 */
export function buildBenchmarkComparisonRows(
  realRows: Omit<BoardDisplayRow, "isBenchmark" | "isMine">[],
  currentUser: Omit<BoardDisplayRow, "isBenchmark" | "isMine"> | null,
): BoardDisplayRow[] {
  const realMap = new Map<string, BoardDisplayRow>();
  for (const r of realRows) {
    realMap.set(r.name, {
      ...r,
      isBenchmark: false,
      isMine: currentUser !== null && r.name === currentUser.name,
    });
  }
  if (currentUser && !realMap.has(currentUser.name)) {
    realMap.set(currentUser.name, {
      ...currentUser,
      isBenchmark: false,
      isMine: true,
    });
  }

  const combined: BoardDisplayRow[] = [
    ...realMap.values(),
    ...SKD_BENCHMARKS.map((b) => ({ ...b, rank: 0, isMine: false })),
  ].sort(compareBknScore);

  return combined.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

/**
 * Find the immediate next benchmark target above (or cleared below) the user's score.
 */
export function findBenchmarkProgress(score: number): {
  nextTarget: Omit<SkdBenchmarkEntry, "rank"> | null;
  clearedHighest: Omit<SkdBenchmarkEntry, "rank"> | null;
} {
  // SKD_BENCHMARKS is sorted descending (468 -> 311)
  let nextTarget: Omit<SkdBenchmarkEntry, "rank"> | null = null;
  let clearedHighest: Omit<SkdBenchmarkEntry, "rank"> | null = null;
  for (const tier of SKD_BENCHMARKS) {
    if (tier.score > score) {
      nextTarget = tier;
    } else if (!clearedHighest) {
      clearedHighest = tier;
    }
  }
  return { nextTarget, clearedHighest };
}
