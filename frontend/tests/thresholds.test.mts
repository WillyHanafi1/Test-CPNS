import assert from "node:assert/strict";
import test from "node:test";

const { compare, difference, isProfile, metrics } = await import(
  "../src/features/exam/thresholds"
);
const row = {
  score_twk: 65,
  score_tiu: 80,
  score_tkp: 166,
  total_score: 311,
  passing_grades: { TWK: 70, TIU: 75, TKP: 165 },
};

test("each package preserves its own historical grading rule, including a zero margin", () => {
  assert.deepEqual(difference(row, "package", "TWK"), {
    score: 65,
    threshold: 70,
    margin: -5,
    metric: "TWK",
  });
  assert.equal(compare(row, "package")?.met, false);
  assert.equal(compare(row, "general-2026")?.met, true);
  assert.equal(difference(row, "general-2026", "TWK")?.margin, 0);
  assert.equal(compare({ ...row, passing_grades: null }, "package"), null);
  assert.equal(
    compare({ ...row, passing_grades: { TIU: 75 } }, "package"),
    null,
  );
  assert.equal(
    compare(
      { ...row, score_twk: 60, score_tkp: 205, total_score: 345 },
      "general-2026",
    )?.met,
    false,
  );
});

test("special rules require both cumulative and TIU thresholds, including exact boundaries", () => {
  assert.deepEqual(metrics("311-85-2026"), ["Total", "TIU"]);
  assert.equal(compare(row, "311-85-2026")?.met, false);
  assert.equal(
    compare({ ...row, score_twk: 60, score_tiu: 85 }, "311-85-2026")?.met,
    true,
  );
  assert.equal(
    compare(
      {
        ...row,
        score_twk: 60,
        score_tiu: 85,
        score_tkp: 165,
        total_score: 310,
      },
      "311-85-2026",
    )?.met,
    false,
  );
  const second = { ...row, score_twk: 60, score_tiu: 60, total_score: 286 };
  assert.equal(compare(second, "286-60-2026")?.met, true);
  assert.equal(
    compare({ ...second, score_tkp: 165, total_score: 285 }, "286-60-2026")
      ?.met,
    false,
  );
  assert.equal(
    compare({ ...second, score_tiu: 55, score_tkp: 171 }, "286-60-2026")?.met,
    false,
  );
  assert.equal(
    compare({ ...row, passing_grades: null }, "286-60-2026")?.met,
    true,
  );
});

test("an unknown rule or a relative cutoff cannot yield a personal prediction", () => {
  assert.deepEqual(metrics("relative-2026"), []);
  assert.equal(compare(row, "relative-2026"), null);
  assert.equal(isProfile("311-85-2026"), true);
  for (const invalid of [
    "__proto__",
    "toString",
    "unknown",
    "",
    "custom",
    {},
    null,
  ])
    assert.equal(isProfile(invalid), false);
});
