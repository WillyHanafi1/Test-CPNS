import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import tiuSessions from "../src/content/tiu-practice.json" with { type: "json" };
import tiuGuide from "../src/content/tiu-guide.json" with { type: "json" };
import tkpSessions from "../src/content/tkp-practice.json" with { type: "json" };
import tkpGuide from "../src/content/tkp-guide.json" with { type: "json" };

const STANDALONE_AI = /\bAI\b/i;

test("TIU practice sessions have 11 sessions, 70 valid questions, balanced answers, and valid chapters", () => {
  const chapters = new Set(tiuGuide.chapters.map((chapter) => chapter.id));
  assert.equal(tiuSessions.length, 11);
  assert.equal(new Set(tiuSessions.map((topic) => topic.id)).size, 11);

  const prompts = new Set<string>();
  const answerCounts = new Map<number, number>();

  for (const topic of tiuSessions) {
    assert.ok(topic.name.trim(), topic.id);
    assert.ok(topic.description.trim(), topic.id);
    assert.ok(chapters.has(topic.chapter), `Invalid TIU chapter: ${topic.chapter}`);
    const sizes = new Map([
      ["optimasi-belanja", 4],
      ["data-angka", 7],
      ["data-batas", 7],
      ["hitung-cepat", 10],
    ]);
    assert.equal(topic.questions.length, sizes.get(topic.id) ?? 6, topic.id);

    for (const question of topic.questions) {
      const { prompt, options, answer, near, trick } = question;
      assert.ok(prompt.trim() && !prompts.has(prompt), prompt);
      prompts.add(prompt);
      assert.equal(options.length, 5, prompt);
      assert.equal(
        new Set(options.map((option) => option.text.trim())).size,
        5,
        prompt,
      );
      assert.ok(
        options.every(({ text, why }) => text.trim() && why.trim()),
        prompt,
      );
      assert.ok(
        Number.isInteger(answer) && answer >= 0 && answer < 5,
        prompt,
      );
      assert.ok(Number.isInteger(near) && near >= 0 && near < 5, prompt);
      assert.notEqual(answer, near, prompt);
      assert.ok(trick.trim(), prompt);

      answerCounts.set(answer, (answerCounts.get(answer) ?? 0) + 1);
    }
  }

  assert.equal(prompts.size, 70);
  for (let i = 0; i < 5; i++) {
    assert.equal(
      answerCounts.get(i),
      14,
      `Expected 14 TIU answers at index ${i}, got ${answerCounts.get(i)}`,
    );
  }
});

test("TKP practice sessions have 6 official domains, 30 valid questions, exact 1-5 scores, and valid chapters", () => {
  const chapters = new Set(tkpGuide.chapters.map((chapter) => chapter.id));
  assert.equal(tkpSessions.length, 6);
  assert.equal(new Set(tkpSessions.map((topic) => topic.id)).size, 6);

  const prompts = new Set<string>();
  const bestCounts = new Map<number, number>();

  for (const topic of tkpSessions) {
    assert.ok(topic.name.trim(), topic.id);
    assert.ok(topic.description.trim(), topic.id);
    assert.ok(chapters.has(topic.chapter), `Invalid TKP chapter: ${topic.chapter}`);
    assert.equal(topic.questions.length, 5, topic.id);

    for (const question of topic.questions) {
      const { prompt, options } = question;
      assert.ok(prompt.trim() && !prompts.has(prompt), prompt);
      prompts.add(prompt);
      assert.equal(options.length, 5, prompt);
      assert.equal(
        new Set(options.map((option) => option.text.trim())).size,
        5,
        prompt,
      );
      assert.ok(
        options.every(({ text, why }) => text.trim() && why.trim()),
        prompt,
      );

      const scores = options.map((option) => option.score);
      assert.deepEqual(
        [...scores].sort((a, b) => a - b),
        [1, 2, 3, 4, 5],
        prompt,
      );

      const bestIdx = scores.indexOf(5);
      bestCounts.set(bestIdx, (bestCounts.get(bestIdx) ?? 0) + 1);
    }
  }

  assert.equal(prompts.size, 30);
  for (let i = 0; i < 5; i++) {
    assert.equal(
      bestCounts.get(i),
      6,
      `Expected 6 TKP score-5 options at index ${i}, got ${bestCounts.get(i)}`,
    );
  }
});

test("TIU and TKP practice content and pages contain zero standalone AI wording", () => {
  const filesToCheck = [
    "src/content/tiu-practice.json",
    "src/content/tkp-practice.json",
    "src/app/panduan/latihan-tiu/TiuPractice.tsx",
    "src/app/panduan/latihan-tiu/page.tsx",
    "src/app/panduan/latihan-tiu/opengraph-image.tsx",
    "src/app/panduan/latihan-tkp/TkpPractice.tsx",
    "src/app/panduan/latihan-tkp/page.tsx",
    "src/app/panduan/latihan-tkp/opengraph-image.tsx",
  ];

  for (const relPath of filesToCheck) {
    const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
    assert.equal(
      STANDALONE_AI.test(content),
      false,
      `Found standalone AI word in ${relPath}`,
    );
  }
});
