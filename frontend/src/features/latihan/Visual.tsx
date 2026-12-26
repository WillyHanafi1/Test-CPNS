"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Equal,
  EqualNot,
  Timer,
  ChartNoAxesColumn,
  RotateCcw,
  ScanEye,
} from "lucide-react";
import {
  type Mode,
  type Pair,
  clock,
  emptyBin,
  challenges,
  exercises,
  type Exercise,
  buttons,
  solution,
  median,
  modes,
  summarize,
} from "./logic";
import { History, Stats, format, stamp, useRecord, useTop } from "./Lab";
import s from "./lab.module.css";
export const profiles = [
  [3, 20],
  [5, 60],
  [5, 120],
];
type Config = { task: Exercise; mode: Mode; size: number; profile: number };
type Method = "Tombol" | "Klik / sentuh" | "Gabungan" | "—";
export type Result = Config &
  ReturnType<typeof summarize> & {
    intervals: ReturnType<typeof summarize>[];
    at: number;
    interrupted: boolean;
    input: Method;
    misses: number[];
    falseAlarm: number;
  };
function Series({ pair }: { pair: Pair }) {
  return (
    <div className={s.series} aria-live="polite">
      {[pair.first, pair.second].filter(Boolean).map((str, i) => (
        <div key={i}>
          {[...str].map((ch, j) => (
            <span key={j}>{ch}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
function instruction(task: Exercise) {
  if (task === "Bandingkan") return "Apakah kedua deret ini sama persis?";
  if (task === "Ganjil-genap") return "Jumlah kedua angka genap atau ganjil?";
  return "Pilih karakter baris atas yang hilang di bawah.";
}
function describe(c: Config) {
  return c.task === "Bandingkan"
    ? c.mode + " · " + c.size + " karakter"
    : c.task;
}
function Keys({
  task,
  pair,
  respond,
}: {
  task: Exercise;
  pair: Pair;
  respond: (c: number, m: Method) => void;
}) {
  const choices = buttons(task, pair.first);
  useEffect(() => {
    const hotkeys =
      choices.length === 2
        ? ["ArrowLeft", "ArrowRight"]
        : ["1", "2", "3", "4", "5"];

    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        e.isComposing ||
        document.querySelector("dialog[open]")
      )
        return;
      const index = hotkeys.indexOf(e.key);
      if (index < 0 && e.key !== "ArrowDown") return;
      e.preventDefault();
      if (!e.repeat) respond(index, "Tombol");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [choices.length, respond]);
  return (
    <div
      className={s.keys}
      style={{
        gridTemplateColumns: "repeat(" + choices.length + ", minmax(0,1fr))",
      }}
    >
      {choices.map((label, i) => (
        <button key={i} onClick={() => respond(i, "Klik / sentuh")}>
          {task === "Bandingkan" &&
            (i ? <EqualNot size={20} /> : <Equal size={20} />)}{" "}
          {label}
          <kbd>{choices.length === 2 ? (i ? "→" : "←") : i + 1}</kbd>
        </button>
      ))}
      <button onClick={() => respond(-1, "Klik / sentuh")}>
        Lewati <kbd>↓</kbd>
      </button>
    </div>
  );
}
function Warm({ task, mode, size }: Config) {
  const [pair, change] = useState(() => challenges(task, mode, size)[0]);
  const [feedback, tell] = useState("");
  function respond(choice: number) {
    const expected = solution(task, pair);
    const answer = buttons(task, pair.first)[expected];
    const pos = [...pair.first].findIndex((ch, i) => ch !== pair.second[i]) + 1;
    tell(
      (choice < 0
        ? "Dilewati. "
        : choice === expected
          ? "Tepat. "
          : "Coba lagi. ") +
        "Tadi jawabannya " +
        answer +
        (task === "Bandingkan" && pos ? " di posisi " + pos : "") +
        ".",
    );
    change(challenges(task, mode, size, pair.first)[0]);
  }
  return (
    <section className={s.card}>
      <div className={s.row}>
        <h2>
          <ScanEye size={20} /> Pemanasan
        </h2>
        <span className={s.tag}>Tanpa nilai</span>
      </div>
      <div className={s.board}>
        <p>{instruction(task)}</p>
        <Series pair={pair} />
        <div role="status">
          {feedback || "Coba satu respons sebelum memulai sesi."}
        </div>
      </div>
      <Keys task={task} pair={pair} respond={respond} />
    </section>
  );
}
export function Run({
  config,
  finish,
  exit,
}: {
  config: Config;
  finish: (r: Result) => void;
  exit: () => void;
}) {
  useTop();
  const [count, seconds] = profiles[config.profile],
    span = seconds * 1000;
  const [seed] = useState(() => ({
    bins: Array.from({ length: count }, emptyBin),
    misses: Array<number>(config.task === "Bandingkan" ? config.size : 5).fill(
      0,
    ),
    falseAlarm: 0,
    pairs: challenges(config.task, config.mode, config.size),
    start: performance.now(),
    wall: Date.now(),
    shown: 0,
    interrupted: false,
    input: "—" as Method,
    done: false,
    index: 0,
  }));
  const runtime = useRef(seed);
  const [interrupted, interrupt] = useState(false);
  const [view, show] = useState({
    remaining: count * seconds,
    block: 0,
    pair: seed.pairs[0],
    n: 1,
  });
  const completed = useRef(finish);
  useEffect(() => {
    completed.current = finish;
  }, [finish]);
  function elapsed() {
    const run = runtime.current;
    return Math.max(performance.now() - run.start, Date.now() - run.wall);
  }
  function advance(t: number, choice?: number, method?: Method) {
    const run = runtime.current;
    if (run.done) return;
    const i = Math.floor(t / span);
    if (i >= count) {
      run.done = true;
      completed.current({
        ...config,
        ...summarize(run.bins, count * seconds),
        intervals: run.bins.map((b) => summarize([b], seconds)),
        at: Date.now(),
        input: run.input,
        misses: run.misses,
        falseAlarm: run.falseAlarm,
        interrupted: run.interrupted,
      });
      return;
    }
    if (choice !== undefined) {
      if (t - run.shown < 100 || document.hidden) return;
      if (method)
        run.input =
          run.input === "—" || run.input === method ? method : "Gabungan";
      const bin = run.bins[i],
        pair = run.pairs[0];
      if (choice === -1) bin.skip++;
      else {
        bin.ms.push(Math.round(t - run.shown));
        if (choice === solution(config.task, pair)) bin.right++;
        else {
          bin.wrong++;
          const where =
            config.task === "Bandingkan"
              ? [...pair.first].findIndex((ch, pos) => ch !== pair.second[pos])
              : solution(config.task, pair);
          if (where < 0) run.falseAlarm++;
          else run.misses[where]++;
        }
      }
      run.pairs.shift();
      if (!run.pairs.length)
        run.pairs = challenges(
          config.task,
          config.mode,
          config.size,
          pair.first,
        );
      run.shown = t;
      run.index++;
    }
    const remaining = Math.ceil((count * span - t) / 1000),
      n = run.index + 1,
      pair = run.pairs[0];
    show((prev) =>
      prev.remaining === remaining && prev.n === n
        ? prev
        : { remaining, block: i, pair, n },
    );
  }
  useEffect(() => {
    const tick = () => advance(elapsed());
    const hidden = () => {
      if (document.hidden) {
        runtime.current.interrupted = true;
        interrupt(true);
      }
      tick();
    };
    const id = setInterval(tick, 100);
    document.addEventListener("visibilitychange", hidden);
    const unload = (e: BeforeUnloadEvent) => {
      if (!runtime.current.done) e.preventDefault();
    };
    window.addEventListener("beforeunload", unload);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("beforeunload", unload);
    };
    // Configuration is immutable for the lifetime of this run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={s.running}>
      <section className={s.card}>
        <div className={s.row}>
          <h2>
            Interval {view.block + 1} / {count}
          </h2>
          <strong className={s.time}>
            <Timer size={18} />
            {clock(view.remaining)}
          </strong>
        </div>
        <progress
          max={count * seconds}
          value={count * seconds - view.remaining}
          aria-label="Waktu berjalan"
        />
        <div className={s.board}>
          <p>
            Butir {view.n} · {describe(config)}
          </p>
          <Series pair={view.pair} />
          <div>{instruction(config.task)}</div>
        </div>
        <Keys
          task={config.task}
          pair={view.pair}
          respond={(c, m) => advance(elapsed(), c, m)}
        />
        <div className={s.row}>
          <small>
            {interrupted
              ? "Sesi terputus · tidak masuk tren"
              : "Pertahankan tempo yang nyaman."}
          </small>
          <button
            onClick={() => {
              runtime.current.interrupted = true;
              interrupt(true);
              if (window.confirm("Batalkan sesi ini tanpa menyimpan hasil?")) {
                runtime.current.done = true;
                exit();
              }
            }}
          >
            Batalkan
          </button>
        </div>
      </section>
    </div>
  );
}

function Report({
  r,
  history,
  back,
}: {
  r: Result;
  history: Result[];
  back: () => void;
}) {
  useTop();
  const prior = history
    .filter(
      (h) =>
        !h.interrupted &&
        h.at < r.at &&
        h.input === r.input &&
        h.task === r.task &&
        h.mode === r.mode &&
        h.profile === r.profile &&
        h.size === r.size &&
        h.accuracy !== null,
    )
    .slice(0, 3);
  const base = median(prior.map((h) => h.rate)),
    peak = Math.max(1, ...r.intervals.map((v) => v.rate));
  const slowest = Math.min(...r.intervals.map((v) => v.rate));
  const swing = peak - slowest;
  const advice = r.interrupted
    ? "Tab sempat tersembunyi atau sesi terganggu. Sesi ini dikeluarkan dari perbandingan."
    : r.accuracy === null
      ? "Belum ada respons yang dapat dinilai. Coba pemanasan terlebih dahulu."
      : r.right + r.wrong < 20
        ? "Respons masih sedikit. Ulangi dengan lebih banyak butir sebelum membandingkan tempo."
        : r.accuracy < 98
          ? "Perlambat tempo. Usahakan akurasi 98% sebelum mempercepat respons."
          : r.change === null
            ? "Belum ada jawaban benar pada interval awal untuk membandingkan laju."
            : r.change < -10
              ? "Mulai sedikit lebih pelan. Usahakan laju akhir minimal 90% dari laju awal."
              : swing > r.rate * 0.25
                ? "Laju awal dan akhir belum menggambarkan seluruh sesi. Coba ratakan ritme di interval tengah."
                : r.skip
                  ? "Coba kurangi jumlah pasangan yang dilewati dengan menjaga akurasi."
                  : "Tempo terjaga. Ulangi dengan pengaturan yang sama sebelum menambah panjang deret.";
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <h1>Hasil kecermatan</h1>
        <button className="button" onClick={back}>
          <RotateCcw size={16} /> Atur sesi
        </button>
      </div>
      <section className={s.card}>
        <h2>
          {describe(r)} · {r.input}
        </h2>
        <Stats
          pairs={[
            ["Benar / menit", format(r.rate)],
            ["Akurasi", format(r.accuracy, "%")],
            ["Median respons", format(r.medianMs, " ms")],
            ["Laju akhir vs awal", format(r.change, "%")],
          ]}
        />
        <p>
          {r.right} benar · {r.wrong} salah · {r.skip} dilewati. Akurasi
          dihitung dari butir yang dijawab.
        </p>
        <h2>
          <ChartNoAxesColumn size={19} /> Perubahan tempo
        </h2>
        <div className={s.chart}>
          {r.intervals.map((v, i) => (
            <div key={i}>
              <b>{i + 1}</b>
              <div>
                <span style={{ width: (v.rate / peak) * 100 + "%" }} />
              </div>
              <strong>{format(v.rate)}/mnt</strong>
              <span>{format(v.accuracy, "%")}</span>
              <small>
                {v.wrong} salah · {v.skip} lewat · {format(v.medianMs, " ms")}
              </small>
            </div>
          ))}
        </div>
        <p>
          Rentang laju {format(slowest)}–
          {format(Math.max(...r.intervals.map((v) => v.rate)))} benar/menit.
          Tingkat kesalahan{" "}
          {format(r.accuracy === null ? null : 100 - r.accuracy, "%")}. Target
          akurasi 98% hanya patokan latihan.
        </p>
        <div className={s.note}>{advice}</div>
        {r.task !== "Ganjil-genap" && r.misses && r.wrong > 0 && (
          <div>
            <h2>Letak perbedaan yang terlewat</h2>
            {r.task === "Bandingkan" && (
              <p>
                {r.wrong - r.falseAlarm} pasangan berbeda dianggap sama.{" "}
                {r.falseAlarm} pasangan sama dianggap berbeda.
              </p>
            )}
            <div className={s.positions}>
              {r.misses.map((v, j) => (
                <div key={j}>
                  <small>Pos. {j + 1}</small>
                  <b>{v}×</b>
                </div>
              ))}
            </div>
          </div>
        )}

        {!r.interrupted && r.accuracy !== null && (
          <p>
            {prior.length === 3
              ? "Median tiga sesi sebanding sebelumnya " +
                format(base) +
                " benar/menit dan akurasi " +
                format(median(prior.map((h) => h.accuracy!)), "%") +
                "."
              : "Perlu " +
                (3 - prior.length) +
                " sesi terdahulu lagi dengan durasi, jenis, panjang dan input yang sama untuk membandingkan median. Aktifkan simpan hasil agar sesi berikutnya dapat dibandingkan."}
          </p>
        )}
      </section>
    </div>
  );
}
export default function Visual() {
  const { data, save, warning } = useRecord<Result[]>("visual-v2", []);
  const [config, configure] = useState<Config>({
    task: "Bandingkan",
    mode: "Campuran",
    size: 6,
    profile: 2,
  });
  const [active, start] = useState(false),
    [result, report] = useState<Result | null>(null);
  const [remember, rememberSet] = useState(false);
  if (active)
    return (
      <Run
        config={config}
        exit={() => start(false)}
        finish={(r) => {
          if (remember) save([r, ...data].slice(0, 60));
          report(r);
          start(false);
        }}
      />
    );
  return (
    <div className={s.stack}>
      {result ? (
        <Report r={result} history={data} back={() => report(null)} />
      ) : (
        <>
          <header>
            <h1>Latihan kecermatan digital</h1>
            <p>
              Latih kecepatan respons visual dan jaga ketelitian hingga interval
              terakhir.
            </p>
          </header>
          <div className={s.actions}>
            {exercises.map((task) => (
              <button
                key={task}
                aria-pressed={task === config.task}
                onClick={() =>
                  configure({ ...config, task, mode: "Campuran", size: 6 })
                }
              >
                {task}
              </button>
            ))}
          </div>
          <div className={s.columns}>
            <Warm key={config.task + config.mode + config.size} {...config} />
            <section className={s.card}>
              <h2>
                <Timer size={19} /> Pengaturan sesi
              </h2>
              {config.task === "Bandingkan" ? (
                <>
                  <fieldset>
                    <legend>Jenis deret</legend>
                    <div className={s.group}>
                      {modes.map((mode) => (
                        <button
                          key={mode}
                          aria-pressed={config.mode === mode}
                          onClick={() => configure({ ...config, mode })}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>Jumlah karakter</legend>
                    <div className={s.group}>
                      {[4, 6, 8].map((size) => (
                        <button
                          key={size}
                          aria-pressed={config.size === size}
                          onClick={() => configure({ ...config, size })}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : (
                <div className={s.note}>
                  {config.task === "Ganjil-genap"
                    ? "Jumlahkan dua angka. Tekan ← untuk genap atau → untuk ganjil."
                    : "Acuan lima karakter tetap sepanjang sesi. Tekan 1–5 sesuai posisi karakter yang hilang atau ketuk pilihannya."}
                </div>
              )}
              <fieldset>
                <legend>Durasi total</legend>
                <div className={s.group}>
                  {profiles.map(([n, sec], profile) => (
                    <button
                      key={profile}
                      aria-pressed={profile === config.profile}
                      onClick={() => configure({ ...config, profile })}
                    >
                      {(n * sec) / 60} menit
                      <small>
                        {n} × {sec} dtk
                      </small>
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => rememberSet(e.target.checked)}
                />{" "}
                Simpan hasil di browser ini
              </label>
              <button className="button" onClick={() => start(true)}>
                Mulai latihan <ArrowRight size={17} />
              </button>
            </section>
          </div>
          <p>
            Gunakan tombol sesuai petunjuk. Tekan ↓ untuk melewati. Waktu terus
            berjalan jika berpindah tab. Latihan mandiri ini tidak memprediksi
            kelulusan psikotes.
          </p>
        </>
      )}
      {(data.length > 0 || warning) && (
        <History
          data={data}
          warning={warning}
          clear={() => {
            save([]);
            report(null);
          }}
        >
          {data.map((h) => (
            <button
              className={s.list}
              key={h.at}
              onClick={() => {
                report(h);
                window.scrollTo(0, 0);
              }}
            >
              <span>
                {describe(h)} ·{" "}
                {(profiles[h.profile][0] * profiles[h.profile][1]) / 60} menit
                <small>
                  {stamp(h.at)} · {h.input}
                  {h.interrupted ? " · Terputus" : ""}
                </small>
              </span>
              <b>
                {format(h.rate)}/mnt · {format(h.accuracy, "%")}
              </b>
            </button>
          ))}
        </History>
      )}
    </div>
  );
}
