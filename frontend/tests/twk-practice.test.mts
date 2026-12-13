import assert from "node:assert/strict";
import { test } from "node:test";
import sessions from "../src/content/twk-practice.json" with { type: "json" };
import guide from "../src/content/twk-guide.json" with { type: "json" };

test("TWK guide and practice sessions have consistent navigation and comparisons", () => {
  const chapters = new Set(guide.chapters.map((chapter) => chapter.id));
  assert.equal(chapters.size, 12);
  assert.equal(new Set(sessions.map((topic) => topic.id)).size, 6);
  for (const section of guide.sections) {
    assert.equal(
      guide.chapters.filter((chapter) => chapter.section === section.name)
        .length,
      section.topics.length,
    );
  }
  for (const chapter of guide.chapters) {
    assert.equal(chapter.practice.length, 3);
    assert.ok(chapter.practice.every(Boolean));
    assert.ok(
      chapter.examples.some(
        (example) =>
          example.tiers.some((tier) => tier.tone === "best") &&
          example.tiers.some((tier) => tier.tone === "mid"),
      ),
    );
  }
  const prompts = new Set<string>();
  for (const topic of sessions) {
    assert.ok(chapters.has(topic.chapter), topic.id);
    assert.equal(topic.questions.length, 10);
    for (const { prompt, options, answer, near } of topic.questions) {
      assert.ok(prompt.trim() && !prompts.has(prompt), prompt);
      prompts.add(prompt);
      assert.equal(options.length, 5);
      assert.equal(
        new Set(options.map((option) => option.text.trim())).size,
        5,
      );
      assert.ok(
        options.every(({ text, why }) => text.trim() && why.trim()),
        prompt,
      );
      assert.ok(options[answer] && options[near], prompt);
      assert.notEqual(answer, near, prompt);
    }
  }
  assert.equal(prompts.size, 60);
});
