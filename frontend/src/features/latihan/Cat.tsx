"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Flag,
  Timer,
  ClipboardCheck,
  Layers,
  RotateCcw,
  BookOpen,
  Check,
} from "lucide-react";
import Modal from "@/components/Modal";
import { parseBank, type Item } from "./logic";
import { KEPMENPANRB_674_2026_PDF_PATH } from "@/lib/references";
import raw from "./bank.json";
import {
  type Answer,
  type Queue,
  clock,
  last,
  prepare,
  score,
  mark,
  updateQueue,
} from "./logic";
import { History, Stats, stamp, useRecord, useTop } from "./Lab";
import s from "./lab.module.css";
const sampleTopics = [
  "Bukti dan kebijakan",
  "Administrasi dan naskah",
  "Layanan DJP",
  "Tata kelola TI",
];
const references = [
  [
    "Evaluasi kebijakan · Magenta Book",
    "https://www.gov.uk/government/publications/the-magenta-book",
  ],
  [
    "Pedoman umum tata naskah · ANRI",
    "https://peraturan.bpk.go.id/Details/173489/peraturan-anri-no-5-tahun-2021",
  ],
  [
    "Kewaspadaan terhadap penipuan · DJP",
    "https://pajak.go.id/id/pengumuman/waspada-penipuan-yang-mengatasnamakan-djp",
  ],
  [
    "Pengelolaan risiko TI · NIST CSF",
    "https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20",
  ],
];
const sampleItems = raw.flatMap((group, t) =>
  group.map((row, j) => ({
    id: t * 25 + j,
    topic: sampleTopics[t],
    prompt: row[0],
    options: row.slice(1, 6),
    why: row[6],
  })),
);
const modes = [
  "Diagnosis",
  "Fokus materi",
  "Campuran",
  "Simulasi penuh",
  "Ulang berjarak",
];
const labels = "ABCDE";
type Session = {
  name: string;
  rows: Answer[];
  start: number;
  end: number;
  index: number;
  tempo: number;
  repeat: number;
};
type Result = Session & { at: number };
type Log = { history: Result[]; queue: Queue; seen: number[] };
const initial: Log = { history: [], queue: {}, seen: [] };
function Exercise({
  items,
  session,
  storage,
  cancel,
  submit,
}: {
  items: Item[];
  session: Session;
  storage: string;
  cancel: () => void;
  submit: (r: Result) => void;
}) {
  useTop();
  const [current, set] = useState(session);
  const [left, tick] = useState(() =>
    Math.ceil((session.end - Date.now()) / 1000),
  );
  const [modal, ask] = useState(false);
  const [fail, warn] = useState(false);
  const latest = useRef(current),
    finished = useRef(false),
    since = useRef(0);
  const callback = useRef(submit);
  useEffect(() => {
    callback.current = submit;
  }, [submit]);
  const { rows, index } = current,
    row = rows[index],
    item = items[row.id];
  function persist(v: Session) {
    try {
      sessionStorage.setItem(storage, JSON.stringify(v));
    } catch {
      warn(true);
    }
  }
  function record() {
    const now = Date.now(),
      v = latest.current;
    const delta = since.current
      ? Math.max(0, Math.min(v.end, now) - since.current)
      : 0;
    since.current = document.hidden ? 0 : now;
    const rows = v.rows.slice();
    const a = rows[v.index];
    rows[v.index] = { ...a, picks: [...a.picks], ms: a.ms + delta };
    latest.current = { ...v, rows };
  }
  function finish() {
    if (finished.current) return;
    finished.current = true;
    record();
    callback.current({
      ...latest.current,
      at: Math.min(Date.now(), session.end),
    });
  }
  function act(type: "jump" | "pick" | "flag", n = 0) {
    if (finished.current) return;
    if (Date.now() >= session.end) {
      finish();
      return;
    }
    record();
    const v = latest.current,
      a = v.rows[v.index];
    if (type === "flag") a.flag = !a.flag;
    if (type === "pick" && last(a) !== n) a.picks.push(n);
    latest.current = { ...v, index: type === "jump" ? n : v.index };
    set(latest.current);
    persist(latest.current);
    if (type === "jump") window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    since.current = document.hidden ? 0 : Date.now();
    persist(latest.current);
    function check() {
      const remaining = Math.ceil((session.end - Date.now()) / 1000);
      if (remaining <= 0) finish();
      else tick(remaining);
    }
    function hidden() {
      if (!finished.current) {
        record();
        persist(latest.current);
        check();
      }
    }
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        document.querySelector("dialog[open]")
      )
        return;
      const v = latest.current,
        idx = labels.indexOf(e.key.toUpperCase());
      if (idx >= 0 && e.key.length === 1)
        act("pick", v.rows[v.index].order[idx]);
      else if (e.key === "ArrowRight" && v.index < v.rows.length - 1)
        act("jump", v.index + 1);
      else if (e.key === "ArrowLeft" && v.index > 0) act("jump", v.index - 1);
      else if (e.key.toLowerCase() === "r") act("flag");
      else return;
      e.preventDefault();
    }
    check();
    const id = setInterval(check, 250);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", hidden);
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", hidden);
      window.removeEventListener("keydown", key);
      if (!finished.current) {
        record();
        persist(latest.current);
      }
    };
    // The attempt has one fixed deadline and a mutable interaction log.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const blank = rows.filter((a) => !a.picks.length).length,
    flagged = rows.filter((a) => a.flag).length;
  const nextFlag = [...rows.keys()]
    .map((i) => (index + 1 + i) % rows.length)
    .find((i) => rows[i].flag && i !== index);
  const nextBlank = [...rows.keys()]
    .map((i) => (index + 1 + i) % rows.length)
    .find((i) => !rows[i].picks.length);
  return (
    <div className={s.stack}>
      <div className={s.examHead}>
        <h1>SKB CAT PTK</h1>
        <button
          onClick={() => {
            if (window.confirm("Batalkan sesi ini dan buang semua jawaban?")) {
              finished.current = true;
              try {
                sessionStorage.removeItem(storage);
              } catch {}
              cancel();
            }
          }}
        >
          Batalkan
        </button>
        <strong className={s.time}>
          <Timer size={18} />
          {clock(left)}
        </strong>
      </div>
      {fail && (
        <p role="alert">
          Sesi tidak dapat dipulihkan jika halaman dimuat ulang.
        </p>
      )}
      <div className={s.columns}>
        <section className={s.card}>
          <div className={s.row}>
            <h2 aria-live="polite">
              Soal {index + 1} dari {rows.length}
            </h2>
            <button aria-pressed={row.flag} onClick={() => act("flag")}>
              <Flag size={16} /> Ragu
            </button>
          </div>
          <p className={s.prompt}>{item.prompt}</p>
          <div className={s.options}>
            {row.order.map((v, i) => (
              <button
                key={i}
                aria-pressed={last(row) === v}
                onClick={() => act("pick", v)}
              >
                <b>{labels[i]}</b>
                {item.options[v]}
              </button>
            ))}
          </div>
          <div className={s.row}>
            <button disabled={!index} onClick={() => act("jump", index - 1)}>
              Sebelumnya
            </button>
            {index < rows.length - 1 ? (
              <button className="button" onClick={() => act("jump", index + 1)}>
                Berikutnya <ArrowRight size={16} />
              </button>
            ) : (
              <button className="button" onClick={() => ask(true)}>
                Periksa sesi
              </button>
            )}
          </div>
          <small>A–E untuk memilih · ← → pindah soal · R tandai ragu</small>
        </section>
        <section className={s.card}>
          <h2>Navigasi soal</h2>
          <p>
            {rows.length - blank} terisi · {blank} kosong · {flagged} ragu
          </p>
          <div className={s.numbers}>
            {rows.map((a, i) => (
              <button
                key={a.id}
                aria-label={
                  "Soal " +
                  (i + 1) +
                  (a.picks.length ? ", terisi" : ", kosong") +
                  (a.flag ? ", ragu" : "")
                }
                aria-current={index === i ? "step" : undefined}
                data-answered={!!a.picks.length}
                onClick={() => act("jump", i)}
              >
                {i + 1}
                {a.flag && <i />}
              </button>
            ))}
          </div>
          {nextFlag !== undefined && (
            <button onClick={() => act("jump", nextFlag)}>Ke soal ragu</button>
          )}
          {nextBlank !== undefined && (
            <button onClick={() => act("jump", nextBlank)}>
              Ke soal kosong
            </button>
          )}
          <button className="button" onClick={() => ask(true)}>
            Kumpulkan
          </button>
        </section>
      </div>
      <Modal open={modal} title="Kumpulkan latihan?" onClose={() => ask(false)}>
        <p>
          {blank} soal kosong dan {flagged} ditandai ragu. Jawaban akan dikunci.
        </p>
        <button className="button" onClick={finish}>
          Ya, kumpulkan
        </button>
        <button className="button button-secondary" onClick={() => ask(false)}>
          Lanjutkan latihan
        </button>
      </Modal>
    </div>
  );
}

function Review({
  r,
  reset,
  items,
  topics,
}: {
  r: Result;
  reset: () => void;
  items: Item[];
  topics: string[];
}) {
  useTop();
  const [filter, choose] = useState("Semua");
  const total = score(r.rows),
    pct = Math.round((total.right * 100) / r.rows.length);
  const results = topics
    .map((topic) => {
      const rows = r.rows.filter((a) => items[a.id].topic === topic);
      return { topic, n: rows.length, right: score(rows).right };
    })
    .filter((g) => g.n)
    .sort((a, b) => b.n - b.right - (a.n - a.right));
  const rows = r.rows
    .map((a, index) => ({ a, index }))
    .filter(
      ({ a }) =>
        filter === "Semua" ||
        (filter === "Salah / kosong"
          ? last(a) !== 0
          : filter === "Ragu"
            ? a.flag
            : filter === "Lambat"
              ? a.ms > r.tempo * 1000
              : a.picks.length > 1),
    );
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <h1>Hasil latihan PTK</h1>
        <button onClick={reset}>
          <RotateCcw size={16} /> Latihan lagi
        </button>
      </div>
      <section className={s.card}>
        <h2>
          {r.name} · {clock((r.at - r.start) / 1000)} · {r.repeat} soal ulang
        </h2>
        <Stats
          pairs={[
            ["Nilai", total.points + " / " + r.rows.length * 5],
            ["Penguasaan", pct + "%"],
            ["Benar", total.right],
            ["Salah / kosong", total.wrong + " / " + total.blank],
          ]}
        />
        <p>
          Revisi pertama ke akhir · {total.improved} membaik, {total.worsened}{" "}
          memburuk ({total.net > 0 ? "+" : ""}
          {total.net} poin).{" "}
          {r.rows.filter((a) => mark(a, r.tempo).startsWith("D")).length} soal
          meninggalkan kunci.
        </p>
        {results.map((g) => (
          <div key={g.topic}>
            <div className={s.row}>
              <b>{g.topic}</b>
              <span>
                {g.right}/{g.n} benar · {(g.n - g.right) * 5} poin hilang
              </span>
            </div>
            <progress max={g.n} value={g.right} aria-label={g.topic} />
          </div>
        ))}
        <div className={s.note}>
          {pct === 100
            ? "Semua benar. Periksa soal ragu dan waktu pengerjaan."
            : "Fokus berikutnya adalah " +
              results[0].topic +
              ". Jelaskan alasan kunci sebelum mengulang."}{" "}
          {results.some((g) => g.n <= 6) &&
            "Hasil topik dengan 6 soal atau kurang masih perlu dikonfirmasi."}
        </div>
        <p>
          Soal salah, kosong dan ragu masuk antrean ulang hari ke-1, 3, 9 dan
          21. Jawaban benar tanpa ragu saat jatuh tempo memajukan jadwal.
        </p>
      </section>
      <section className={s.card}>
        <h2>
          <BookOpen size={19} /> Pembahasan
        </h2>
        <p>
          Label A–D adalah petunjuk latihan. Periksa sendiri penyebabnya. Batas
          lambat {r.tempo.toLocaleString("id-ID")} detik mengikuti tempo paket.
        </p>
        <div className={s.actions}>
          {["Semua", "Salah / kosong", "Ragu", "Lambat", "Revisi"].map((v) => (
            <button
              aria-pressed={v === filter}
              key={v}
              onClick={() => choose(v)}
            >
              {v}
            </button>
          ))}
        </div>
        {!rows.length && <p>Tidak ada soal pada filter ini.</p>}
        {rows.map(({ a, index }) => {
          const q = items[a.id],
            letter = (v: number) => labels[a.order.indexOf(v)];
          return (
            <details key={q.id} className={s.detail}>
              <summary>
                {index + 1}. {q.topic} · {mark(a, r.tempo)} ·{" "}
                {Math.round(a.ms / 1000)} dtk {a.flag ? " · Ragu" : ""}
              </summary>
              <p className={s.prompt}>{q.prompt}</p>
              {a.order.map((v) => (
                <div
                  key={v}
                  data-right={v === 0}
                  data-wrong={last(a) === v && v !== 0}
                >
                  {letter(v)}. {q.options[v]} {last(a) === v && " (pilihanmu)"}
                  {v === 0 && " ✓"}
                </div>
              ))}
              <p>
                Riwayat pilihan · {a.picks.map(letter).join(" → ") || "Kosong"}
              </p>
              <div className={s.note}>
                <strong>Kunci {letter(0)}.</strong> {q.why}
              </div>
            </details>
          );
        })}
      </section>
    </div>
  );
}
type Bank = { id: string; items: Item[] };
const example: Bank = { id: "sample", items: sampleItems };
export default function Cat() {
  const { data, save, warning } = useRecord<Bank>("cat-bank", example);
  return <Practice key={data.id} bank={data} change={save} blocked={warning} />;
}
function Practice({
  bank,
  change,
  blocked,
}: {
  bank: Bank;
  change: (bank: Bank) => void;
  blocked: boolean;
}) {
  const { items } = bank,
    topics = [...new Set(items.map((item) => item.topic))];
  const { data, key, save, warning } = useRecord<Log>(
    "ptk-" + bank.id,
    initial,
  );
  const [error, fail] = useState("");
  function replaceBank(next: Bank) {
    if (bank.id !== "sample") {
      if (
        !window.confirm(
          "Ganti bank impor dan hapus riwayat bank tersebut dari browser? Ekspor riwayat terlebih dahulu jika diperlukan.",
        )
      )
        return;
      save(initial);
    }
    change(next);
  }
  async function upload(file: File) {
    try {
      if (file.size > 1000000) throw Error("Ukuran maksimum 1 MB.");
      const rows = parseBank(await file.text());
      replaceBank({ id: crypto.randomUUID(), items: rows });
    } catch (e) {
      fail(
        e instanceof SyntaxError
          ? "Format JSON tidak valid."
          : e instanceof Error
            ? e.message
            : "Tidak dapat membaca berkas.",
      );
    }
  }
  function template() {
    const sample = sampleItems
      .slice(0, 2)
      .map(({ topic, prompt, options, why }) => ({
        topic,
        prompt,
        options,
        answer: "A",
        why,
      }));
    const link = document.createElement("a");
    link.download = "contoh-ptk.json";
    link.href =
      "data:application/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(sample, null, 2));
    link.click();
  }
  const storage = key + ":session";
  const [session, begin] = useState<Session | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storage) ?? "null");
    } catch {
      return null;
    }
  });
  const [result, show] = useState<Result | null>(null);
  const [mode, select] = useState(0),
    [topic, focus] = useState(topics[0]),
    [capacity, limit] = useState(100);
  const [now, update] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => update(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const due = Object.keys(data.queue)
    .map(Number)
    .sort((a, b) => data.queue[a].due - data.queue[b].due);
  const pool =
    mode === 4
      ? due
          .filter((id) => data.queue[id].due <= now)
          .slice(0, 20)
          .map((id) => items[id])
      : mode === 1
        ? items.filter((i) => i.topic === topic)
        : items;
  const tempo = 5400 / capacity,
    n =
      mode === 3
        ? capacity
        : Math.min(pool.length, [12, 10, 20, capacity, pool.length][mode]);
  const seen = new Set(data.seen);
  const name = modes[mode] + (mode === 1 ? " · " + topic : "");
  function start() {
    const rows = prepare(pool, n, seen),
      start = Date.now();
    begin({
      rows,
      index: 0,
      name,
      start,
      end: start + tempo * n * 1000,
      tempo,
      repeat: rows.filter((a) => seen.has(a.id)).length,
    });
  }
  function submit(r: Result) {
    const next = {
      history: [r, ...data.history.filter((h) => h.start !== r.start)].slice(
        0,
        30,
      ),
      queue: updateQueue(data.queue, r.rows, r.at),
      seen: [...new Set([...data.seen, ...r.rows.map((a) => a.id)])],
    };
    save(next);
    try {
      sessionStorage.removeItem(storage);
    } catch {}
    update(Date.now());
    show(r);
    begin(null);
  }
  if (session)
    return (
      <Exercise
        items={items}
        storage={storage}
        session={session}
        cancel={() => begin(null)}
        submit={submit}
      />
    );
  const comparable = data.history
    .filter(
      (h) =>
        h.name === name &&
        h.tempo === tempo &&
        h.rows.length === n &&
        !h.repeat,
    )
    .slice(0, 3);
  const fresh = pool.filter((i) => !seen.has(i.id)).length;
  const available =
    mode === 1
      ? Math.min(n, fresh)
      : topics.reduce(
          (acc, t) =>
            acc +
            Math.min(
              Math.floor(n / topics.length),
              pool.filter((q) => q.topic === t && !seen.has(q.id)).length,
            ),
          0,
        );
  return (
    <div className={s.stack}>
      {result ? (
        <Review
          items={items}
          topics={topics}
          r={result}
          reset={() => show(null)}
        />
      ) : (
        <>
          <header>
            <h1>SKB CAT PTK</h1>
            <p>
              Penelaah Teknis Kebijakan ·{" "}
              {bank.id === "sample"
                ? "Bank contoh untuk menguji mesin CAT. Materi PTK resmi belum dikonfirmasi."
                : "Bank impor lokal. Periksa sumber dan kunci sebelum berlatih."}
            </p>
          </header>
          <details className={s.detail}>
            <summary>
              {bank.id === "sample" ? "Bank contoh" : "Bank impor"} ·{" "}
              {items.length} soal · Kelola JSON
            </summary>
            <p>
              Gunakan daftar berisi topic, prompt, options (lima teks), answer
              (A–E) dan why (alasan tanpa rujukan huruf karena opsi diacak).
              Maksimal 500 soal dan 1 MB. Berkas hanya diproses di browser ini.
            </p>
            <div className={s.actions}>
              <button onClick={template}>Unduh contoh JSON</button>
              {bank.id !== "sample" && (
                <button onClick={() => replaceBank(example)}>
                  Kembali ke contoh
                </button>
              )}
            </div>
            <label>
              Pilih berkas JSON{" "}
              <input
                type="file"
                accept=".json,application/json"
                style={{ width: "100%", height: "auto", padding: "12px 0" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f);
                  e.target.value = "";
                }}
              />
            </label>
            {error && <p role="alert">{error}</p>}
          </details>
          {blocked && (
            <p role="alert">
              Bank gagal tersimpan di browser. Hindari memuat ulang halaman.
            </p>
          )}
          <div className={s.columns}>
            <section className={s.card}>
              <h2>
                <Layers size={19} /> Pilih latihan
              </h2>
              {modes.map((label, i) => (
                <button
                  className={s.list}
                  key={label}
                  aria-pressed={i === mode}
                  onClick={() => select(i)}
                >
                  <span>
                    <b>{label}</b>
                    <small>
                      {
                        [
                          "Hingga 12 soal lintas bidang",
                          "Hingga 10 soal dari satu bidang",
                          "Hingga 20 soal lintas bidang",
                          "80 atau 100 soal dalam 90 menit",
                          "Kesalahan dan jawaban ragu yang jatuh tempo",
                        ][i]
                      }
                    </small>
                  </span>
                  {mode === i ? <Check size={18} /> : <ArrowRight size={16} />}
                </button>
              ))}
              {mode === 1 && (
                <label>
                  Bidang
                  <select value={topic} onChange={(e) => focus(e.target.value)}>
                    {topics.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              )}
            </section>
            <section className={s.card}>
              <h2>
                <ClipboardCheck size={19} /> Rincian sesi
              </h2>
              <fieldset>
                <legend>Profil tempo CAT</legend>
                <div className={s.group}>
                  {[100, 80].map((x) => (
                    <button
                      aria-pressed={capacity === x}
                      onClick={() => limit(x)}
                      key={x}
                    >
                      {x} soal
                      <small>
                        {(5400 / x).toLocaleString("id-ID")} dtk / soal
                      </small>
                    </button>
                  ))}
                </div>
              </fieldset>
              <Stats
                pairs={[
                  ["Soal", n],
                  ["Waktu", clock(tempo * n)],
                ]}
              />
              <p>
                {n > pool.length
                  ? "Bank belum cukup untuk simulasi ini. Impor soal atau pilih mode pendek."
                  : mode === 4
                    ? n
                      ? n + " soal siap diulang."
                      : due.length
                        ? "Ulangan berikutnya " + stamp(data.queue[due[0]].due)
                        : "Belum ada soal untuk diulang. Mulai dari diagnosis."
                    : "Bank " +
                      pool.length +
                      " soal · " +
                      fresh +
                      " belum masuk sesi selesai. " +
                      (n > available
                        ? "Soal ulang mungkin muncul untuk menjaga sebaran bidang."
                        : "Soal baru didahulukan.")}
              </p>
              <p>
                Benar +5, salah atau kosong 0. Pembahasan terbuka setelah sesi
                selesai.
              </p>
              <button
                className="button"
                disabled={!n || n > pool.length}
                onClick={start}
              >
                Mulai sesi <ArrowRight size={16} />
              </button>
            </section>
          </div>
          <p>
            Waktu berjalan saat tab ditinggalkan. Muat ulang di tab yang sama
            untuk melanjutkan. Hasil dan antrean tersimpan di browser ini,
            terpisah dari nilai SKD.
          </p>
          {comparable.length > 0 && (
            <div className={s.note}>
              Penguasaan rata-rata {comparable.length} sesi terakhir dengan mode
              dan tempo sama, tanpa soal ulang mencapai{" "}
              <strong>
                {Math.round(
                  (100 *
                    comparable.reduce(
                      (sum, h) => sum + score(h.rows).right,
                      0,
                    )) /
                    (n * comparable.length),
                )}
                %
              </strong>
            </div>
          )}
          <details className={s.detail}>
            <summary>Dasar format dan bacaan pendamping</summary>
            <p>
              Kedua profil mengacu pada durasi umum. Gunakan untuk membandingkan
              tempo. Jumlah soal khusus PTK perlu dikonfirmasi. Kasus dan angka
              di sini bersifat ilustratif.
            </p>
            {[
              [
                "KepmenPANRB 674/2026 · Lampiran I.G",
                KEPMENPANRB_674_2026_PDF_PATH + "#page=20",
              ],
              ...references,
            ].map(([text, url]) => (
              <p key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  {text} ↗
                </a>
              </p>
            ))}
          </details>
        </>
      )}
      {(data.history.length > 0 || warning) && (
        <History
          data={data}
          warning={warning}
          clear={() => {
            save(initial);
            show(null);
          }}
        >
          {data.history.map((h) => (
            <button
              key={h.start}
              className={s.list}
              onClick={() => {
                show(h);
                window.scrollTo(0, 0);
              }}
            >
              <span>
                {h.name} · {h.rows.length} soal
                <small>
                  {stamp(h.at)} · {h.repeat} ulang
                </small>
              </span>
              <b>
                {score(h.rows).points}/{h.rows.length * 5}
              </b>
            </button>
          ))}
        </History>
      )}
    </div>
  );
}
