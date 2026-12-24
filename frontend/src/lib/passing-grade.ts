export type PassingGradeTrackId =
  | "umum"
  | "cumlaude"
  | "diaspora"
  | "disabilitas"
  | "papua"
  | "olahragawan";

export interface PassingGradeTrack {
  id: PassingGradeTrackId;
  label: string;
  shortLabel: string;
  twkMin: number | null;
  tiuMin: number | null;
  tkpMin: number | null;
  totalMin: number | null;
  relativeOnly?: boolean;
  note: string;
}

export const SKD_LIMITS = {
  twkMax: 150,
  tiuMax: 175,
  tkpMax: 225,
  totalMax: 550,
  twkQuestions: 30,
  tiuQuestions: 35,
  tkpQuestions: 45,
} as const;

export const PASSING_GRADE_TRACKS: readonly PassingGradeTrack[] = [
  {
    id: "umum",
    label: "Kebutuhan Umum",
    shortLabel: "Umum",
    twkMin: 65,
    tiuMin: 80,
    tkpMin: 166,
    totalMin: 311,
    note: "Wajib memenuhi ketiga nilai ambang batas subtes sekaligus (TWK ≥ 65, TIU ≥ 80, TKP ≥ 166).",
  },
  {
    id: "cumlaude",
    label: "Lulusan Terbaik (Cum Laude)",
    shortLabel: "Cum Laude",
    twkMin: null,
    tiuMin: 85,
    tkpMin: null,
    totalMin: 311,
    note: "Tidak ada ambang batas TWK/TKP terpisah; wajib nilai kumulatif ≥ 311 dan TIU ≥ 85.",
  },
  {
    id: "diaspora",
    label: "Diaspora",
    shortLabel: "Diaspora",
    twkMin: null,
    tiuMin: 85,
    tkpMin: null,
    totalMin: 311,
    note: "Tidak ada ambang batas TWK/TKP terpisah; wajib nilai kumulatif ≥ 311 dan TIU ≥ 85.",
  },
  {
    id: "disabilitas",
    label: "Penyandang Disabilitas",
    shortLabel: "Disabilitas",
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    note: "Wajib nilai kumulatif ≥ 286 dan TIU ≥ 60. Peserta disabilitas netra memperoleh durasi 130 menit.",
  },
  {
    id: "papua",
    label: "Putra/Putri Papua",
    shortLabel: "Papua",
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    note: "Wajib nilai kumulatif ≥ 286 dan TIU ≥ 60 sesuai Lampiran II KepmenPANRB 674/2026.",
  },
  {
    id: "olahragawan",
    label: "Olahragawan Berprestasi",
    shortLabel: "Olahragawan",
    twkMin: null,
    tiuMin: null,
    tkpMin: null,
    totalMin: null,
    relativeOnly: true,
    note: "Ambang batas mengikuti nilai terendah pelamar kebutuhan khusus Olahragawan Berprestasi pada formasi terkait.",
  },
];

export interface SubtestCheck {
  label: "TWK" | "TIU" | "TKP" | "Kumulatif";
  score: number;
  max: number;
  threshold: number | null;
  delta: number | null;
  passed: boolean | null;
}

export interface PassingGradeEvaluation {
  track: PassingGradeTrack;
  twk: number;
  tiu: number;
  tkp: number;
  total: number;
  status: "passed" | "failed" | "relative";
  checks: SubtestCheck[];
  failedLabels: string[];
  competitivenessBand: "low" | "threshold" | "competitive" | "strong";
}

export function clampScore(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function getTrackById(id: PassingGradeTrackId): PassingGradeTrack {
  return (
    PASSING_GRADE_TRACKS.find((track) => track.id === id) ??
    PASSING_GRADE_TRACKS[0]
  );
}

export function evaluatePassingGrade(input: {
  trackId: PassingGradeTrackId;
  twk: number;
  tiu: number;
  tkp: number;
}): PassingGradeEvaluation {
  const track = getTrackById(input.trackId);
  const twk = clampScore(input.twk, SKD_LIMITS.twkMax);
  const tiu = clampScore(input.tiu, SKD_LIMITS.tiuMax);
  const tkp = clampScore(input.tkp, SKD_LIMITS.tkpMax);
  const total = twk + tiu + tkp;

  const checkItem = (
    label: SubtestCheck["label"],
    score: number,
    max: number,
    threshold: number | null,
  ): SubtestCheck => ({
    label,
    score,
    max,
    threshold,
    delta: threshold === null ? null : score - threshold,
    passed: threshold === null ? null : score >= threshold,
  });

  const checks: SubtestCheck[] = [
    checkItem("TWK", twk, SKD_LIMITS.twkMax, track.twkMin),
    checkItem("TIU", tiu, SKD_LIMITS.tiuMax, track.tiuMin),
    checkItem("TKP", tkp, SKD_LIMITS.tkpMax, track.tkpMin),
    checkItem("Kumulatif", total, SKD_LIMITS.totalMax, track.totalMin),
  ];

  const failedLabels = checks
    .filter((item) => item.passed === false)
    .map((item) => item.label);

  const status: PassingGradeEvaluation["status"] = track.relativeOnly
    ? "relative"
    : failedLabels.length === 0
      ? "passed"
      : "failed";

  let competitivenessBand: PassingGradeEvaluation["competitivenessBand"] =
    "low";
  if (status === "passed" || status === "relative") {
    if (total >= 420) competitivenessBand = "strong";
    else if (total >= 380) competitivenessBand = "competitive";
    else competitivenessBand = "threshold";
  }

  return {
    track,
    twk,
    tiu,
    tkp,
    total,
    status,
    checks,
    failedLabels,
    competitivenessBand,
  };
}

export const SKD_2024_REUSE_CRITERIA = [
  {
    id: "same_nik",
    label: "Menggunakan NIK yang sama dengan pendaftaran CPNS tahun anggaran 2024.",
  },
  {
    id: "same_education",
    label: "Melamar pada jenjang pendidikan yang sama dengan tahun anggaran 2024.",
  },
  {
    id: "pass_admin",
    label: "Dinyatakan lulus seleksi administrasi pada pengadaan PNS tahun 2026.",
  },
  {
    id: "not_taking_2026",
    label: "Bersedia tidak mengikuti ujian SKD 2026 (jika ikut SKD 2026, nilai yang berlaku adalah hasil 2026).",
  },
] as const;

export function evaluateSkd2024Reuse(
  passedThreshold2026: boolean,
  checkedIds: readonly string[],
): {
  eligible: boolean;
  missingCount: number;
} {
  const checkedSet = new Set(checkedIds);
  const missingCriteria = SKD_2024_REUSE_CRITERIA.filter(
    (item) => !checkedSet.has(item.id),
  ).length;
  const missingCount = missingCriteria + (passedThreshold2026 ? 0 : 1);
  return {
    eligible: missingCount === 0,
    missingCount,
  };
}
