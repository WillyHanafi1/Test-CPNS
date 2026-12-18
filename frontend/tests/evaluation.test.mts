import test from "node:test";
import assert from "node:assert/strict";
const {
  byTopic,
  evaluationPlan,
  measures,
  median,
  paceKey,
  priorities,
  reviewHref,
} = await import("../src/features/exam/evaluation");
import type { Analysis } from "../src/features/exam/ExamAnalysis";
const items = [
  ["TWK", 0],
  ["TIU", 0],
  ["TIU", null],
  ["TKP", 4],
  ["TKP", 5],
].map(([segment, points], i) => ({
  segment: String(segment),
  number: i + 1,
  points: points as number | null,
  max_points: 5,
  id: "q" + i,
  topic: "A & B",
}));

test("official summary works without an activity recording", () => {
  const total = measures(items);
  assert.deepEqual(
    [
      total.answered,
      total.blank,
      total.best,
      total.low,
      total.earned,
      total.median,
    ],
    [4, 1, 1, 3, 9, null],
  );
  assert.equal(median([0, 1, 2, 3, 4]), 2.5);
  assert.equal(byTopic(items).find((t) => t.segment === "TKP")?.percent, 90);
  assert.equal(byTopic(items).length, 3);
  assert.equal(
    new URL(
      reviewHref("s", { topic: "A & B" }),
      "http://localhost",
    ).searchParams.get("topic"),
    "A & B",
  );
});
test("a failed subject without a time group outranks a passed subject", () => {
  const a = {
    insights: { review_groups: [{ segment: "TWK", code: "slow-low" }] },
    questions: {},
  } as unknown as Analysis;
  const p = evaluationPlan(
    { score_twk: 100, score_tiu: 75, score_tkp: 210, total_score: 385 },
    items,
    a,
  );
  assert.equal(p.fallback, true);
  assert.equal(p.focus?.segment, "TIU");
  assert.equal(p.deficit?.margin, -5);
  const passed = evaluationPlan(
    { score_twk: 100, score_tiu: 90, score_tkp: 210, total_score: 400 },
    items,
    a,
  );
  assert.equal(passed.focus?.segment, "TIU");
  assert.equal(passed.fallback, true);
});
test("pace buckets cover blank, partial, missing, fast and slow boundaries", () => {
  assert.equal(paceKey(items[2], 1000), "blank");
  assert.equal(paceKey(items[0], 0), "untimed");
  assert.equal(paceKey(items[1], 109999), "middle");
  assert.equal(paceKey(items[1], 110000), "slow-low");
  assert.equal(paceKey(items[3], 20000), "fast-low");
  assert.equal(paceKey(items[4], 75000), "slow-best");
  assert.equal(paceKey(items[4], 1), "fast-best");
});

test("rebuild prior focus with the original grades and gaps, including ties", () => {
  const scores = {
    score_twk: 5,
    score_tiu: 5,
    score_tkp: 5,
    total_score: 15,
    passing_grades: { TWK: 6, TIU: 6, TKP: 4 },
  };
  const topics = byTopic(items);
  assert.equal(priorities(scores, topics).focus?.segment, "TIU");
  assert.equal(
    priorities(
      { ...scores, passing_grades: { ...scores.passing_grades, TWK: 7 } },
      topics,
    ).focus?.segment,
    "TWK",
  );
  assert.equal(
    priorities(
      scores,
      topics.map((t) => ({ ...t, gap: 0 })),
    ).focus,
    undefined,
  );
});
