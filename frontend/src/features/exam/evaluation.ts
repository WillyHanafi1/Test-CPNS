import type { Analysis } from "./ExamAnalysis";

export const subjects = ["TWK", "TIU", "TKP"] as const;
export type Subject = (typeof subjects)[number];
export type Outcome = {
  id: string;
  number: number;
  segment: string;
  topic: string | null;
  points: number | null;
  max_points: number;
};
export type Evaluation = { questions: Outcome[]; legacy: boolean };
export type ExamScores = {
  score_twk: number;
  score_tiu: number;
  score_tkp: number;
  total_score: number;
  passing_grades?: Record<string, number>;
};
export const scoreOf = (scores: ExamScores, s: Subject) =>
  ({ TWK: scores.score_twk, TIU: scores.score_tiu, TKP: scores.score_tkp })[s];
export const grade = (scores: ExamScores, s: Subject) =>
  scores.passing_grades?.[s] ?? { TWK: 65, TIU: 80, TKP: 166 }[s];
export const topicName = (topic?: string | null) =>
  topic?.trim() || "Tanpa subtopik";
export const reliable = (a?: Analysis) => !!(a?.quality?.usable ?? a?.complete);

export function median(values: number[]) {
  const a = values.filter((v) => v > 0).sort((a, b) => a - b);
  const i = Math.floor(a.length / 2);
  return !a.length ? null : a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
}
export function measures(items: Outcome[], a?: Analysis) {
  const active = items.map((q) => a?.questions[q.id]?.active_ms ?? 0);
  const earned = items.reduce((n, q) => n + (q.points ?? 0), 0);
  const max = items.reduce((n, q) => n + q.max_points, 0);
  const best = items.filter(
    (q) => q.points === q.max_points && q.max_points > 0,
  ).length;
  const blank = items.filter((q) => q.points === null).length;
  return {
    total: items.length,
    answered: items.length - blank,
    best,
    blank,
    low: items.length - blank - best,
    earned,
    max,
    percent: max ? Math.round((100 * earned) / max) : 0,
    gap: max - earned,
    timed: active.filter((v) => v > 0).length,
    active: active.reduce((n, v) => n + v, 0),
    median: median(active),
  };
}
type Topic = { segment: string; topic: string; gap: number; percent: number };
const byGap = (a: Topic, b: Topic) =>
  b.gap - a.gap ||
  a.percent - b.percent ||
  a.topic.localeCompare(b.topic, "id");

export function byTopic(items: Outcome[], a?: Analysis) {
  const buckets = new Map<string, Outcome[]>();
  for (const item of items) {
    const k = JSON.stringify([item.segment, topicName(item.topic)]);
    const list = buckets.get(k) ?? [];
    list.push(item);
    buckets.set(k, list);
  }
  return Array.from(buckets.values(), (list) => ({
    segment: list[0].segment,
    topic: topicName(list[0].topic),
    ...measures(list, a),
  })).sort(byGap);
}

// Reconstruct the same priority from a past session's immutable topic totals.
export function priorities<T extends Topic>(scores: ExamScores, topics: T[]) {
  const ranked = subjects
    .flatMap((segment) => {
      const rows = topics.filter((t) => t.segment === segment);
      return rows.length
        ? [
            {
              segment,
              gap: rows.reduce((n, t) => n + t.gap, 0),
              margin: scoreOf(scores, segment) - grade(scores, segment),
            },
          ]
        : [];
    })
    .sort((a, b) => a.margin - b.margin || b.gap - a.gap);
  const deficit = ranked.find((s) => s.margin < 0);
  const candidates = topics.filter((t) => t.gap > 0).sort(byGap);
  const focus =
    candidates.find((t) => t.segment === deficit?.segment) ?? candidates[0];
  const strength = ranked.reverse().find((s) => s.margin >= 0);
  return { deficit, focus, strength };
}
export function evaluationPlan(
  scores: ExamScores,
  items: Outcome[],
  a?: Analysis,
) {
  const stats = subjects
    .map((segment) => ({
      segment,
      ...measures(
        items.filter((q) => q.segment === segment),
        a,
      ),
    }))
    .filter((s) => s.total);
  const topics = byTopic(items, a);
  const { deficit, focus, strength } = priorities(scores, topics);
  const group = a?.insights?.review_groups?.[0];
  const primarySegment = focus?.segment ?? deficit?.segment;
  const fallback = !!primarySegment && group?.segment !== primarySegment;
  return { stats, topics, deficit, focus, strength, fallback };
}

export const slowThreshold: Record<string, number> = {
  TWK: 75000,
  TIU: 110000,
  TKP: 75000,
};
export const paceLabels = {
  "slow-low": "Lama · poin belum maksimal",
  "fast-low": "Cepat · poin belum maksimal",
  "slow-best": "Lama · poin maksimal",
  "fast-best": "Cepat · poin maksimal",
  middle: "Durasi menengah",
  blank: "Kosong",
  untimed: "Waktu tidak tercatat",
};
export type PaceKey = keyof typeof paceLabels;
export function paceKey(
  q: Pick<Outcome, "segment" | "points" | "max_points">,
  ms?: number,
): PaceKey {
  if (q.points === null) return "blank";
  if (!ms || ms <= 0) return "untimed";
  if (ms <= 20000) return q.points === q.max_points ? "fast-best" : "fast-low";
  if (ms >= slowThreshold[q.segment])
    return q.points === q.max_points ? "slow-best" : "slow-low";
  return "middle";
}

export function reviewHref(id: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  return "/session/" + id + "/review" + (query ? "?" + query : "");
}
