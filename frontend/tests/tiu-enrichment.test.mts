import assert from "node:assert/strict";
import { test } from "node:test";
import sessions from "../src/content/tiu-practice.json" with { type: "json" };

const range = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);

test("Kecukupan data mempertahankan target yang sama untuk setiap kombinasi fakta", () => {
  const session = sessions.find((s) => s.id === "kecukupan-data")!;
  const outcomes = [
    "Pernyataan (1) saja cukup",
    "Pernyataan (2) saja cukup",
    "Keduanya bersama-sama cukup",
    "Masing-masing pernyataan saja sudah cukup",
    "Kedua pernyataan bersama-sama masih belum cukup",
  ];
  const seen = new Set<number>();
  // Enumerasi contoh tandingan pada domain kecil, dengan satuan ribuan untuk laba.
  function check(i: number, cases: [boolean, boolean, number][]) {
    const answers = [1, 2, 3].map(
      (mask) =>
        new Set(
          cases
            .filter(([a, b]) => (!(mask & 1) || a) && (!(mask & 2) || b))
            .map(([, , value]) => value),
        ),
    );
    assert.ok(
      answers.every((set) => set.size > 0),
      "Premis bertentangan",
    );
    const [a, b, both] = answers.map((set) => set.size === 1);
    const expected = a ? (b ? 3 : 0) : b ? 1 : both ? 2 : 4;
    const q = session.questions[i];
    assert.ok(
      q.options[q.answer].text.startsWith(outcomes[expected]),
      q.prompt,
    );
    seen.add(expected);
  }
  check(
    0,
    range(10).flatMap((m) =>
      range(13)
        .filter((s) => s > m && m > 0)
        .map((s): [boolean, boolean, number] => [
          4 * s === 5 * m,
          m + s === 9,
          (s - m) * 100,
        ]),
    ),
  );
  check(
    1,
    range(52).map((a) => [
      a >= 2 * (52 - a),
      Math.abs(2 * a - 52) === 20,
      Number(a > 30),
    ]),
  );
  check(
    2,
    range(32).flatMap((x) =>
      range(x)
        .filter((y) => y > 0 && x > y)
        .map((y): [boolean, boolean, number] => [
          2 * (x + y) === 64,
          x + y === 32,
          x * y,
        ]),
    ),
  );
  check(
    3,
    range(40).map((n) => [(40 - n) * 100 === 15 * 40, n - (40 - n) === 28, n]),
  );
  check(
    4,
    range(30)
      .slice(1)
      .flatMap((rate) =>
        range(30)
          .slice(1)
          .map((t): [boolean, boolean, number] => [
            450 - rate * t === 180,
            rate * 8 === 120,
            450 / rate,
          ]),
      ),
  );
  const cases: [boolean, boolean, number][] = [];
  for (const p of range(20))
    for (const q of range(20))
      for (const r of range(20)) {
        cases.push([
          p === q + 7,
          q === r - 4,
          [p, q, r].indexOf(Math.max(p, q, r)),
        ]);
      }
  check(5, cases);
  assert.equal(seen.size, 5);
});

test("Optimasi belanja memiliki satu kombinasi terbaik setelah ongkir, stok, dan diskon", () => {
  const session = sessions.find((s) => s.id === "optimasi-belanja")!;
  const feasible: number[][] = [[], [], [], []];
  // Lebih dari 8 pak sejenis sudah melebihi kebutuhan atau anggaran.
  for (const x of range(9))
    for (const y of range(9)) {
      if (8 * x + 13 * y >= 47 && y <= 3)
        feasible[0].push(29000 * x + 44000 * y);
      if (6 * x + 10 * y >= 36)
        feasible[1].push(
          21000 * x + 32000 * y + (x ? 6000 : 0) + (y ? 12000 : 0),
        );
      if (x && y && 23 * x + 35 * y <= 150) feasible[2].push(7 * x + 11 * y);
      if (5 * x + 9 * y >= 38 && y <= 4)
        feasible[3].push(19000 * x + (y >= 3 ? 27000 : 33000) * y);
    }
  for (const [i, values] of feasible.entries()) {
    const best = i === 2 ? Math.max(...values) : Math.min(...values);
    assert.equal(values.filter((v) => v === best).length, 1);
    const q = session.questions[i];
    assert.equal(
      Number(q.options[q.answer].text.replace(/\D/g, "")),
      best,
      q.prompt,
    );
  }
});

test("Hasil pengayaan dan sprint tetap benar sesudah penataan opsi", () => {
  const pick = (id: string) =>
    sessions
      .find((s) => s.id === id)!
      .questions.map((q) => q.options[q.answer].text);
  const labels = sessions
    .find((s) => s.id === "kecukupan-data")!
    .questions[0].options.map((o) => o.text);
  const data = [...pick("data-angka"), ...pick("data-batas")];
  assert.deepEqual(
    data.map((text) => labels.indexOf(text)),
    [4, 2, 0, 3, 1, 2, 2, 0, 4, 3, 1, 2, 2, 1],
  );
  const prices = [551, 220, 180, 643, 70, 16];
  const results: number[][] = prices.map(() => []);
  for (const a of range(9))
    for (const b of range(5)) {
      if (a <= 8 && b <= 3 && 11 * a + 19 * b >= 79)
        results[0].push(82 * a + 129 * b);
      if (a <= 7 && b <= 4 && 9 * a + 16 * b >= 62)
        results[1].push(33 * a + 55 * b + (a * b ? 8 : 0));
      if (6 * a + 11 * b >= 53)
        results[2].push(24 * a + (b >= 3 ? 36 : 44) * b);
      if (a <= 5 && b <= 3 && 18 * a + 27 * b >= 95)
        results[3].push(121 * a + 174 * b);
      if (a <= 4 && b <= 4 && 34 * a + 52 * b <= 241)
        results[4].push(10 * a + 15 * b);
      if (a <= 7 && b <= 3 && 7 * a + 12 * b >= 50 && 30 * a + 48 * b <= 220)
        results[5].push(220 - 30 * a - 48 * b);
    }
  assert.deepEqual(
    results.map((v, i) => (i < 4 ? Math.min(...v) : Math.max(...v))),
    prices,
  );
  assert.deepEqual(
    pick("optimasi-kuota"),
    prices.map((v, i) => (i === 4 ? v + " pensil" : "Rp" + v + ".000")),
  );
  assert.deepEqual(pick("hitung-cepat"), [
    "Rp216.000",
    "Rp288.000",
    "99",
    "75",
    "24% dari 150",
    "16% dari 350",
    "540",
    "700",
    "440",
    "1023",
  ]);
});
