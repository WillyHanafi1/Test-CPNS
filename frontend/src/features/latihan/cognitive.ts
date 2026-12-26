import { median, shuffle, emptyBin, summarize } from "./logic";
import type { Result as VisualResult } from "./Visual";

export const titles = {
  sum: "Penjumlahan beruntun",
  memory: "Memori visual",
  rule: "Pergantian aturan respons",
  visual: "Kecermatan digital",
  battery: "Simulasi psikotes",
};
export type Mode = Exclude<keyof typeof titles, "visual">;
export type Task = Exclude<keyof typeof titles, "battery">;
export const sets = [
  { name: "Ringkas", minutes: 1, rounds: 4, blocks: 1 },
  { name: "Standar", minutes: 5, rounds: 8, blocks: 3 },
  { name: "Ketahanan", minutes: 10, rounds: 12, blocks: 5 },
];
export type Rule = "parity" | "size";
export type Settings = {
  profile: number;
  backward: boolean;
  numbered: boolean;
  adaptive: boolean;
  length: number;
  pace: number;
  recallSeconds: number;
  rule: Rule | "mixed";
  deadline: number;
  reversed: boolean;
};
export const defaults: Settings = {
  profile: 1,
  backward: false,
  numbered: true,
  adaptive: true,
  length: 3,
  pace: 800,
  recallSeconds: 15,
  rule: "mixed",
  deadline: 3000,
  reversed: false,
};
export function plan(mode: Mode, settings: Settings): Task[] {
  if (mode !== "battery") return [mode];
  const list: Task[] = ["visual", "sum", "memory", "rule"];
  return settings.reversed ? list.reverse() : list;
}
export type Input = "Tombol" | "Klik / sentuh" | "Gabungan" | "—";
export function device(old: Input, next: Input): Input {
  return next === "—" ? old : old === "—" || old === next ? next : "Gabungan";
}
export const percent = (n: number, all: number) =>
  all ? (100 * n) / all : null;

// Each new pair shares its first operand with the previous pair.
export function chain(n: number, first = 1 + Math.floor(Math.random() * 9)) {
  const digits = [first];
  while (digits.length < n) {
    const pool = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    if (pool[0] === digits.at(-1)) [pool[0], pool[1]] = [pool[1], pool[0]];
    digits.push(...pool);
  }
  return digits.slice(0, n);
}
export const units = (a: number, b: number) => (a + b) % 10;
export type SumTrial = {
  a: number;
  b: number;
  pick: number | null;
  at: number;
  ms: number;
};
export function sumSummary(rows: SumTrial[], count: number, sec: number) {
  const bins = Array.from({ length: count }, emptyBin);
  const carry = [
    { right: 0, wrong: 0 },
    { right: 0, wrong: 0 },
  ];
  const mistakes: SumTrial[] = [];
  for (const row of rows) {
    const bin = bins[Math.floor(row.at / (sec * 1000))];
    if (!bin) continue;
    if (row.pick === null) {
      bin.skip++;
      continue;
    }
    const outcome = row.pick === units(row.a, row.b) ? "right" : "wrong";
    if (outcome === "wrong" && mistakes.length < 12) mistakes.push(row);
    carry[Number(row.a + row.b >= 10)][outcome]++;
    bin[outcome]++;
    bin.ms.push(row.ms);
  }
  return {
    ...summarize(bins, sec),
    intervals: bins.map((b) => summarize([b], sec)),
    carry,
    mistakes,
  };
}

export const locations = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export function pattern(n: number) {
  return shuffle(locations).slice(0, n);
}
export type Recall = {
  target: number[];
  pick: number[];
  ms: number;
  timeout: boolean;
};
export function matching(row: Recall) {
  return row.target.filter((cell, i) => row.pick[i] === cell).length;
}
export function exact(row: Recall) {
  return (
    !row.timeout &&
    matching(row) === row.target.length &&
    row.pick.length === row.target.length
  );
}
export function nextLength(rows: Recall[], s: Settings) {
  if (!s.adaptive) return s.length;
  // Count non-overlapping pairs, including at the ceiling.
  let n = s.length,
    win = false;
  for (const r of rows) {
    if (!exact(r)) {
      n = Math.max(2, n - 1);
      win = false;
    } else if (win) {
      n = Math.min(9, n + 1);
      win = false;
    } else win = true;
  }
  return n;
}
export function recallSummary(rows: Recall[]) {
  const right = rows.filter(exact);
  return {
    right: right.length,
    best: right.length ? Math.max(...right.map((r) => r.target.length)) : null,
    positions: percent(
      rows.reduce((n, r) => n + matching(r), 0),
      rows.reduce((n, r) => n + r.target.length, 0),
    ),
    timeouts: rows.filter((r) => r.timeout).length,
    medianMs: median(right.map((r) => r.ms)),
  };
}
export const ruleLabels = {
  parity: ["Ganjil", "Genap"],
  size: ["Di bawah 5", "Di atas 5"],
};
export const cue = {
  parity: "Ganjil atau genap?",
  size: "Bandingkan dengan 5",
};
export const side = (r: Rule, digit: number) =>
  r === "parity" ? Number(digit % 2 === 0) : Number(digit > 5);
export const conflict = (d: number) => side("parity", d) !== side("size", d);
export type Cue = { rule: Rule; digit: number };
export type Decision = Cue & { pick: number | null; ms: number };
const digits = [1, 2, 3, 4, 6, 7, 8, 9];
const other = (r: Rule) => (r === "parity" ? "size" : "parity");
export function schedule(blocks: number, kind: Settings["rule"]): Cue[] {
  let active: Rule =
    kind === "mixed" ? shuffle<Rule>(["parity", "size"])[0] : kind;
  const result: Cue[] = [{ rule: active, digit: shuffle(digits)[0] }];
  for (let i = 0; i < blocks; i++) {
    // Four runs of each rule, with exactly four repeat transitions per rule.
    const repeats = { parity: [0, 0, 0, 0], size: [0, 0, 0, 0] };
    for (const values of Object.values(repeats)) {
      for (let j = 0; j < 4; j++) values[Math.floor(Math.random() * 4)]++;
    }
    const conditions = new Map<string, number[]>();
    function append(rule: Rule) {
      const last = result[result.length - 1];
      const key = rule + String(rule !== last.rule);
      // Per transition, balance left/right and compatible/conflicting responses.
      const bag = conditions.get(key) ?? shuffle([0, 1, 2, 3]);
      const target = bag.pop()!;
      if (bag.length) conditions.set(key, bag);
      else conditions.delete(key);
      const choices = digits.filter(
        (d) =>
          d !== last.digit &&
          2 * side(rule, d) + Number(conflict(d)) === target,
      );
      result.push({ rule, digit: shuffle(choices)[0] });
    }
    if (kind === "mixed") {
      // Randomly split the boundary run so a block need not end in a switch.
      const offset = Math.floor(Math.random() * (repeats[active][0] + 1));
      repeats[active][0] -= offset;
      for (let j = 0; j < 8; j++) {
        for (let k = 0; k < repeats[active][Math.floor(j / 2)]; k++)
          append(active);
        active = other(active);
        append(active);
      }
      for (let k = 0; k < offset; k++) append(active);
    } else for (let j = 0; j < 16; j++) append(kind);
  }
  return result;
}
export const correct = (r: Decision) => side(r.rule, r.digit) === r.pick;
export function decisions(rows: Decision[]) {
  const items = rows.map((r, i) => ({ r, prev: rows[i - 1] }));
  function group(subset: typeof items) {
    const right = subset.filter(({ r }) => correct(r));
    const timed = right.filter(({ prev }) => prev && correct(prev));
    return {
      n: subset.length,
      right: right.length,
      accuracy: percent(right.length, subset.length),
      timed: timed.length,
      rt: median(timed.map(({ r }) => r.ms)),
    };
  }
  const repeat = group(
    items.filter(({ r, prev }) => prev && r.rule === prev.rule),
  );
  const change = group(
    items.filter(({ r, prev }) => prev && r.rule !== prev.rule),
  );
  return {
    all: group(items),
    repeat,
    change,
    conflict: group(items.filter(({ r }) => conflict(r.digit))),
    agree: group(items.filter(({ r }) => !conflict(r.digit))),
    parity: group(items.filter(({ r }) => r.rule === "parity")),
    size: group(items.filter(({ r }) => r.rule === "size")),
    cost:
      repeat.timed >= 5 && change.timed >= 5 ? change.rt! - repeat.rt! : null,
    timeouts: rows.filter((r) => r.pick === null).length,
  };
}
export type Part = { input: Input } & (
  | { task: "sum"; data: ReturnType<typeof sumSummary> }
  | { task: "memory"; data: Recall[] }
  | { task: "rule"; data: Decision[] }
  | { task: "visual"; data: VisualResult }
);
export type Session = {
  mode: Mode;
  settings: Settings;
  at: number;
  elapsed: number;
  parts: Part[];
  interrupted: boolean;
};
export function comparable(session: Session, prior: Session[]) {
  return prior
    .filter(
      (p) =>
        !p.interrupted &&
        p.at < session.at &&
        p.mode === session.mode &&
        JSON.stringify(p.settings) === JSON.stringify(session.settings) &&
        p.parts.length === session.parts.length &&
        p.parts.every(
          (v, i) =>
            v.input === session.parts[i]?.input &&
            v.task === session.parts[i].task,
        ),
    )
    .slice(0, 3);
}

// Pick one reproducible next exercise. These checks are coaching hints, not norms.
export function followUp(parts: Part[]): { task: Task; advice: string } | null {
  for (const p of parts) {
    if (
      (p.task === "visual" || p.task === "sum") &&
      p.data.right + p.data.wrong < 20
    )
      return {
        task: p.task,
        advice:
          "Kumpulkan minimal 20 respons di sesi terpisah agar laju dan ketelitian lebih mudah dibaca.",
      };
    if (p.task === "rule" && decisions(p.data).timeouts > 0)
      return {
        task: p.task,
        advice:
          "Ada respons yang melewati batas waktu. Coba mode campuran tanpa timer, lalu beralih ke lima detik.",
      };
    if (p.task === "memory" && p.data.some((r) => r.timeout))
      return {
        task: p.task,
        advice:
          "Coba satu sesi memori tanpa batas waktu menjawab, dengan arah dan tempo yang sama.",
      };
  }
  for (const p of parts) {
    if (p.task === "visual" || p.task === "sum") {
      const r = p.data;
      if (r.accuracy !== null && r.accuracy < 98)
        return {
          task: p.task,
          advice:
            "Ulangi dengan tempo sedikit lebih lambat. Pantau jumlah salah dan terlewat per interval.",
        };
      if (r.change !== null && r.change < -10)
        return {
          task: p.task,
          advice:
            "Laju akhir turun lebih dari 10%. Ulangi dengan awal yang lebih santai dan periksa interval terakhir.",
        };
    }
    if (p.task === "memory") {
      const miss = p.data.find((r) => !exact(r));
      if (miss)
        return {
          task: p.task,
          advice:
            "Coba panjang tetap " +
            miss.target.length +
            " kotak, sesuai putaran pertama yang keliru. Perhatikan urutan perpindahan.",
        };
    }
    if (p.task === "rule") {
      const { change, repeat } = decisions(p.data);
      if (change.right < repeat.right)
        return {
          task: p.task,
          advice:
            "Akurasi turun saat aturan berganti. Latih tiap aturan secara terpisah, lalu kembali ke campuran.",
        };
    }
  }
  return null;
}
