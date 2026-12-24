export type MiniTryoutCategory = "TWK" | "TIU" | "TKP";

export type OptionLabel = "A" | "B" | "C" | "D" | "E";

export interface MiniTryoutOption {
  label: OptionLabel;
  text: string;
  score: number;
  why: string;
}

export interface MiniTryoutQuestion {
  id: number;
  category: MiniTryoutCategory;
  subtopic: string;
  prompt: string;
  explanation: string;
  options: MiniTryoutOption[];
}

export interface MiniTryoutDataset {
  id: string;
  title: string;
  durationMinutes: number;
  questions: MiniTryoutQuestion[];
}

export type MiniTryoutAnswers = Record<number, OptionLabel | undefined>;

export const MINI_TRYOUT_CATEGORIES: readonly MiniTryoutCategory[] = [
  "TWK",
  "TIU",
  "TKP",
] as const;

export const MINI_TRYOUT_DURATION_SECONDS = 15 * 60;

/**
 * Faktor skala proporsional dari mini tryout (5 TWK, 5 TIU, 5 TKP)
 * menuju format resmi SKD CPNS 110 soal (30 TWK, 35 TIU, 45 TKP):
 * - TWK: 5 × 6 = 30 soal (skor maks 25 × 6 = 150)
 * - TIU: 5 × 7 = 35 soal (skor maks 25 × 7 = 175)
 * - TKP: 5 × 9 = 45 soal (skor maks 25 × 9 = 225)
 * Total proyeksi maks = 150 + 175 + 225 = 550.
 */
export const PROJECTION_MULTIPLIERS: Record<MiniTryoutCategory, number> = {
  TWK: 6,
  TIU: 7,
  TKP: 9,
};

/**
 * Nilai ambang batas SKD jalur kebutuhan umum sesuai KepmenPANRB Nomor 674 Tahun 2026.
 */
export const KEPMENPANRB_674_2026_THRESHOLDS: Record<
  MiniTryoutCategory,
  number
> = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
};

export const FULL_SKD_SEGMENT_MAX: Record<MiniTryoutCategory, number> = {
  TWK: 150,
  TIU: 175,
  TKP: 225,
};

export const FULL_SKD_TOTAL_MAX = 550;

export const CATEGORY_LABELS: Record<MiniTryoutCategory, string> = {
  TWK: "Tes Wawasan Kebangsaan",
  TIU: "Tes Intelegensia Umum",
  TKP: "Tes Karakteristik Pribadi",
};

export interface SegmentScoreSummary {
  category: MiniTryoutCategory;
  label: string;
  questionCount: number;
  answeredCount: number;
  bestCount: number;
  actualScore: number;
  actualMax: number;
  multiplier: number;
  projectedScore: number;
  projectedMax: number;
  threshold: number;
  margin: number;
  passedThreshold: boolean;
}

export interface QuestionReviewItem {
  question: MiniTryoutQuestion;
  selectedLabel: OptionLabel | null;
  selectedOption: MiniTryoutOption | null;
  bestOption: MiniTryoutOption;
  earnedScore: number;
  maxScore: number;
  isBest: boolean;
  isAnswered: boolean;
}

export interface MiniTryoutScoreResult {
  segments: Record<MiniTryoutCategory, SegmentScoreSummary>;
  segmentList: SegmentScoreSummary[];
  totalActual: number;
  totalActualMax: number;
  totalProjected: number;
  totalProjectedMax: number;
  totalQuestionCount: number;
  answeredCount: number;
  unansweredCount: number;
  bestCount: number;
  allThresholdsPassed: boolean;
  failedSegments: MiniTryoutCategory[];
  reviews: QuestionReviewItem[];
}

export function getBestOption(question: MiniTryoutQuestion): MiniTryoutOption {
  return question.options.reduce((best, candidate) =>
    candidate.score > best.score ? candidate : best,
  );
}

export function scoreMiniTryout(
  questions: readonly MiniTryoutQuestion[],
  answers: MiniTryoutAnswers,
): MiniTryoutScoreResult {
  const buckets: Record<
    MiniTryoutCategory,
    {
      questionCount: number;
      answeredCount: number;
      bestCount: number;
      actualScore: number;
      actualMax: number;
    }
  > = {
    TWK: {
      questionCount: 0,
      answeredCount: 0,
      bestCount: 0,
      actualScore: 0,
      actualMax: 0,
    },
    TIU: {
      questionCount: 0,
      answeredCount: 0,
      bestCount: 0,
      actualScore: 0,
      actualMax: 0,
    },
    TKP: {
      questionCount: 0,
      answeredCount: 0,
      bestCount: 0,
      actualScore: 0,
      actualMax: 0,
    },
  };

  const reviews: QuestionReviewItem[] = questions.map((question) => {
    const bestOption = getBestOption(question);
    const maxScore = bestOption.score;
    const rawLabel = answers[question.id];
    const selectedOption = rawLabel
      ? (question.options.find((opt) => opt.label === rawLabel) ?? null)
      : null;
    const isAnswered = selectedOption !== null;
    const earnedScore = selectedOption ? selectedOption.score : 0;
    const isBest = selectedOption !== null && earnedScore === maxScore;

    const bucket = buckets[question.category];
    bucket.questionCount += 1;
    bucket.actualMax += maxScore;
    if (isAnswered) {
      bucket.answeredCount += 1;
      bucket.actualScore += earnedScore;
    }
    if (isBest) {
      bucket.bestCount += 1;
    }

    return {
      question,
      selectedLabel: selectedOption ? selectedOption.label : null,
      selectedOption,
      bestOption,
      earnedScore,
      maxScore,
      isBest,
      isAnswered,
    };
  });

  const segments = {} as Record<MiniTryoutCategory, SegmentScoreSummary>;
  for (const category of MINI_TRYOUT_CATEGORIES) {
    const bucket = buckets[category];
    const multiplier = PROJECTION_MULTIPLIERS[category];
    const projectedScore = bucket.actualScore * multiplier;
    const projectedMax = bucket.actualMax * multiplier;
    const threshold = KEPMENPANRB_674_2026_THRESHOLDS[category];
    const margin = projectedScore - threshold;

    segments[category] = {
      category,
      label: CATEGORY_LABELS[category],
      questionCount: bucket.questionCount,
      answeredCount: bucket.answeredCount,
      bestCount: bucket.bestCount,
      actualScore: bucket.actualScore,
      actualMax: bucket.actualMax,
      multiplier,
      projectedScore,
      projectedMax,
      threshold,
      margin,
      passedThreshold: projectedScore >= threshold,
    };
  }

  const segmentList = MINI_TRYOUT_CATEGORIES.map((cat) => segments[cat]);
  const totalActual = segmentList.reduce((sum, s) => sum + s.actualScore, 0);
  const totalActualMax = segmentList.reduce((sum, s) => sum + s.actualMax, 0);
  const totalProjected = segmentList.reduce(
    (sum, s) => sum + s.projectedScore,
    0,
  );
  const totalProjectedMax = segmentList.reduce(
    (sum, s) => sum + s.projectedMax,
    0,
  );
  const answeredCount = segmentList.reduce(
    (sum, s) => sum + s.answeredCount,
    0,
  );
  const bestCount = segmentList.reduce((sum, s) => sum + s.bestCount, 0);
  const failedSegments = segmentList
    .filter((s) => !s.passedThreshold)
    .map((s) => s.category);

  return {
    segments,
    segmentList,
    totalActual,
    totalActualMax,
    totalProjected,
    totalProjectedMax,
    totalQuestionCount: questions.length,
    answeredCount,
    unansweredCount: questions.length - answeredCount,
    bestCount,
    allThresholdsPassed: failedSegments.length === 0,
    failedSegments,
    reviews,
  };
}

export function formatTimer(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
