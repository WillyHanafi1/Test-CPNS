import { test } from "node:test";
import assert from "node:assert/strict";
import raw from "../src/features/latihan/bank.json" with { type: "json" };
import type { Answer } from "../src/features/latihan/logic";
const {
  clock,
  challenges,
  exercises,
  solution,
  parseBank,
  generate,
  mark,
  median,
  modes,
  prepare,
  score,
  summarize,
  updateQueue,
} = await import("../src/features/latihan/logic");

const { makeSet, consistency } = await import(
  "../src/features/latihan/prompts"
);
test("missing character and parity have balanced unambiguous answers", () => {
  for (const task of exercises.slice(1)) {
    const batch = challenges(task, "Campuran", 6);
    const answers = batch.map((pair) => solution(task, pair));
    if (task === "Ganjil-genap") {
      assert.equal(answers.filter((v) => !v).length, 6);
      batch.forEach(({ first }, i) =>
        assert.equal(
          answers[i],
          first
            .split("+")
            .map(Number)
            .reduce((a, b) => a + b) % 2,
        ),
      );
    } else {
      assert.deepEqual(answers.sort(), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
      for (const { first, second } of batch) {
        assert.equal(first, batch[0].first);
        assert.equal(new Set(first).size, 5);
        assert.equal(new Set(second).size, 4);
        assert.equal([...first].filter((ch) => !second.includes(ch)).length, 1);
      }
    }
  }
});
test("paired checks compare content and exclude unanswered repeats", () => {
  for (const n of [8, 16, 24])
    for (const likert of [false, true]) {
      const prompts = makeSet(likert, n);
      assert.equal(prompts.length, n * 1.25);
      const responses = prompts.map((p) => ({
        ...p,
        ms: 400,
        value: p.order[0],
      }));
      const checks = consistency(responses);
      assert.equal(checks.length, n / 4);
      assert.ok(checks.every((c) => (c.first === c.again) === likert));
      assert.equal(consistency(responses.slice(0, -1)).length, n / 4 - 1);
      assert.equal(
        consistency(
          responses.map((r, i) => (i === n ? { ...r, value: null } : r)),
        ).length,
        n / 4 - 1,
      );
    }
});
test("import validates fields, duplicates and preserves answer after shuffle", () => {
  const q = {
    topic: "topik",
    prompt: "contoh",
    options: ["aa", "bb", "cc", "dd", "ee"],
    answer: "D",
    why: "alasan",
  };
  const [item] = parseBank(JSON.stringify([q]));
  assert.equal(item.options[0], "dd");
  assert.throws(() => parseBank("[]"));
  assert.throws(() => parseBank(JSON.stringify([q, q])));
  for (const invalid of [
    { answer: "Z" },
    { prompt: " " },
    { options: ["aa", "aa", "cc", "dd", "ee"] },
    { options: [1, 2, 3, 4, 5] },
    { why: null },
  ])
    assert.throws(() => parseBank(JSON.stringify([{ ...q, ...invalid }])));
});

const data = raw.flatMap((group, t) =>
  group.map((row, i) => ({
    id: t * 25 + i,
    topic: String(t),
    prompt: row[0],
    options: row.slice(1, 6),
    why: row[6],
  })),
);
test("kecermatan: posisi beda seimbang, tepat satu karakter berubah", () => {
  for (const mode of modes)
    for (const size of [4, 6, 8]) {
      const pairs = generate(mode, size);
      const changed: number[] = [];
      for (const { first, second } of pairs) {
        assert.equal(first.length, size);
        assert.equal(second.length, size);
        if (mode !== "Campuran")
          assert.match(first + second, mode === "Huruf" ? /^[A-Z]+$/ : /^\d+$/);
        const diff = [...first].flatMap((v, i) => (second[i] === v ? [] : [i]));
        assert.ok(diff.length <= 1);
        changed.push(...diff);
      }
      assert.equal(pairs.length, 2 * size);
      assert.deepEqual(
        changed.sort(),
        Array.from({ length: size }, (_, i) => i),
      );
    }
});
test("interval: nol respons, lewati, median dan laju per menit", () => {
  assert.equal(median([]), null);
  assert.equal(median([19, 3, 7, 1]), 5);
  const x = summarize([{ right: 96, wrong: 4, skip: 2, ms: [] }], 120);
  assert.equal(x.rate, 48);
  assert.equal(x.accuracy, 96);
  assert.equal(x.skip, 2);
  const empty = { right: 0, wrong: 0, skip: 2, ms: [] };
  assert.equal(summarize([empty], 20).accuracy, null);
  assert.equal(summarize([empty], 20).change, null);
  assert.ok(
    Math.abs(
      summarize(
        [
          { ...empty, right: 50 },
          { ...empty, right: 42 },
        ],
        60,
      ).change! + 16,
    ) < 1e-6,
  );
  assert.equal(clock(5400), "90:00");
  assert.equal(clock(-1), "00:00");
});
test("bank kasus PTK unik, lima opsi berbeda dan ada pembahasan", () => {
  assert.deepEqual(
    raw.map((a) => a.length),
    [25, 25, 25, 25],
  );
  assert.equal(new Set(data.map((q) => q.prompt)).size, 100);
  for (const q of data) {
    assert.equal(new Set(q.options).size, 5);
    assert.ok(q.why.length > 35 && q.options.every((o) => o.trim().length));
  }
  assert.ok(
    data.filter((q) =>
      q.options.slice(1).every((v) => v.length < q.options[0].length),
    ).length < 30,
  );
});
test("hitung ulang kunci kasus kuantitatif", () => {
  const keys: Record<number, number> = {
    3: 75 - 60 - (58 - 50),
    4: Math.round((130 / 150) * 1000) / 10,
    8: (5 + 6) / 2,
    10: 80 * 0.6 + 95 * 0.4,
    14: (72 / 80) * 100,
    18: 300 / 240,
    22: 60000000 / 15000,
    25: 25 - 24,
    37: 8 - Math.max(3, 4) - 2,
    40: Math.round((40 / 55) * 1000) / 10,
    56: 0.9 * 240 - 192,
    62: 40 + 3 * (75 - 62),
    66: Math.ceil(145 / 32),
    75: 400 * 0.3 * 0.75,
    81: 30 * 24 * 60 * 0.001,
    90: 100 - 240 / 200,
    95: 1040 * 1.25 - 1200,
    99: 40 * 0.25 * 2,
  };
  for (const [id, num] of Object.entries(keys)) {
    const value = data[+id - 1].options[0]
      .replace("Rp", "")
      .replace(".", "")
      .replace(",", ".");
    assert.equal(parseFloat(value), num, id);
  }
});
test("diagnosis dan simulasi: sebaran topik dan kunci walau satu bidang sudah habis", () => {
  const seen = new Set(data.slice(0, 25).map((q) => q.id));
  for (const n of [12, 20, 80, 100]) {
    const rows = prepare(data, n, seen);
    assert.equal(new Set(rows.map((r) => r.id)).size, n);
    for (let t = 0; t < 4; t++)
      assert.equal(
        rows.filter((r) => Math.floor(r.id / 25) === t).length,
        n / 4,
      );
    for (let pos = 0; pos < 5; pos++)
      assert.ok(
        Math.abs(rows.filter((r) => r.order[pos] === 0).length - n / 5) < 1,
      );
    for (const row of rows)
      assert.deepEqual([...row.order].sort(), [0, 1, 2, 3, 4]);
    const correct = rows.map((r) => ({ ...r, picks: [0] }));
    assert.equal(score(correct).points, n * 5);
  }
  const fresh = prepare(data.slice(0, 25), 10, new Set([0, 1, 2, 3]));
  assert.ok(fresh.every((r) => r.id > 3));
});
const answer = (
  id: number,
  picks: number[],
  ms = 21000,
  flag = false,
): Answer => ({ id, order: [0, 1, 2, 3, 4], picks, ms, flag });
test("rekonsiliasi, kategori D dan neto revisi", () => {
  const rows = [
    answer(0, [0, 2, 0]),
    answer(1, [0, 2]),
    answer(2, [3, 0]),
    answer(3, []),
    answer(4, [3, 0, 2]),
  ];
  assert.deepEqual(score(rows), {
    right: 2,
    wrong: 2,
    blank: 1,
    improved: 1,
    worsened: 1,
    points: 10,
    net: 0,
  });
  assert.deepEqual(
    rows.map((r) => mark(r, 54)),
    ["Benar", "D · Revisi", "Benar", "Kosong", "D · Revisi"],
  );
  assert.match(mark(answer(0, [3]), 54), /^A/);
  assert.match(mark(answer(0, [3], 20000), 54), /^C/);
  assert.match(mark(answer(0, [0], 54001), 54), /^B/);
});
test("ulang berjarak tidak maju sebelum jatuh tempo, benar tapi ragu tetap diantrekan", () => {
  const day = 86400000;
  let q = updateQueue(
    {},
    [answer(0, [0], 100, true), answer(1, []), answer(2, [4])],
    0,
  );
  assert.equal(Object.keys(q).length, 3);
  const pass = [answer(0, [0])];
  q = updateQueue(q, pass, day - 1);
  assert.equal(q[0].step, 0);
  for (const d of [1, 3, 9, 21]) {
    assert.equal(q[0].due, d * day);
    q = updateQueue(q, pass, d * day);
  }
  assert.equal(q[0], undefined);
});
