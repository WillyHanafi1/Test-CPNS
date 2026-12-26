"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Undo2 } from "lucide-react";
import { clock } from "./logic";
import { Run, profiles } from "./Visual";
import {
  chain,
  units,
  device,
  locations,
  pattern,
  nextLength,
  exact,
  ruleLabels,
  side,
  cue,
  schedule,
  sets,
  sumSummary,
  type Settings,
  type Part,
  type Task,
  type Input,
  type SumTrial,
  type Recall,
  type Cue,
  type Decision,
} from "./cognitive";
import s from "./lab.module.css";
import c from "./training.module.css";

type Props = {
  settings: Settings;
  finish: (part: Part) => void;
  demo: boolean;
};
type Respond = (value: number, method: Input) => void;
function useKeys(keys: string[], respond: Respond) {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const index = keys.indexOf(e.key);
      if (
        index < 0 ||
        e.shiftKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.isComposing ||
        document.hidden
      )
        return;
      e.preventDefault();
      if (!e.repeat) respond(index, "Tombol");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [keys, respond]);
}
// Deadlines are checked again at input, even when the browser delays a timer tick.
function useDeadline(limit: number, end: () => void) {
  const [remaining, set] = useState(limit);
  const latest = useRef(end);
  useEffect(() => {
    latest.current = end;
  }, [end]);
  const start = useRef(0),
    done = useRef(false);
  function read() {
    if (done.current || document.hidden) return null;
    const ms = performance.now() - start.current;
    if (limit && ms >= limit) {
      done.current = true;
      latest.current();
      return null;
    }
    return ms;
  }
  useEffect(() => {
    start.current = performance.now();
    if (!limit) return;
    const id = setInterval(() => {
      const ms = read();
      if (ms !== null) set(Math.ceil((limit - ms) / 100) * 100);
    }, 50);
    return () => clearInterval(id);
    // One fixed deadline per mounted question. Callers keep live data in refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return {
    remaining,
    read,
    stop: () => {
      done.current = true;
    },
  };
}
function Feedback({ text, next }: { text: string; next: () => void }) {
  return (
    <div className={s.stack}>
      <div role="status" className={s.note}>
        {text}
      </div>
      <button className="button" onClick={next}>
        Lanjutkan contoh <ArrowRight size={16} />
      </button>
    </div>
  );
}
function Addition({ settings, finish, demo }: Props) {
  const [count, sec] = profiles[settings.profile];
  const limit = count * sec * 1000;
  const [number, setNumber] = useState(1);
  const [digits, setDigits] = useState(() => chain(5));
  const [feedback, show] = useState("");
  const log = useRef<{ rows: SumTrial[]; input: Input; shown: number }>({
    rows: [],
    input: "—",
    shown: 0,
  });
  function submit() {
    const { rows, input } = log.current;
    finish({ task: "sum", input, data: sumSummary(rows, count, sec) });
  }
  const { read, remaining } = useDeadline(demo ? 0 : limit, submit);
  const [a, b] = digits;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "ArrowDown"];
  function advance() {
    setNumber((n) => n + 1);
    setDigits([...digits.slice(1), chain(2, digits.at(-1))[1]]);
    show("");
    if (demo && log.current.rows.length >= 3) submit();
  }
  function answer(index: number, method: Input) {
    const v = log.current,
      at = read();
    if (feedback || at === null || at - v.shown < 100 || document.hidden)
      return;
    const pick = index === 10 ? null : Number(keys[index]);
    v.input = device(v.input, method);
    v.rows.push({ a, b, pick, at, ms: Math.round(at - v.shown) });
    v.shown = at;
    if (demo)
      show(
        (pick === units(a, b) ? "Tepat. " : "Coba perhatikan satuannya. ") +
          a +
          " + " +
          b +
          " = " +
          (a + b) +
          ", jadi tekan " +
          units(a, b) +
          ". Pasangan berikutnya dimulai dari " +
          b +
          ".",
      );
    else advance();
  }
  useKeys(keys, answer);
  return (
    <>
      <div className={s.row}>
        <b>Pasangan {number}</b>
        {!demo && (
          <>
            <small>
              Interval{" "}
              {Math.min(
                count,
                1 + Math.floor((limit - remaining) / (sec * 1000)),
              )}{" "}
              / {count}
            </small>
            <strong className={s.time}>{clock(remaining / 1000)}</strong>
          </>
        )}
      </div>
      {!demo && (
        <progress
          aria-label="Waktu penjumlahan"
          max={limit}
          value={limit - remaining}
        />
      )}
      <div className={c.stage}>
        <p>Jumlahkan dua angka dalam bingkai</p>
        <div className={c.strip}>
          <strong aria-label={"Pasangan " + a + " dan " + b}>
            {a} + {b}
          </strong>
          {digits.slice(2).map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <small>Ketik hanya angka satuannya.</small>
      </div>
      {feedback ? (
        <Feedback text={feedback} next={advance} />
      ) : (
        <>
          <div className={c.pad}>
            {keys.slice(0, 10).map((key, i) => (
              <button key={key} onClick={() => answer(i, "Klik / sentuh")}>
                {key}
              </button>
            ))}
          </div>
          <button onClick={() => answer(10, "Klik / sentuh")}>Lewati ↓</button>
        </>
      )}
    </>
  );
}

function RecallTrial({
  length,
  settings,
  demo,
  complete,
}: {
  length: number;
  settings: Settings;
  demo: boolean;
  complete: (r: Recall, input: Input) => void;
}) {
  const [cells] = useState(() => pattern(length));
  const [step, set] = useState(-1);
  // Separate visible, blank and recall phases. Never skip a tile on a slow frame.
  const finished = step >= 2 * length;
  useEffect(() => {
    if (finished) return;
    const id = setTimeout(
      () => set(step + 1),
      step === -1
        ? 550
        : step % 2 === 0
          ? settings.pace
          : step === 2 * length - 1
            ? 450
            : 200,
    );
    return () => clearTimeout(id);
  }, [step, settings.pace, length, finished]);
  const target = settings.backward ? [...cells].reverse() : cells;
  if (finished)
    return (
      <RecallInput
        settings={settings}
        demo={demo}
        complete={complete}
        target={target}
      />
    );
  return (
    <>
      <div className={s.row}>
        <b role="status">{step < 0 ? "Bersiap…" : "Perhatikan urutan"}</b>
        <small>
          {step < 0 ? 0 : Math.floor(step / 2) + 1} / {length}
        </small>
      </div>
      <div className={c.grid}>
        {locations.map((n) => (
          <div
            key={n}
            data-lit={step >= 0 && step % 2 === 0 && cells[step / 2] === n}
          >
            {settings.numbered ? n : null}
          </div>
        ))}
      </div>
      <p className={c.center}>Tunggu hingga semua kotak selesai menyala.</p>
    </>
  );
}
function RecallInput({
  target,
  settings,
  demo,
  complete,
}: {
  target: number[];
  settings: Settings;
  demo: boolean;
  complete: (r: Recall, input: Input) => void;
}) {
  const [pick, set] = useState<number[]>([]);
  const live = useRef<{ input: Input; pick: number[] }>({
    input: "—",
    pick: [],
  });
  const limit = demo ? 0 : settings.recallSeconds * 1000;
  const { read, stop, remaining } = useDeadline(limit, () =>
    complete(
      { target, pick: live.current.pick, ms: limit, timeout: true },
      live.current.input,
    ),
  );
  function answer(i: number, method: Input) {
    const ms = read();
    if (ms === null || document.hidden) return;
    const v = live.current;
    const values = i === 9 ? v.pick.slice(0, -1) : [...v.pick, i + 1];
    if (i !== 9 && v.pick.includes(i + 1)) return;
    v.input = device(v.input, method);
    v.pick = values;
    if (values.length === target.length) {
      stop();
      complete(
        { target, pick: values, ms: Math.round(ms), timeout: false },
        v.input,
      );
    } else set(values);
  }
  useKeys([...locations.map(String), "Backspace"], answer);
  return (
    <>
      <div className={s.row}>
        <b role="status">
          {settings.backward ? "Ulangi dari akhir" : "Ulangi dari awal"}
        </b>
        {limit > 0 && (
          <strong className={s.time}>{clock(remaining / 1000)}</strong>
        )}
      </div>
      <div className={c.grid}>
        {locations.map((n) => (
          <button
            disabled={pick.includes(n)}
            key={n}
            onClick={() => answer(n - 1, "Klik / sentuh")}
          >
            {n}
          </button>
        ))}
      </div>
      <div className={s.row}>
        <b aria-live="polite">
          {target.map((_, i) => pick[i] ?? "·").join(" → ")}
        </b>
        <button
          disabled={!pick.length}
          onClick={() => answer(9, "Klik / sentuh")}
        >
          <Undo2 size={16} />
          Urungkan
        </button>
      </div>
      <small>
        Tekan 1–9 atau sentuh kotak. Pilihan terakhir langsung mengirim urutan.
      </small>
    </>
  );
}
function Memory({ settings, demo, finish }: Props) {
  const total = demo ? 1 : sets[settings.profile].rounds;
  const [rows, set] = useState<Recall[]>([]);
  const input = useRef<Input>("—");
  const length = nextLength(rows, settings);
  const [feedback, show] = useState("");
  function complete(row: Recall, method: Input) {
    input.current = device(input.current, method);
    const data = [...rows, row];
    if (demo) {
      show(
        (exact(row) ? "Urutan tepat. " : "Urutan berbeda. ") +
          "Target " +
          row.target.join(" → ") +
          ". Pilihanmu " +
          row.pick.join(" → ") +
          ".",
      );
      set(data);
    } else if (data.length === total)
      finish({ task: "memory", input: input.current, data });
    else set(data);
  }
  if (feedback)
    return (
      <Feedback
        text={feedback}
        next={() =>
          finish({ task: "memory", input: input.current, data: rows })
        }
      />
    );
  return (
    <>
      <div className={s.row}>
        <strong>
          Putaran {rows.length + 1} / {total}
        </strong>
        <span className={s.tag}>
          {settings.backward ? "Terbalik" : "Maju"} · {length} kotak
        </span>
      </div>
      <RecallTrial
        key={rows.length}
        settings={settings}
        demo={demo}
        length={length}
        complete={complete}
      />
    </>
  );
}

function RuleTrial({
  item,
  limit,
  record,
}: {
  item: Cue;
  limit: number;
  record: (d: Decision, m: Input) => void;
}) {
  const { digit, rule } = item;
  const { remaining, read, stop } = useDeadline(limit, () =>
    record({ ...item, ms: limit, pick: null }, "—"),
  );
  function answer(pick: number, method: Input) {
    const ms = read();
    if (ms === null || ms < 100 || document.hidden) return;
    stop();
    record({ ...item, ms: Math.round(ms), pick }, method);
  }
  useKeys(["ArrowLeft", "ArrowRight"], answer);
  return (
    <>
      {limit > 0 && (
        <progress
          aria-label="Sisa waktu respons"
          value={remaining}
          max={limit}
        />
      )}
      <div className={c.stage} data-rule={rule}>
        <h2>{cue[rule]}</h2>
        <strong className={c.digit}>{digit}</strong>
      </div>
      <div className={c.choice}>
        {ruleLabels[rule].map((label, i) => (
          <button key={i} onClick={() => answer(i, "Klik / sentuh")}>
            {!i && <ArrowLeft size={17} />}
            {label}
            {!!i && <ArrowRight size={17} />}
          </button>
        ))}
      </div>
      <small className={c.center}>
        Tekan ← atau → sesuai petunjuk di atas angka.
      </small>
    </>
  );
}
function Rules({ settings, demo, finish }: Props) {
  const [items] = useState(() =>
    demo
      ? [3, 8, 2, 7].map(
          (digit, i): Cue => ({
            digit,
            rule:
              settings.rule === "mixed"
                ? i % 2
                  ? "size"
                  : "parity"
                : settings.rule,
          }),
        )
      : schedule(sets[settings.profile].blocks, settings.rule),
  );
  const [rows, set] = useState<Decision[]>([]);
  const [feedback, show] = useState("");
  const input = useRef<Input>("—");
  function advance(data: Decision[]) {
    show("");
    if (data.length === items.length)
      finish({ task: "rule", input: input.current, data });
    else set(data);
  }
  function record(r: Decision, method: Input) {
    input.current = device(input.current, method);
    const data = [...rows, r];
    if (demo) {
      const target = side(r.rule, r.digit);
      show(
        (r.pick === target ? "Tepat. " : "Perhatikan instruksinya. ") +
          r.digit +
          " termasuk kelompok “" +
          ruleLabels[r.rule][target] +
          "”. Tekan " +
          (target ? "kanan." : "kiri."),
      );
      set(data);
    } else advance(data);
  }
  if (feedback) return <Feedback text={feedback} next={() => advance(rows)} />;
  return (
    <>
      <div className={s.row}>
        <b>
          Butir {rows.length + 1} / {items.length}
        </b>
        <span className={s.tag}>
          {demo || !settings.deadline
            ? "Tanpa batas"
            : settings.deadline / 1000 + " dtk / butir"}
        </span>
      </div>
      <RuleTrial
        key={rows.length}
        item={items[rows.length]}
        limit={demo ? 0 : settings.deadline}
        record={record}
      />
    </>
  );
}
export default function Drills({
  task,
  settings,
  demo,
  exit,
  finish,
}: Props & { task: Task; exit: () => void }) {
  if (task === "visual")
    return (
      <Run
        config={{
          task: "Bandingkan",
          size: 6,
          mode: "Campuran",
          profile: settings.profile,
        }}
        exit={exit}
        finish={(data) => finish({ task, input: data.input, data })}
      />
    );
  const Component =
    task === "sum" ? Addition : task === "memory" ? Memory : Rules;
  return (
    <section className={s.card}>
      <Component settings={settings} finish={finish} demo={demo} />
      <button onClick={exit}>{demo ? "Tutup contoh" : "Batalkan sesi"}</button>
    </section>
  );
}
