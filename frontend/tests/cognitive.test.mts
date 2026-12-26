import { test } from "node:test";
import assert from "node:assert/strict";
import type {
  Session,
  Recall,
  Decision,
} from "../src/features/latihan/cognitive";
const {
  chain,
  units,
  pattern,
  nextLength,
  matching,
  exact,
  recallSummary,
  defaults,
  plan,
  comparable,
  followUp,
  device,
  decisions,
  side,
  schedule,
  conflict,
  sumSummary,
} = await import("../src/features/latihan/cognitive");
test("penjumlahan bergeser dan memakai satuan termasuk nol", () => {
  const digits = chain(500);
  assert.equal(digits.length, 500);
  digits.forEach((v, i) => {
    assert.ok(v >= 1 && v <= 9);
    assert.notEqual(v, digits[i - 1]);
  });
  for (let a = 1; a < 10; a++)
    for (let b = 1; b < 10; b++)
      assert.equal(units(a, b), Number(String(a + b).at(-1)));
});
test("batas interval, terlewat, carry, dan tenggat akhir", () => {
  const r = sumSummary(
    [
      { a: 7, b: 3, at: 19999, pick: 0, ms: 375 },
      { a: 3, b: 4, at: 20000, pick: 6, ms: 240 },
      { a: 4, b: 9, at: 40000, pick: null, ms: 400 },
      { a: 9, b: 1, at: 60000, pick: 0, ms: 150 },
    ],
    3,
    20,
  );
  assert.deepEqual(
    r.intervals.map((v) => [v.right, v.wrong, v.skip]),
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  );
  assert.deepEqual(r.carry, [
    { right: 0, wrong: 1 },
    { right: 1, wrong: 0 },
  ]);
  assert.equal(r.accuracy, 50);
  assert.equal(r.medianMs, 307.5);
  assert.equal(r.mistakes.length, 1);
  assert.equal(sumSummary([], 3, 20).accuracy, null);
});
const ok: Recall = {
  target: [1, 3, 5],
  pick: [1, 3, 5],
  timeout: false,
  ms: 1200,
};
const swap = { ...ok, pick: [5, 3, 1] };
const timeout = { ...ok, pick: [1, 3], timeout: true };
test("memori memakai posisi tepat dan membedakan jawaban parsial", () => {
  for (let i = 2; i <= 9; i++) {
    const cells = pattern(i);
    assert.equal(new Set(cells).size, i);
    assert.ok(cells.every((v) => v >= 1 && v <= 9));
  }
  assert.ok(exact(ok));
  assert.equal(exact(swap), false);
  assert.equal(matching(swap), 1);
  assert.equal(matching(timeout), 2);
  assert.deepEqual(recallSummary([ok, swap, timeout]), {
    right: 1,
    best: 3,
    positions: (100 * 6) / 9,
    timeouts: 1,
    medianMs: 1200,
  });
});
test("adaptasi dua tepat satu salah dengan batas dan mode tetap", () => {
  assert.equal(nextLength([ok], defaults), 3);
  assert.equal(nextLength([ok, ok, ok], defaults), 4);
  assert.equal(nextLength([ok, swap, ok], defaults), 2);
  assert.equal(nextLength([ok, ok, swap, ok, ok], defaults), 4);
  assert.equal(nextLength(Array(20).fill(ok), defaults), 9);
  assert.equal(nextLength(Array(20).fill(timeout), defaults), 2);
  assert.equal(nextLength([swap, swap], { ...defaults, adaptive: false }), 3);
});
test("setiap blok campuran seimbang untuk 16 kombinasi aturan, transisi, sisi dan konflik", () => {
  for (let rep = 0; rep < 100; rep++) {
    const items = schedule(5, "mixed");
    assert.equal(items.length, 81);
    for (let i = 1; i < items.length; i += 16) {
      const combinations = new Set<string>();
      for (let k = i; k < i + 16; k++) {
        const { rule, digit } = items[k];
        assert.notEqual(digit, 5);
        assert.notEqual(digit, items[k - 1].digit);
        assert.equal(
          side(rule, digit),
          rule === "parity"
            ? Number([2, 4, 6, 8].includes(digit))
            : Number(digit >= 6),
        );
        assert.equal(conflict(digit), [2, 4, 7, 9].includes(digit));
        combinations.add(
          [
            rule,
            rule === items[k - 1].rule,
            conflict(digit),
            side(rule, digit),
          ].join("-"),
        );
      }
      assert.equal(combinations.size, 16);
    }
  }
  assert.ok(schedule(1, "size").every((r) => r.rule === "size"));
  assert.ok(schedule(1, "parity").every((r) => r.rule === "parity"));
});
test("biaya pergantian mengecualikan awal, salah dan respons setelah salah", () => {
  const items = schedule(1, "mixed");
  const rows: Decision[] = items.map(({ rule, digit }, i) => ({
    rule,
    digit,
    pick: side(rule, digit),
    ms: i === 0 ? 1500 : items[i - 1].rule === rule ? 500 : 720,
  }));
  const d = decisions(rows);
  assert.equal(d.change.n, 8);
  assert.equal(d.repeat.n, 8);
  assert.equal(d.all.timed, 16);
  assert.equal(d.cost, 220);
  rows[1].pick = null;
  rows[5].pick = 1 - rows[5].pick!;
  const failed = decisions(rows);
  assert.equal(failed.timeouts, 1);
  assert.equal(failed.all.right, 15);
  assert.equal(failed.all.timed, 12);
  assert.equal(decisions(rows.slice(0, 8)).cost, null);
});
test("urutan simulasi dan riwayat dibatasi ke sesi yang sebanding", () => {
  assert.deepEqual(plan("battery", defaults), [
    "visual",
    "sum",
    "memory",
    "rule",
  ]);
  assert.deepEqual(plan("battery", { ...defaults, reversed: true }), [
    "rule",
    "memory",
    "sum",
    "visual",
  ]);
  assert.deepEqual(plan("memory", defaults), ["memory"]);
  assert.equal(device("Tombol", "Klik / sentuh"), "Gabungan");
  const r: Session = {
    mode: "memory",
    at: 200,
    elapsed: 1,
    settings: defaults,
    interrupted: false,
    parts: [{ task: "memory", input: "Tombol", data: [ok] }],
  };
  const older = { ...r, at: 100 };
  assert.deepEqual(
    comparable(r, [
      r,
      { ...older, parts: [{ task: "memory", input: "Gabungan", data: [ok] }] },
      { ...older, interrupted: true },
      { ...older, settings: { ...defaults, pace: 500 } },
      older,
    ]),
    [older],
  );
});
test("satu fokus tindak lanjut sesuai jenis kesalahan", () => {
  assert.equal(
    followUp([{ task: "memory", input: "Tombol", data: [ok, swap] }])?.task,
    "memory",
  );
  assert.equal(
    followUp([{ task: "memory", input: "Tombol", data: [ok] }]),
    null,
  );
  assert.equal(
    followUp([
      {
        task: "rule",
        input: "Tombol",
        data: [{ digit: 6, rule: "parity", pick: null, ms: 3000 }],
      },
      { task: "memory", input: "Tombol", data: [swap] },
    ])?.task,
    "rule",
  );
});
