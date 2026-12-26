export function shuffle<T>(input: readonly T[]): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const modes = ["Angka", "Huruf", "Campuran"] as const;
export type Mode = (typeof modes)[number];
export type Pair = { first: string; second: string };
export function generate(mode: Mode, size: number): Pair[] {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ",
    digits = "23456789";
  const chars =
    mode === "Huruf" ? letters : mode === "Angka" ? digits : letters + digits;
  const sample = () => chars[Math.floor(Math.random() * chars.length)];
  // Equal proportions, with each position changed once per random block.
  return shuffle(
    Array.from({ length: size * 2 }, (_, i) => {
      const a = Array.from({ length: size }, sample),
        first = a.join("");
      if (i < size) {
        let next = sample();
        while (a[i] === next) next = sample();
        a[i] = next;
      }
      return { first, second: a.join("") };
    }),
  );
}
export type Bin = { right: number; wrong: number; skip: number; ms: number[] };
export function emptyBin(): Bin {
  return { right: 0, wrong: 0, skip: 0, ms: [] };
}
export function median(values: number[]) {
  const a = [...values].sort((x, y) => x - y);
  return a.length
    ? (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2
    : null;
}
export function summarize(bins: Bin[], seconds: number) {
  const sum = (k: "right" | "wrong" | "skip") =>
    bins.reduce((a, b) => a + b[k], 0);
  const right = sum("right"),
    wrong = sum("wrong"),
    skip = sum("skip");
  const speed = bins.map((b) => (b.right * 60) / seconds);
  return {
    right,
    wrong,
    skip,
    rate: (right * 60) / (seconds * bins.length),
    accuracy: right + wrong ? (100 * right) / (right + wrong) : null,
    change: speed[0] ? 100 * (speed[speed.length - 1] / speed[0] - 1) : null,
    medianMs: median(bins.flatMap((b) => b.ms)),
  };
}
export function clock(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return [Math.floor(s / 60), s % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export type Item = {
  id: number;
  topic: string;
  prompt: string;
  options: string[];
  why: string;
};
export type Answer = {
  id: number;
  order: number[];
  picks: number[];
  ms: number;
  flag: boolean;
};
export const last = (a: Answer) => a.picks.at(-1);
export function prepare(items: Item[], n: number, seen: Set<number>) {
  const byTopic = new Map<string, Item[]>();
  for (const item of shuffle(items)) {
    const list = byTopic.get(item.topic) ?? [];
    list.push(item);
    byTopic.set(item.topic, list);
  }
  const interleaved: Item[] = [];
  // Keep the topic mix fixed even after a focused session depleted one topic.
  const groups = [...byTopic.values()].map((group) =>
    group.sort((a, b) => Number(seen.has(b.id)) - Number(seen.has(a.id))),
  );
  while (groups.some((group) => group.length) && interleaved.length < n) {
    for (const group of shuffle(groups)) {
      const q = group.pop();
      if (q) interleaved.push(q);
    }
  }
  const positions = shuffle([0, 1, 2, 3, 4]);
  const keys = shuffle(Array.from({ length: n }, (_, i) => positions[i % 5]));
  return shuffle(interleaved.slice(0, n)).map(({ id }, i): Answer => {
    const order = shuffle([1, 2, 3, 4]);
    order.splice(keys[i], 0, 0);
    return { id, order, picks: [], ms: 0, flag: false };
  });
}
export function mark(a: Answer, target: number) {
  if (!a.picks.length) return "Kosong";
  if (last(a) === 0)
    return a.ms > target * 1000
      ? "B · Lambat"
      : a.flag
        ? "Benar, ragu"
        : "Benar";
  if (a.picks.includes(0)) return "D · Revisi";
  if (a.ms <= 20000) return "C · Cepat";
  return a.picks.length === 1 ? "A · Konsep?" : "Cek revisi";
}
export function score(rows: Answer[]) {
  const right = rows.filter((a) => last(a) === 0).length,
    blank = rows.filter((a) => !a.picks.length).length;
  const improved = rows.filter((a) => last(a) === 0 && a.picks[0] !== 0).length;
  const worsened = rows.filter((a) => a.picks[0] === 0 && last(a) !== 0).length;
  return {
    right,
    blank,
    wrong: rows.length - right - blank,
    points: 5 * right,
    improved,
    worsened,
    net: 5 * (improved - worsened),
  };
}
export type Card = { start: number; step: number; due: number };
export type Queue = Record<number, Card>;
export function updateQueue(prev: Queue, rows: Answer[], now: number) {
  const next = { ...prev };
  for (const row of rows) {
    const card = next[row.id];
    if (last(row) !== 0 || row.flag)
      next[row.id] = { start: now, step: 0, due: now + 86400000 };
    else if (card && now >= card.due) {
      const step = card.step + 1;
      if (step >= 4) delete next[row.id];
      else
        next[row.id] = {
          start: card.start,
          step,
          due: Math.max(
            now + 86400000,
            card.start + [1, 3, 9, 21][step] * 86400000,
          ),
        };
    }
  }
  return next;
}
export const exercises = [
  "Bandingkan",
  "Angka hilang",
  "Huruf hilang",
  "Simbol hilang",
  "Ganjil-genap",
] as const;
export type Exercise = (typeof exercises)[number];
export function challenges(
  task: Exercise,
  mode: Mode,
  size: number,
  reference?: string,
): Pair[] {
  if (task === "Bandingkan") return generate(mode, size);
  if (task === "Ganjil-genap")
    return shuffle(
      Array.from({ length: 12 }, (_, i) => {
        const a = Math.floor(Math.random() * 10),
          b = 2 * Math.floor(Math.random() * 5) + ((i + a) % 2);
        return { first: String(a) + "+" + b, second: "" };
      }),
    );
  const pool =
    task === "Angka hilang"
      ? "0123456789"
      : task === "Huruf hilang"
        ? "ABCDEFGHJKLMNPQRSTUVWXYZ"
        : "▲●◆★■♣♥▼✚✿";
  const first =
    reference ??
    shuffle([...pool])
      .slice(0, 5)
      .join("");
  return shuffle(
    [...first, ...first].map((missing) => ({
      first,
      second: shuffle([...first].filter((ch) => ch !== missing)).join(""),
    })),
  );
}
export function solution(task: Exercise, { first, second }: Pair) {
  if (task === "Bandingkan") return first === second ? 0 : 1;
  if (task === "Ganjil-genap") return (Number(first[0]) + Number(first[2])) % 2;
  return [...first].findIndex((ch) => !second.includes(ch));
}
export function buttons(task: Exercise, first: string) {
  return task === "Bandingkan"
    ? ["Sama", "Beda"]
    : task === "Ganjil-genap"
      ? ["Genap", "Ganjil"]
      : [...first];
}
export function parseBank(input: string): Item[] {
  const parsed: unknown = JSON.parse(input.replace(/^\uFEFF/, ""));
  if (!Array.isArray(parsed) || !parsed.length || parsed.length > 500)
    throw Error("Gunakan daftar JSON berisi 1 sampai 500 soal.");
  const unique = new Set<string>();
  function valid(v: unknown, max = 3000): v is string {
    return typeof v === "string" && v.trim().length > 0 && v.length <= max;
  }
  return parsed.map((q, id) => {
    const prefix = "Soal " + (id + 1) + " — ";
    if (!q || !valid(q.topic, 100) || !valid(q.prompt) || !valid(q.why))
      throw Error(prefix + "lengkapi topic, prompt dan why.");
    const text = q.prompt.trim().toLowerCase();
    if (unique.has(text)) throw Error(prefix + "pertanyaan duplikat.");
    unique.add(text);
    if (
      !Array.isArray(q.options) ||
      q.options.length !== 5 ||
      !q.options.every((v: unknown) => valid(v, 1000)) ||
      new Set(q.options.map((o: string) => o.trim().toLowerCase())).size !== 5
    )
      throw Error(prefix + "butuh lima opsi teks yang berbeda.");
    if (typeof q.answer !== "string" || !/^[A-E]$/.test(q.answer))
      throw Error(prefix + "answer harus satu huruf A sampai E.");
    const options: string[] = [...q.options];
    options.unshift(...options.splice("ABCDE".indexOf(q.answer), 1));
    return { id, topic: q.topic.trim(), prompt: q.prompt, options, why: q.why };
  });
}
