import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { clock, median } from "./logic";
import { Stats, stamp, format, useTop } from "./Lab";
import {
  followUp,
  comparable,
  correct,
  decisions,
  exact,
  matching,
  percent,
  recallSummary,
  ruleLabels,
  sets,
  side,
  titles,
  units,
  type Part,
  type Session,
  type Task,
} from "./cognitive";
import s from "./lab.module.css";
import c from "./training.module.css";
const pct = (n: number | null) => format(n, "%");
const ms = (n: number | null) => format(n, " ms");
const path: Record<Task, string> = {
  sum: "penjumlahan",
  memory: "memori",
  rule: "aturan",
  visual: "",
};
export function primary(part: Part) {
  if (part.task === "memory")
    return {
      label: "Urutan tepat",
      value: recallSummary(part.data).right,
      unit: " dari " + part.data.length,
    };
  if (part.task === "rule")
    return {
      label: "Akurasi",
      value: decisions(part.data).all.accuracy,
      unit: "%",
    };
  return { label: "Benar / menit", value: part.data.rate, unit: "" };
}
export function descriptor(r: Session) {
  const cfg = r.settings;
  const extra = {
    battery: cfg.reversed ? "Urutan terbalik" : "Urutan utama",
    memory: [
      cfg.backward ? "Terbalik" : "Maju",
      cfg.length + " kotak" + (cfg.adaptive ? " adaptif" : " tetap"),
      cfg.numbered ? "Dengan nomor" : "Tanpa nomor",
      cfg.pace + " ms",
      cfg.recallSeconds ? cfg.recallSeconds + " dtk" : "Bebas",
    ].join(" · "),
    rule: [
      cfg.rule === "mixed"
        ? "Campuran"
        : cfg.rule === "parity"
          ? "Ganjil-genap"
          : "Bandingkan 5",
      cfg.deadline ? cfg.deadline / 1000 + " dtk" : "Bebas",
    ].join(" · "),
    sum: sets[cfg.profile].minutes + " menit",
  };
  return sets[cfg.profile].name + " · " + extra[r.mode];
}
function Pace({ part }: { part: Extract<Part, { task: "sum" | "visual" }> }) {
  const r = part.data;
  const peak = Math.max(1, ...r.intervals.map((b) => b.rate));
  const tips =
    r.right + r.wrong < 20
      ? "Respons masih sedikit. Ulangi dengan durasi yang sama sebelum menilai tren."
      : r.accuracy !== null && r.accuracy < 98
        ? "Kurangi kecepatan dan utamakan ketepatan pada sesi berikutnya."
        : r.skip
          ? "Coba pertahankan ketepatan sambil mengurangi jumlah butir yang dilewati."
          : r.change !== null && r.change < -10
            ? "Laju akhir menurun. Coba mulai lebih santai agar tempo akhir terjaga."
            : "Periksa grafik tengah sesi. Tambah durasi bila laju dan ketelitian terjaga dalam dua sesi.";
  return (
    <>
      <Stats
        pairs={[
          ["Benar / menit", format(r.rate)],
          ["Akurasi", pct(r.accuracy)],
          ["Median respons", ms(r.medianMs)],
          ["Akhir vs awal", pct(r.change)],
        ]}
      />
      <p>
        {r.right} benar · {r.wrong} salah · {r.skip} dilewati. Akurasi hanya
        menghitung jawaban yang terisi.
      </p>
      <div className={s.chart}>
        {r.intervals.map((b, i) => (
          <div key={i}>
            <b>{i + 1}</b>
            <div>
              <span style={{ width: (100 * b.rate) / peak + "%" }} />
            </div>
            <strong>{format(b.rate)}/mnt</strong>
            <span>{pct(b.accuracy)}</span>
            <small>
              {b.wrong} salah · {b.skip} lewat · {ms(b.medianMs)}
            </small>
          </div>
        ))}
      </div>
      {part.task === "sum" && (
        <>
          <div className={c.breakdown}>
            {part.data.carry.map(({ right, wrong }, i) => (
              <div key={i}>
                <b>{i ? "Jumlah ≥ 10" : "Jumlah < 10"}</b>
                <span>
                  {right}/{right + wrong} benar
                </span>
                <strong>{pct(percent(right, right + wrong))}</strong>
              </div>
            ))}
          </div>
          {part.data.mistakes.length > 0 && (
            <details className={s.detail}>
              <summary>Periksa kesalahan pertama (maks. 12)</summary>
              {part.data.mistakes.map(({ a, b, at, pick }) => (
                <p key={at}>
                  {a} + {b} = {a + b} · jawabanmu {pick} · satuan {units(a, b)}
                </p>
              ))}
            </details>
          )}
        </>
      )}
      <p className={s.note}>{tips}</p>
    </>
  );
}
function RecallReport({ part }: { part: Extract<Part, { task: "memory" }> }) {
  const stats = recallSummary(part.data);
  const mistakes = part.data.filter((r) => !exact(r));
  const swaps = mistakes.filter((r) =>
    r.target.every((x) => r.pick.includes(x)),
  ).length;
  return (
    <>
      <Stats
        pairs={[
          ["Urutan tepat", stats.right + " / " + part.data.length],
          ["Terpanjang tepat", stats.best ?? "—"],
          ["Posisi tepat", pct(stats.positions)],
          ["Habis waktu", stats.timeouts],
        ]}
      />
      <p>
        {swaps} putaran memuat semua kotak yang tepat dalam urutan berbeda.
        Target di bawah sudah mengikuti arah yang diminta.
      </p>
      <div className={c.breakdown}>
        {part.data.map((r, i) => (
          <details key={i}>
            <summary>
              Putaran {i + 1} · {r.target.length} kotak ·{" "}
              {r.timeout
                ? "Waktu habis"
                : exact(r)
                  ? "Tepat"
                  : matching(r) + " posisi tepat"}
            </summary>
            <p>Target · {r.target.join(" → ")}</p>
            <p>
              Pilihan · {r.pick.join(" → ") || "—"} ·{" "}
              {format(r.ms / 1000, " dtk")}
            </p>
          </details>
        ))}
      </div>
      <p className={s.note}>
        {stats.timeouts
          ? "Gunakan mode tanpa batas waktu untuk memisahkan kesulitan mengingat dari waktu memasukkan jawaban."
          : swaps
            ? "Lokasi sudah dikenali. Ulangi pada panjang tetap dan perhatikan arah serta urutan perpindahan."
            : mistakes.length
              ? "Ulangi panjang yang sering keliru dengan tempo tampilan lebih lambat."
              : "Pertahankan tempo dan coba satu kotak tambahan atau arah terbalik."}
      </p>
    </>
  );
}
function RuleReport({ part }: { part: Extract<Part, { task: "rule" }> }) {
  const d = decisions(part.data);
  const mixed = d.change.n > 0;
  const breakdown: [string, typeof d.all][] = [
    ["Aturan tetap", d.repeat],
    ["Aturan berubah", d.change],
    ["Ganjil-genap", d.parity],
    ["Bandingkan 5", d.size],
    ["Tombol sejalan", d.agree],
    ["Tombol berlawanan", d.conflict],
  ];
  const errors = part.data.filter((r) => !correct(r));
  return (
    <>
      <Stats
        pairs={[
          ["Akurasi", pct(d.all.accuracy)],
          ["Benar", d.all.right + " / " + d.all.n],
          ["Habis waktu", d.timeouts],
          ["Selisih median", ms(d.cost)],
        ]}
      />
      <div className={c.breakdown}>
        {breakdown
          .filter(([, g]) => g.n)
          .map(([label, g]) => (
            <div key={label}>
              <b>{label}</b>
              <span>
                {g.right}/{g.n} · {pct(g.accuracy)}
              </span>
              <strong>
                {ms(g.rt)} <small>{g.timed} waktu valid</small>
              </strong>
            </div>
          ))}
      </div>
      <p>
        Butir pertama hanya masuk hitungan umum dan kelompok stimulus. Waktu
        valid memakai respons benar setelah jawaban benar. Waktu habis masuk
        sebagai kesalahan. Tombol berlawanan berarti kedua aturan meminta sisi
        berbeda pada angka yang sama.
      </p>
      {mixed && (
        <p>
          {d.cost === null
            ? "Selisih median memerlukan setidaknya lima waktu valid di tiap kelompok tetap dan berubah."
            : "Saat berganti aturan, median respons " +
              (d.cost === 0
                ? "sama."
                : ms(Math.abs(d.cost)) +
                  (d.cost > 0 ? " lebih lambat." : " lebih cepat."))}{" "}
          Gunakan beberapa sesi sebelum menyimpulkan perubahan.
        </p>
      )}
      {errors.length > 0 && (
        <details className={s.detail}>
          <summary>Tinjau kesalahan (maks. 12)</summary>
          {errors.slice(0, 12).map((r, i) => (
            <p key={i}>
              Butir {part.data.indexOf(r) + 1} · {r.digit} ·{" "}
              {r.pick === null ? "Waktu habis" : ruleLabels[r.rule][r.pick]} →{" "}
              {ruleLabels[r.rule][side(r.rule, r.digit)]}
            </p>
          ))}
        </details>
      )}
      <p className={s.note}>
        {d.timeouts
          ? "Longgarkan waktu per butir. Baca petunjuk sebelum menilai angka."
          : !mixed
            ? "Setelah memahami pemetaan tombol, coba mode campuran."
            : d.change.accuracy! < d.repeat.accuracy!
              ? "Kesalahan lebih sering saat aturan berubah. Latih kedua aturan secara terpisah, lalu coba campuran tanpa timer."
              : "Bandingkan akurasi dan waktu secara bersamaan. Kurangi waktu hanya jika ketepatan tetap terjaga."}
      </p>
    </>
  );
}
export default function TrainingReport({
  session,
  history,
  back,
}: {
  session: Session;
  history: Session[];
  back: () => void;
}) {
  useTop();
  const prior = comparable(session, history);
  const focus = session.interrupted ? null : followUp(session.parts);
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <h1>Hasil {titles[session.mode].toLowerCase()}</h1>
        <button onClick={back}>
          <RotateCcw size={16} />
          Atur lagi
        </button>
      </div>
      <p>
        {stamp(session.at)} · {descriptor(session)} ·{" "}
        {clock(session.elapsed / 1000)} termasuk jeda
      </p>
      {session.interrupted ? (
        <div className={s.note}>
          Sesi sempat terganggu. Hasil ini dikeluarkan dari tren.
        </div>
      ) : (
        prior.length < 3 && (
          <p>
            Perlu {3 - prior.length} sesi terdahulu lagi untuk median
            pembanding. Aktifkan simpan hasil dan gunakan pengaturan, urutan
            serta cara input yang sama.
          </p>
        )
      )}
      {session.mode === "battery" && (
        <section className={s.card}>
          <h2>Ringkasan empat subtes</h2>
          {session.parts.map((part, i) => {
            const v = primary(part);
            return (
              <div className={s.row} key={part.task}>
                <a href={"#" + part.task}>
                  {i + 1}. {titles[part.task]}
                </a>
                <b>
                  {v.label} · {format(v.value, v.unit)}
                </b>
              </div>
            );
          })}
          {focus && (
            <div className={s.note}>
              <b>Fokus berikutnya · {titles[focus.task]}</b>
              <p>{focus.advice}</p>
              <Link href={"/latihan/" + path[focus.task]}>Buka latihan →</Link>
            </div>
          )}
          <small>
            Bandingkan setiap kemampuan dengan sesi sejenis. Urutan dan jeda
            dapat memengaruhi hasil.
          </small>
        </section>
      )}
      {session.parts.map((part, i) => {
        const metric = primary(part);
        const previous = prior
          .map((r) => primary(r.parts[i]).value)
          .filter((v): v is number => v !== null);
        return (
          <section id={part.task} className={s.card} key={part.task}>
            <div className={s.row}>
              <h2>{titles[part.task]}</h2>
              <small>{part.input}</small>
            </div>
            {!session.interrupted && previous.length === 3 && (
              <p>
                Median tiga sesi sebelumnya · {metric.label.toLowerCase()}{" "}
                <b>{format(median(previous), metric.unit)}</b>
              </p>
            )}
            {part.task === "memory" ? (
              <RecallReport part={part} />
            ) : part.task === "rule" ? (
              <RuleReport part={part} />
            ) : (
              <Pace part={part} />
            )}
            {session.mode === "battery" && (
              <Link href={"/latihan/" + path[part.task]}>
                Latih subtes ini secara terpisah →
              </Link>
            )}
          </section>
        );
      })}
      <small>
        Hasil latihan pribadi. Tidak ada nilai kelulusan atau interpretasi
        klinis.
      </small>
    </div>
  );
}
