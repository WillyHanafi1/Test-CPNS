"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  Calculator,
  Grid3X3,
  Layers,
  ScanEye,
  Shuffle,
  SlidersHorizontal,
  Timer,
} from "lucide-react";
import {
  defaults,
  plan,
  sets,
  titles,
  type Mode,
  type Task,
  type Settings,
  type Part,
  type Session,
} from "./cognitive";
import { History, stamp, useRecord, useTop, format } from "./Lab";
import Drills from "./Drills";
import TrainingReport, { descriptor, primary } from "./TrainingReport";
import s from "./lab.module.css";
import c from "./training.module.css";

const icons = {
  sum: Calculator,
  memory: Grid3X3,
  rule: Shuffle,
  visual: ScanEye,
  battery: Layers,
};
const goals = {
  sum: "Pertahankan ketepatan hitung saat pasangan angka terus bergeser.",
  memory:
    "Ingat letak dan urutan kotak yang menyala, lalu susun kembali dari ingatan.",
  rule: "Pindahkan perhatian antara dua instruksi tanpa kehilangan ketelitian.",
  battery:
    "Jalani empat subtes dalam satu sesi dan tinjau seluruh hasil setelah selesai.",
};
function instructions(task: Task, cfg: Settings) {
  switch (task) {
    case "visual":
      return "Periksa dua deret campuran enam karakter. Tekan ← jika sama atau → jika berbeda. Tekan ↓ untuk melewati.";
    case "sum":
      return "Jumlahkan dua angka yang dibingkai. Masukkan angka satuan hasilnya dengan tombol 0–9. Pasangan bergeser satu langkah. Tekan ↓ untuk melewati.";
    case "memory":
      return (
        "Perhatikan kotak yang menyala satu per satu. Setelah lampu padam, pilih kotak " +
        (cfg.backward
          ? "dari yang terakhir hingga yang pertama"
          : "sesuai urutan tampil") +
        ". Gunakan 1–9 atau sentuhan. Pilihan terakhir langsung dikirim."
      );
    case "rule":
      return (
        (cfg.rule === "mixed" ? "Baca instruksi pada setiap angka. " : "") +
        (cfg.rule !== "size"
          ? "Untuk ganjil-genap, tekan ← jika ganjil dan → jika genap. "
          : "") +
        (cfg.rule !== "parity"
          ? "Untuk perbandingan, tekan ← jika kurang dari 5 dan → jika lebih dari 5."
          : "")
      );
  }
}
function dose(task: Task, cfg: Settings) {
  const preset = sets[cfg.profile];
  if (task === "rule")
    return (
      1 +
      preset.blocks * 16 +
      " butir · " +
      (cfg.deadline ? cfg.deadline / 1000 + " dtk per butir" : "tanpa timer")
    );
  if (task === "memory")
    return (
      preset.rounds +
      " putaran · " +
      (cfg.backward ? "terbalik" : "maju") +
      " · " +
      (cfg.adaptive ? "adaptif" : "tetap")
    );
  return (
    preset.minutes +
    " menit · " +
    (preset.minutes === 1
      ? "3 × 20 dtk"
      : preset.minutes === 5
        ? "5 × 60 dtk"
        : "5 × 120 dtk")
  );
}
function Options<T extends string | number | boolean>({
  name,
  current,
  choices,
  onSelect,
}: {
  name: string;
  current: T;
  choices: [T, string, string?][];
  onSelect: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend>{name}</legend>
      <div className={s.group}>
        {choices.map(([value, label, hint]) => (
          <button
            key={String(value)}
            aria-pressed={current === value}
            onClick={() => onSelect(value)}
          >
            {label}
            {hint && <small>{hint}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
function Example({
  mode,
  cfg,
}: {
  mode: Exclude<Mode, "battery">;
  cfg: Settings;
}) {
  if (mode === "sum")
    return (
      <div className={c.stage}>
        <div className={c.strip}>
          <strong>8 + 7</strong>
          <span>5</span>
          <span>3</span>
        </div>
        <p>
          8 + 7 = 15, tekan <b>5</b>.<br />
          Berikutnya 7 + 5 = 12, tekan <b>2</b>.
        </p>
      </div>
    );
  if (mode === "memory")
    return (
      <div className={c.stage}>
        <div className={c.sample}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <span key={n} data-on={[2, 7, 6].includes(n)}>
              {n}
            </span>
          ))}
        </div>
        <p>
          Jika 2 → 7 → 6 menyala, pilih{" "}
          <b>{cfg.backward ? "6 → 7 → 2" : "2 → 7 → 6"}</b>.
        </p>
      </div>
    );
  return (
    <div className={c.stage}>
      <strong className={c.digit}>7</strong>
      {cfg.rule !== "size" && <b>Ganjil atau genap? &nbsp; ← Ganjil</b>}
      {cfg.rule !== "parity" && <b>Bandingkan dengan 5 &nbsp; Di atas 5 →</b>}
    </div>
  );
}
function Panel({
  mode,
  cfg,
  set,
  remember,
  toggle,
  begin,
}: {
  mode: Mode;
  cfg: Settings;
  set: (v: Settings) => void;
  remember: boolean;
  toggle: (v: boolean) => void;
  begin: (demo: boolean) => void;
}) {
  const Icon = icons[mode];
  const tasks = plan(mode, cfg);
  const options = sets.map(
    ({ name, minutes, rounds, blocks }, i): [number, string, string] => [
      i,
      name,
      mode === "battery"
        ? minutes * 2 + " mnt + 2 tes"
        : mode === "rule"
          ? 1 + blocks * 16 + " butir"
          : mode === "memory"
            ? rounds + " putaran"
            : minutes + " menit",
    ],
  );
  return (
    <>
      <header>
        <h1>{titles[mode]}</h1>
        <p>{goals[mode]}</p>
      </header>
      <div className={s.columns}>
        <section className={s.card}>
          <h2>
            <Icon size={20} />
            {mode === "battery" ? "Urutan subtes" : "Cara latihan"}
          </h2>
          {mode === "battery" ? (
            <>
              <ol className={c.order}>
                {tasks.map((task, i) => {
                  const Mark = icons[task];
                  return (
                    <li key={task}>
                      <span>{i + 1}</span>
                      <div>
                        <b>{titles[task]}</b>
                        <small>{dose(task, cfg)}</small>
                      </div>
                      <Mark size={20} />
                    </li>
                  );
                })}
              </ol>
              <p>
                Antarsubtes ada jeda 15 detik untuk membaca aturan baru. Hasil
                ditampilkan terpisah agar kamu bisa meninjau setiap kemampuan.
              </p>
              <small>
                Memori mulai dari 3 kotak, 800 ms per kotak dan 15 detik untuk
                menjawab. Pergantian aturan memakai mode campuran.
              </small>
            </>
          ) : (
            <>
              <p>{instructions(mode, cfg)}</p>
              <Example mode={mode} cfg={cfg} />
              <button onClick={() => begin(true)}>
                Coba tanpa nilai <ArrowRight size={16} />
              </button>
            </>
          )}
        </section>
        <section className={s.card}>
          <h2>
            <SlidersHorizontal size={19} />
            Pengaturan sesi
          </h2>
          <Options
            name="Panjang sesi"
            current={cfg.profile}
            choices={options}
            onSelect={(profile) => set({ ...cfg, profile })}
          />
          {mode === "battery" && (
            <>
              <Options
                name="Urutan"
                current={cfg.reversed}
                choices={[
                  [false, "Utama"],
                  [true, "Terbalik"],
                ]}
                onSelect={(reversed) => set({ ...cfg, reversed })}
              />
              <p>
                Untuk membandingkan perkembangan, pertahankan urutan yang sama.
                Coba urutan terbalik di sesi terpisah.
              </p>
            </>
          )}
          {mode === "memory" && (
            <>
              <Options
                name="Saat kotak menyala"
                current={cfg.numbered}
                choices={[
                  [true, "Dengan nomor"],
                  [false, "Tanpa nomor"],
                ]}
                onSelect={(numbered) => set({ ...cfg, numbered })}
              />
              <Options
                name="Arah mengingat"
                current={cfg.backward}
                choices={[
                  [false, "Maju"],
                  [true, "Terbalik"],
                ]}
                onSelect={(backward) => set({ ...cfg, backward })}
              />
              <Options
                name="Panjang urutan"
                current={cfg.adaptive}
                choices={[
                  [true, "Adaptif"],
                  [false, "Tetap"],
                ]}
                onSelect={(adaptive) => set({ ...cfg, adaptive })}
              />
              <label>
                {cfg.adaptive ? "Jumlah kotak awal" : "Jumlah kotak"}
                <select
                  value={cfg.length}
                  onChange={(e) =>
                    set({ ...cfg, length: Number(e.target.value) })
                  }
                >
                  {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              {cfg.adaptive && (
                <small>
                  Dua urutan tepat berturut-turut menambah satu kotak. Satu
                  kesalahan mengurangi satu kotak. Rentang 2–9.
                </small>
              )}
              <Options
                name="Lama tiap kotak menyala"
                current={cfg.pace}
                choices={[
                  [1100, "1.100 ms"],
                  [800, "800 ms"],
                  [500, "500 ms"],
                ]}
                onSelect={(pace) => set({ ...cfg, pace })}
              />
              <Options
                name="Waktu menjawab"
                current={cfg.recallSeconds}
                choices={[
                  [0, "Bebas"],
                  [30, "30 dtk"],
                  [15, "15 dtk"],
                ]}
                onSelect={(recallSeconds) => set({ ...cfg, recallSeconds })}
              />
            </>
          )}
          {mode === "rule" && (
            <>
              <Options<Settings["rule"]>
                name="Jenis aturan"
                current={cfg.rule}
                choices={[
                  ["parity", "Ganjil-genap"],
                  ["size", "Bandingkan 5"],
                  ["mixed", "Campuran"],
                ]}
                onSelect={(rule) => set({ ...cfg, rule })}
              />
              <Options
                name="Waktu per butir"
                current={cfg.deadline}
                choices={[
                  [0, "Bebas"],
                  [5000, "5 dtk"],
                  [3000, "3 dtk"],
                  [2000, "2 dtk"],
                ]}
                onSelect={(deadline) => set({ ...cfg, deadline })}
              />
              <small>
                Dalam mode campuran, separuh transisi berganti aturan. Waktu
                habis dihitung sebagai kesalahan.
              </small>
            </>
          )}
          {mode === "sum" && (
            <div className={s.note}>
              <b>{dose(mode, cfg)}</b>
              <p>
                Setiap interval mencatat akurasi, laju benar, waktu respons dan
                butir yang dilewati.
              </p>
            </div>
          )}
          <label>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => toggle(e.target.checked)}
            />
            Simpan hasil di browser ini
          </label>
          <button className="button" onClick={() => begin(false)}>
            {mode === "battery" ? "Mulai simulasi" : "Mulai latihan"}{" "}
            <ArrowRight size={17} />
          </button>
        </section>
      </div>
      <small>
        Berpindah tab akan mengulang subtes aktif dan mengeluarkan sesi dari
        tren. Muat ulang mengakhiri sesi. Latihan mandiri ini tidak memprediksi
        hasil seleksi.
      </small>
    </>
  );
}
function Briefing({
  task,
  cfg,
  start,
  auto,
}: {
  task: Task;
  cfg: Settings;
  start: () => void;
  auto: boolean;
}) {
  const [left, tick] = useState(15);
  useEffect(() => {
    if (!auto) return;
    const end = performance.now() + 15000;
    const id = setInterval(() => {
      if (document.hidden) return;
      const seconds = Math.ceil((end - performance.now()) / 1000);
      if (seconds <= 0) {
        clearInterval(id);
        start();
      } else tick(seconds);
    }, 100);
    return () => clearInterval(id);
  }, [auto, start]);
  return (
    <section className={s.card}>
      <h2>{titles[task]}</h2>
      <b>{dose(task, cfg)}</b>
      <p>{instructions(task, cfg)}</p>
      {auto && (
        <span className={s.time}>
          <Timer size={18} />
          Mulai dalam {left} detik
        </span>
      )}
      <button className="button" onClick={start}>
        Mulai subtes <ArrowRight size={16} />
      </button>
    </section>
  );
}
function SessionRunner({
  cfg,
  mode,
  demo,
  exit,
  save,
}: {
  cfg: Settings;
  mode: Mode;
  demo: boolean;
  exit: () => void;
  save: (r: Session) => void;
}) {
  useTop();
  const tasks = plan(mode, cfg);
  const [parts, setParts] = useState<Part[]>([]);
  const [phase, show] = useState<"first" | "ready" | "go" | "paused">(
    mode === "battery" ? "first" : "go",
  );
  const [interrupted, mark] = useState(false);
  const started = useRef(0);
  const task = tasks[parts.length];
  useEffect(() => {
    if (mode !== "battery") started.current = performance.now();
    function hide() {
      if (document.hidden) {
        mark(true);
        show("paused");
      }
    }
    function unload(e: BeforeUnloadEvent) {
      if (!demo) e.preventDefault();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", unload);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", unload);
    };
  }, [demo, mode]);
  function cancel() {
    if (demo || window.confirm("Batalkan seluruh sesi dan buang hasilnya?"))
      exit();
    else mark(true);
  }
  function finish(part: Part) {
    if (demo) {
      exit();
      return;
    }
    if (document.hidden) return;
    const next = [...parts, part];
    if (part.task === "visual" && part.data.interrupted) mark(true);
    if (next.length === tasks.length)
      save({
        settings: cfg,
        mode,
        parts: next,
        interrupted:
          interrupted || (part.task === "visual" && part.data.interrupted),
        elapsed: Math.round(performance.now() - started.current),
        at: Date.now(),
      });
    else {
      setParts(next);
      show("ready");
      window.scrollTo(0, 0);
    }
  }
  const Icon = icons[task];
  return (
    <div className={s.running}>
      <div className={s.stack}>
        <div className={s.row}>
          <h2>
            <Icon size={19} />
            {titles[task]}
          </h2>
          <span className={s.tag}>
            {demo
              ? "Contoh tanpa nilai"
              : mode === "battery"
                ? "Subtes " + (parts.length + 1) + " / 4"
                : sets[cfg.profile].name}
          </span>
        </div>
        {phase === "go" ? (
          <Drills
            key={task}
            task={task}
            settings={cfg}
            demo={demo}
            exit={task === "visual" ? exit : cancel}
            finish={finish}
          />
        ) : (
          <>
            {phase === "paused" && (
              <div className={s.note}>
                Tab sempat ditinggalkan. Ulangi subtes aktif dari awal. Hasil
                subtes sebelumnya tetap ada dan sesi ini dikeluarkan dari tren.
              </div>
            )}
            <Briefing
              task={task}
              cfg={cfg}
              auto={phase === "ready"}
              start={() => {
                if (!started.current) started.current = performance.now();
                show("go");
              }}
            />
            <button onClick={cancel}>Batalkan sesi</button>
          </>
        )}
      </div>
    </div>
  );
}
export default function Training({ mode }: { mode: Mode }) {
  const [cfg, set] = useState(defaults);
  const [remember, toggle] = useState(false);
  const [state, show] = useState<"settings" | "run" | "demo">("settings");
  const [result, report] = useState<Session | null>(null);
  const { data, save, warning } = useRecord<Session[]>("cognitive-" + mode, []);
  function reset() {
    show("settings");
    report(null);
    window.scrollTo(0, 0);
  }
  if (state !== "settings")
    return (
      <SessionRunner
        mode={mode}
        cfg={cfg}
        demo={state === "demo"}
        exit={reset}
        save={(r) => {
          if (remember) save([r, ...data].slice(0, 30));
          report(r);
          show("settings");
        }}
      />
    );
  return (
    <div className={s.stack}>
      {result ? (
        <TrainingReport
          key={result.at}
          session={result}
          history={data}
          back={reset}
        />
      ) : (
        <Panel
          mode={mode}
          cfg={cfg}
          set={set}
          remember={remember}
          toggle={toggle}
          begin={(demo) => show(demo ? "demo" : "run")}
        />
      )}
      {(data.length > 0 || warning) && (
        <History
          data={data}
          warning={warning}
          clear={() => {
            save([]);
            reset();
          }}
        >
          {data.map((r) => {
            const v = primary(r.parts[0]);
            return (
              <button className={s.list} key={r.at} onClick={() => report(r)}>
                <span>
                  {descriptor(r)}
                  <small>
                    {stamp(r.at)}
                    {r.interrupted ? " · Terganggu" : ""}
                  </small>
                </span>
                <b>
                  {mode === "battery"
                    ? "4 subtes"
                    : format(v.value, v.unit) +
                      " " +
                      (v.unit ? "" : v.label.toLowerCase())}
                </b>
              </button>
            );
          })}
        </History>
      )}
    </div>
  );
}
