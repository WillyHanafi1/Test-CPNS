"use client";
import { useEffect, useState, useRef } from "react";
import { ArrowRight, Timer, ShieldCheck } from "lucide-react";
import {
  pairs,
  scale,
  makeSet,
  consistency,
  type Prompt,
  type Response,
} from "./prompts";
import { median } from "./logic";
import { format, Stats, useTop } from "./Lab";
import s from "./lab.module.css";

function Step({
  row,
  limit,
  likert,
  respond,
}: {
  row: Prompt;
  limit: number;
  likert: boolean;
  respond: (value: number | null, ms: number) => void;
}) {
  const [seconds, show] = useState(limit);
  const start = useRef(0),
    done = useRef(false);
  const labels = likert ? scale : pairs[row.id];
  function choose(v: number | null) {
    if (done.current) return;
    const ms = performance.now() - start.current;
    if (v !== null && ms < 130) return;
    done.current = true;
    respond(limit && ms >= limit * 1000 ? null : v, Math.round(ms));
  }
  useEffect(() => {
    start.current = performance.now();
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        document.hidden
      )
        return;
      const pos =
        !likert && e.key === "ArrowLeft"
          ? 0
          : !likert && e.key === "ArrowRight"
            ? 1
            : Number(e.key) - 1;
      if (Number.isInteger(pos) && pos >= 0 && pos < row.order.length) {
        e.preventDefault();
        choose(row.order[pos]);
      }
    }
    const id = limit
      ? setInterval(() => {
          const remaining = limit - (performance.now() - start.current) / 1000;
          if (remaining <= 0) choose(null);
          else show(Math.ceil(remaining));
        }, 80)
      : undefined;
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", key);
    };
    // Each prompt mounts once with its own deadline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <div className={s.row}>
        <b>
          {likert
            ? "Seberapa sesuai dengan dirimu?"
            : "Mana yang lebih menggambarkan dirimu?"}
        </b>
        <span className={s.time}>
          <Timer size={16} />
          {limit ? seconds + " dtk" : "Bebas"}
        </span>
      </div>
      {likert && <p className={s.prompt}>{pairs[row.id][0]}</p>}
      <div className={s.options}>
        {row.order.map((v, i) => (
          <button key={v} onClick={() => choose(v)}>
            <b>{i + 1}</b>
            {labels[v]}
          </button>
        ))}
      </div>
      <div className={s.row}>
        <small>
          {likert ? "Tekan 1 sampai 5" : "Gunakan ← dan → atau 1 dan 2"}
        </small>
        <button onClick={() => choose(null)}>Lewati</button>
      </div>
    </>
  );
}
function Summary({
  answers,
  likert,
  reset,
}: {
  answers: Response[];
  likert: boolean;
  reset: () => void;
}) {
  useTop();
  const checked = consistency(answers),
    filled = answers.filter((a) => a.value !== null);
  return (
    <div className={s.stack}>
      <h1>Catatan refleksi</h1>
      <section className={s.card}>
        <Stats
          pairs={[
            ["Dijawab", filled.length + " / " + answers.length],
            ["Lewat atau habis", answers.length - filled.length],
            [
              "Median respons",
              format(median(filled.map((r) => r.ms / 1000)), " dtk"),
            ],
            [
              "Pilihan sama",
              checked.length
                ? checked.filter((c) => c.first === c.again).length +
                  " / " +
                  checked.length
                : "—",
            ],
          ]}
        />
        <h2>Butir yang muncul kembali</h2>
        <p>
          Perbandingan memakai isi pilihan meski letak tombol berubah. Butir
          yang terlewat tidak dihitung. Perbedaan respons bisa muncul karena
          konteks atau cara membaca. Tidak ada nilai lulus atau kesimpulan
          tentang kejujuran.
        </p>
        {checked.map((c) => {
          const labels = likert ? scale : pairs[c.id];
          return (
            <div key={c.id} className={s.note}>
              <b>
                {likert
                  ? pairs[c.id][0]
                  : c.first === c.again
                    ? "Pilihan sama"
                    : "Pilihan berubah"}
              </b>
              <p>
                {labels[c.first]} → {labels[c.again]}
              </p>
            </div>
          );
        })}
        <p>
          Ingat situasi kerja yang konkret saat memilih. Jika banyak yang
          terlewat, coba tanpa timer dahulu.
        </p>
        <button className="button" onClick={reset}>
          Akhiri dan hapus respons
        </button>
      </section>
    </div>
  );
}
export default function Reflection() {
  const [likert, mode] = useState(false),
    [count, size] = useState(8),
    [limit, time] = useState(0);
  const [set, begin] = useState<Prompt[]>([]),
    [answers, record] = useState<Response[]>([]);
  const [paused, pause] = useState(false);
  function reset() {
    record([]);
    begin([]);
    pause(false);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden && set.length) pause(true);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [set]);
  const i = answers.length;
  if (set.length && i === set.length)
    return <Summary answers={answers} likert={likert} reset={reset} />;
  if (set.length)
    return (
      <div className={s.running}>
        <section className={s.card}>
          <div className={s.row}>
            <h2>
              {likert ? "Likert" : "Pilihan berpasangan"} · {i + 1}/{set.length}
            </h2>
            <button onClick={reset}>Batalkan</button>
          </div>
          <progress max={set.length} value={i} aria-label="Progres sesi" />
          {paused ? (
            <button className="button" onClick={() => pause(false)}>
              Lanjutkan butir ini
            </button>
          ) : (
            <Step
              key={i}
              row={set[i]}
              likert={likert}
              limit={limit}
              respond={(value, ms) =>
                record([...answers, { ...set[i], value, ms }])
              }
            />
          )}
        </section>
      </div>
    );
  return (
    <div className={s.stack}>
      <header>
        <h1>Refleksi kebiasaan kerja</h1>
        <p>
          Kenali cara menjawab dua format pernyataan. Gunakan pengalaman
          sehari-hari sebagai acuan.
        </p>
      </header>
      <div className={s.columns}>
        <section className={s.card}>
          <h2>Format latihan</h2>
          <div className={s.group}>
            {["Berpasangan", "Likert"].map((t, i) => (
              <button
                key={t}
                aria-pressed={likert === !!i}
                onClick={() => mode(!!i)}
              >
                {t}
              </button>
            ))}
          </div>
          <p>
            {likert
              ? "Tentukan tingkat persetujuanmu, dari sangat tidak setuju hingga sangat setuju."
              : "Pilih satu dari dua pernyataan yang lebih sering menggambarkan perilakumu, walaupun keduanya cocok."}
          </p>
          <div className={s.note}>
            <b>Contoh</b>
            <p>Saya memulai diskusi dengan bertanya.</p>
            <p>
              {likert
                ? "1 · Sangat tidak setuju hingga 5 · Sangat setuju"
                : "Saya memulai diskusi dengan memberi contoh."}
            </p>
          </div>
          <p>
            Beberapa butir muncul dua kali untuk refleksi. Tidak ada jawaban
            ideal. Latihan orisinal ini tidak mengukur kepribadian atau meniru
            tes resmi.
          </p>
        </section>
        <section className={s.card}>
          <h2>
            <Timer size={18} /> Pengaturan sesi
          </h2>
          <fieldset>
            <legend>Jumlah butir</legend>
            <div className={s.group}>
              {[8, 16, 24].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === count}
                  onClick={() => size(n)}
                >
                  {n * 1.25}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Waktu per butir</legend>
            <div className={s.group}>
              {[0, 8, 4].map((t) => (
                <button
                  key={t}
                  aria-pressed={t === limit}
                  onClick={() => time(t)}
                >
                  {t ? t + " dtk" : "Bebas"}
                </button>
              ))}
            </div>
          </fieldset>
          <p>
            {limit
              ? "Saat waktu habis, butir otomatis dilewati. Durasi ini hanya untuk latihan."
              : "Mulai tanpa batas waktu agar instruksi terbaca utuh."}
          </p>
          <button
            className="button"
            onClick={() => {
              begin(makeSet(likert, count));
              window.scrollTo({ top: 0, behavior: "instant" });
            }}
          >
            Mulai refleksi <ArrowRight size={16} />
          </button>
          <small>
            <ShieldCheck size={16} /> Respons hanya berada dalam memori halaman
            dan hilang saat ditutup.
          </small>
        </section>
      </div>
    </div>
  );
}
