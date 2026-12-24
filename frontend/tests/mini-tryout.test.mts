import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import rawDataset from "../src/content/mini-tryout.json" with { type: "json" };
import type {
  MiniTryoutAnswers,
  MiniTryoutDataset,
  OptionLabel,
} from "../src/lib/mini-tryout";

const {
  FULL_SKD_TOTAL_MAX,
  KEPMENPANRB_674_2026_THRESHOLDS,
  PROJECTION_MULTIPLIERS,
  formatTimer,
  getBestOption,
  scoreMiniTryout,
} = await import("../src/lib/mini-tryout");

const dataset = rawDataset as MiniTryoutDataset;
const LABELS: OptionLabel[] = ["A", "B", "C", "D", "E"];

test("mini-tryout dataset has 15 unique questions split 5 TWK, 5 TIU, 5 TKP", () => {
  assert.equal(dataset.durationMinutes, 15);
  assert.equal(dataset.questions.length, 15);

  const ids = dataset.questions.map((q) => q.id);
  assert.deepEqual(
    ids,
    Array.from({ length: 15 }, (_, i) => i + 1),
  );

  const prompts = new Set(dataset.questions.map((q) => q.prompt.trim()));
  assert.equal(prompts.size, 15);

  assert.deepEqual(
    dataset.questions.slice(0, 5).map((q) => q.category),
    ["TWK", "TWK", "TWK", "TWK", "TWK"],
  );
  assert.deepEqual(
    dataset.questions.slice(5, 10).map((q) => q.category),
    ["TIU", "TIU", "TIU", "TIU", "TIU"],
  );
  assert.deepEqual(
    dataset.questions.slice(10, 15).map((q) => q.category),
    ["TKP", "TKP", "TKP", "TKP", "TKP"],
  );
});

test("every question obeys exact option scoring and explanation rules", () => {
  let tkpNonDescendingCount = 0;

  for (const question of dataset.questions) {
    assert.ok(question.subtopic.trim().length > 0, `Q${question.id} subtopic`);
    assert.ok(question.prompt.trim().length > 20, `Q${question.id} prompt`);
    assert.ok(
      question.explanation.trim().length > 20,
      `Q${question.id} explanation`,
    );
    assert.equal(question.options.length, 5, `Q${question.id} options length`);
    assert.deepEqual(
      question.options.map((opt) => opt.label),
      LABELS,
      `Q${question.id} option labels`,
    );

    const uniqueOptionTexts = new Set(
      question.options.map((opt) => opt.text.trim()),
    );
    assert.equal(uniqueOptionTexts.size, 5, `Q${question.id} unique options`);

    for (const opt of question.options) {
      assert.ok(opt.text.trim().length > 0, `Q${question.id}${opt.label} text`);
      assert.ok(opt.why.trim().length > 10, `Q${question.id}${opt.label} why`);
    }

    const scores = question.options.map((opt) => opt.score);
    const sortedDesc = [...scores].sort((a, b) => b - a);

    if (question.category === "TKP") {
      assert.deepEqual(
        sortedDesc,
        [5, 4, 3, 2, 1],
        `Q${question.id} TKP must be exact permutation of 5..1`,
      );
      if (JSON.stringify(scores) !== JSON.stringify([5, 4, 3, 2, 1])) {
        tkpNonDescendingCount += 1;
      }
    } else {
      assert.deepEqual(
        sortedDesc,
        [5, 0, 0, 0, 0],
        `Q${question.id} ${question.category} must have exactly one 5 and four 0s`,
      );
    }
  }

  assert.ok(
    tkpNonDescendingCount >= 4,
    "TKP option scores must not always be in descending order",
  );
});

test("best answer keys are balanced across A-E with no adjacent repeat or repeating cycle", () => {
  const bestLabels = dataset.questions.map((q) => getBestOption(q).label);

  // Overall: each label A-E appears exactly 3 times across 15 questions
  for (const label of LABELS) {
    const count = bestLabels.filter((l) => l === label).length;
    assert.equal(count, 3, `Expected 3 occurrences of ${label}, got ${count}`);
  }

  // Per segment (TWK, TIU, TKP): each label A-E appears exactly once
  for (const start of [0, 5, 10]) {
    const slice = bestLabels.slice(start, start + 5);
    assert.equal(
      new Set(slice).size,
      5,
      `Segment starting at ${start + 1} must cover all 5 letters A-E`,
    );
  }

  // No adjacent duplicates
  for (let i = 1; i < bestLabels.length; i += 1) {
    assert.notEqual(
      bestLabels[i],
      bestLabels[i - 1],
      `Adjacent duplicate key at Q${i} and Q${i + 1}`,
    );
  }

  // No repeating cycle of length 2..5 across the 15 keys
  for (let period = 2; period <= 5; period += 1) {
    let matchesCycle = true;
    for (let i = period; i < bestLabels.length; i += 1) {
      if (bestLabels[i] !== bestLabels[i % period]) {
        matchesCycle = false;
        break;
      }
    }
    assert.equal(
      matchesCycle,
      false,
      `Best answer keys must not follow a repeating cycle of period ${period}`,
    );
  }
});

test("scoreMiniTryout accurately computes actual scores, 110-question projections, and KepmenPANRB 674/2026 thresholds", () => {
  // 1. All unanswered
  const empty = scoreMiniTryout(dataset.questions, {});
  assert.equal(empty.totalActual, 0);
  assert.equal(empty.totalActualMax, 75);
  assert.equal(empty.totalProjected, 0);
  assert.equal(empty.totalProjectedMax, FULL_SKD_TOTAL_MAX);
  assert.equal(empty.answeredCount, 0);
  assert.equal(empty.unansweredCount, 15);
  assert.equal(empty.allThresholdsPassed, false);
  assert.deepEqual(empty.failedSegments, ["TWK", "TIU", "TKP"]);

  // 2. Perfect score
  const perfectAnswers: MiniTryoutAnswers = {};
  for (const q of dataset.questions) {
    perfectAnswers[q.id] = getBestOption(q).label;
  }
  const perfect = scoreMiniTryout(dataset.questions, perfectAnswers);
  assert.equal(perfect.totalActual, 75);
  assert.equal(perfect.segments.TWK.actualScore, 25);
  assert.equal(perfect.segments.TIU.actualScore, 25);
  assert.equal(perfect.segments.TKP.actualScore, 25);
  assert.equal(perfect.segments.TWK.projectedScore, 25 * PROJECTION_MULTIPLIERS.TWK);
  assert.equal(perfect.segments.TIU.projectedScore, 25 * PROJECTION_MULTIPLIERS.TIU);
  assert.equal(perfect.segments.TKP.projectedScore, 25 * PROJECTION_MULTIPLIERS.TKP);
  assert.equal(perfect.segments.TWK.projectedScore, 150);
  assert.equal(perfect.segments.TIU.projectedScore, 175);
  assert.equal(perfect.segments.TKP.projectedScore, 225);
  assert.equal(perfect.totalProjected, 550);
  assert.equal(perfect.allThresholdsPassed, true);
  assert.deepEqual(perfect.failedSegments, []);

  // 3. Mixed boundary case:
  // TWK: 3 correct = 15 -> 15 * 6 = 90 >= 65 (PASS, margin +25)
  // TIU: 2 correct = 10 -> 10 * 7 = 70 < 80 (FAIL, margin -10)
  // TKP: pick score 4 on 4 questions + score 3 on 1 question = 19 -> 19 * 9 = 171 >= 166 (PASS, margin +5)
  const mixedAnswers: MiniTryoutAnswers = {};
  for (const q of dataset.questions.slice(0, 3)) {
    mixedAnswers[q.id] = getBestOption(q).label;
  }
  for (const q of dataset.questions.slice(3, 5)) {
    const wrong = q.options.find((opt) => opt.score === 0)!;
    mixedAnswers[q.id] = wrong.label;
  }
  for (const q of dataset.questions.slice(5, 7)) {
    mixedAnswers[q.id] = getBestOption(q).label;
  }
  for (const q of dataset.questions.slice(7, 10)) {
    const wrong = q.options.find((opt) => opt.score === 0)!;
    mixedAnswers[q.id] = wrong.label;
  }
  for (const q of dataset.questions.slice(10, 14)) {
    const opt4 = q.options.find((opt) => opt.score === 4)!;
    mixedAnswers[q.id] = opt4.label;
  }
  const q15Opt3 = dataset.questions[14].options.find((opt) => opt.score === 3)!;
  mixedAnswers[15] = q15Opt3.label;

  const mixed = scoreMiniTryout(dataset.questions, mixedAnswers);
  assert.equal(mixed.segments.TWK.actualScore, 15);
  assert.equal(mixed.segments.TWK.projectedScore, 90);
  assert.equal(mixed.segments.TWK.threshold, KEPMENPANRB_674_2026_THRESHOLDS.TWK);
  assert.equal(mixed.segments.TWK.margin, 25);
  assert.equal(mixed.segments.TWK.passedThreshold, true);

  assert.equal(mixed.segments.TIU.actualScore, 10);
  assert.equal(mixed.segments.TIU.projectedScore, 70);
  assert.equal(mixed.segments.TIU.threshold, KEPMENPANRB_674_2026_THRESHOLDS.TIU);
  assert.equal(mixed.segments.TIU.margin, -10);
  assert.equal(mixed.segments.TIU.passedThreshold, false);

  assert.equal(mixed.segments.TKP.actualScore, 19);
  assert.equal(mixed.segments.TKP.projectedScore, 171);
  assert.equal(mixed.segments.TKP.threshold, KEPMENPANRB_674_2026_THRESHOLDS.TKP);
  assert.equal(mixed.segments.TKP.margin, 5);
  assert.equal(mixed.segments.TKP.passedThreshold, true);

  assert.equal(mixed.totalActual, 44);
  assert.equal(mixed.totalProjected, 90 + 70 + 171);
  assert.equal(mixed.allThresholdsPassed, false);
  assert.deepEqual(mixed.failedSegments, ["TIU"]);
});

test("formatTimer handles normal, boundary, and negative inputs safely", () => {
  assert.equal(formatTimer(900), "15:00");
  assert.equal(formatTimer(65), "01:05");
  assert.equal(formatTimer(9), "00:09");
  assert.equal(formatTimer(0), "00:00");
  assert.equal(formatTimer(-12), "00:00");
  assert.equal(formatTimer(59.9), "00:59");
});

test("mini-tryout content, metadata, and source files contain zero standalone AI claims", () => {
  const standaloneAiPattern = /\bAI\b/i;
  const filesToInspect = [
    "src/content/mini-tryout.json",
    "src/lib/mini-tryout.ts",
    "src/app/simulasi-gratis/page.tsx",
    "src/app/simulasi-gratis/MiniTryoutClient.tsx",
    "src/app/simulasi-gratis/opengraph-image.tsx",
  ];

  for (const relativePath of filesToInspect) {
    const fullPath = path.resolve(process.cwd(), relativePath);
    const content = readFileSync(fullPath, "utf8");
    assert.equal(
      standaloneAiPattern.test(content),
      false,
      `Found prohibited standalone AI term in ${relativePath}`,
    );
  }
});
