import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Printer, Target } from "lucide-react";
import { type Analysis } from "./ExamAnalysis";
import {
  byTopic,
  grade,
  measures,
  priorities,
  reliable,
  reviewHref,
  scoreOf,
  subjects,
  topicName,
  type ExamScores,
  type Outcome,
  type Subject,
} from "./evaluation";
import {
  reasons,
  StudyError,
  useStudy,
  type Cause,
  type Goal,
  type Study,
} from "./Study";
import styles from "./study.module.css";

const suggestions: Record<Cause, string> = {
  concept:
    "Pelajari kembali konsep pada contoh yang salah, lalu coba tanpa melihat jawaban.",
  reading: "Tandai kata kunci dan baca ulang apa yang diminta sebelum memilih.",
  calculation:
    "Periksa satuan, tanda dan satu langkah hitung sebelum mengunci jawaban.",
  rush: "Sisihkan beberapa detik untuk mengecek pilihan awal.",
  doubt: "Saat merevisi, pastikan ada alasan konkret untuk mengganti pilihan.",
  time: "Tandai soal yang membuatmu tertahan dan sisakan waktu untuk kembali.",
  guess:
    "Kerjakan ulang soal tanpa melihat kunci dan jelaskan alasan pilihanmu.",
};
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const percent = (n: number, m: number) => (m ? Math.round((100 * n) / m) : 0);
type Props = {
  session: string;
  scores: ExamScores;
  rows: Outcome[];
  analysis?: Analysis;
  legacy: boolean;
  focus?: { segment: string; topic: string; gap: number };
};

function GoalEditor({
  study,
  rows,
  scores,
  recommended,
}: {
  study: Study;
  rows: Outcome[];
  scores: ExamScores;
  recommended: Subject;
}) {
  const initial = study.data?.goal;
  const limit = (segment: Subject) =>
    measures(rows.filter((q) => q.segment === segment)).max;
  const suggest = (segment: Subject) =>
    Math.min(
      limit(segment),
      Math.max(scoreOf(scores, segment) + 5, grade(scores, segment)),
    );
  const [segment, setSegment] = useState(initial?.segment ?? recommended);
  const [target, setTarget] = useState(
    String(initial?.target ?? suggest(segment)),
  );
  const [message, setMessage] = useState("");
  async function save(goal: Goal | null) {
    if (await study.save({ goal }))
      setMessage(
        goal ? "Target disimpan untuk evaluasi berikutnya." : "Target dihapus.",
      );
  }
  return (
    <form
      className={styles.goal}
      onSubmit={(e) => {
        e.preventDefault();
        void save({ segment, target: Number(target) });
      }}
    >
      <label>
        Segmen target
        <select
          disabled={study.busy || study.conflict}
          value={segment}
          onChange={(e) => {
            const s = e.target.value as Subject;
            setSegment(s);
            setTarget(String(suggest(s)));
            setMessage("");
          }}
        >
          {subjects
            .filter((s) => limit(s) > 0)
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
      </label>
      <label>
        Target poin (maks. {limit(segment)})
        <input
          type="number"
          disabled={study.busy || study.conflict}
          required
          min="1"
          max={limit(segment)}
          step="1"
          value={target}
          onChange={(e) => {
            setTarget(e.target.value);
            setMessage("");
          }}
        />
      </label>
      <button
        className="button button-small"
        disabled={study.busy || study.conflict}
      >
        Simpan target
      </button>
      {initial && (
        <button
          type="button"
          className="button button-small button-secondary"
          disabled={study.busy || study.conflict}
          onClick={() => save(null)}
        >
          Hapus target
        </button>
      )}
      <small role="status">
        {message ||
          (initial
            ? "Target tersimpan · " +
              initial.segment +
              " " +
              initial.target +
              " poin"
            : "Target pribadi tidak mengubah ambang kelulusan.")}
      </small>
    </form>
  );
}

function History({
  session,
  rows,
  scores,
  analysis,
  legacy,
  focus: recommendation,
}: Props) {
  const study = useStudy(session, true, true);
  const prior = study.data?.previous ?? [];
  const previous = prior[0];
  const entries = study.data?.entries ?? {};
  const saved = Object.values(entries).filter((e) => e.saved).length;
  const counts = new Map<Cause, number>();
  const sessions = new Map<Cause, number>();
  const recent = [
    Object.values(entries).flatMap((e) => (e.reason ? [e.reason] : [])),
    ...prior.map((s) => s.reasons),
  ];
  for (const list of recent) {
    for (const r of list) counts.set(r, (counts.get(r) ?? 0) + 1);
    for (const r of new Set(list)) sessions.set(r, (sessions.get(r) ?? 0) + 1);
  }
  const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const main = ranked[0]?.[0];
  const topics = byTopic(rows);
  const focus =
    previous?.passing_grades && !legacy
      ? priorities(
          previous,
          previous.topics.map((t) => ({
            ...t,
            topic: topicName(t.topic),
            gap: t.maximum - t.earned,
            percent: percent(t.earned, t.maximum),
          })),
        ).focus
      : undefined;
  const currentFocus = topics.find(
    (t) => t.segment === focus?.segment && t.topic === focus.topic,
  );
  const comparisons = topics
    .map((t) => {
      const matches = prior.flatMap((p) =>
        p.topics.filter(
          (r) => r.segment === t.segment && topicName(r.topic) === t.topic,
        ),
      );
      const earlier = matches.reduce((n, r) => n + r.earned, 0),
        maximum = matches.reduce((n, r) => n + r.maximum, 0);
      return {
        ...t,
        previous: percent(earlier, maximum),
        samples: matches.length,
        previousTotal: matches.reduce((n, r) => n + r.total, 0),
      };
    })
    .filter((t) => t.samples > 0 && !legacy && t.topic !== "Tanpa subtopik");
  const weak = comparisons.find(
    (t) =>
      t.percent < 70 &&
      t.previous < 70 &&
      t.samples >= 2 &&
      t.previousTotal >= 5,
  );
  const priority =
    subjects.find((s) => s === recommendation?.segment) ??
    subjects
      .filter((s) => rows.some((q) => q.segment === s))
      .sort(
        (a, b) =>
          scoreOf(scores, a) -
          grade(scores, a) -
          (scoreOf(scores, b) - grade(scores, b)),
      )[0];
  const goal = previous?.goal;
  const valid = reliable(analysis);
  const changes: [string, number, number][] = previous
    ? [
        ["Total", previous.total_score, scores.total_score],
        ...subjects.map((s): [string, number, number] => [
          s,
          scoreOf(previous, s),
          scoreOf(scores, s),
        ]),
      ]
    : [];
  if (previous && previous.blank != null && !legacy)
    changes.push(["Kosong", previous.blank, measures(rows).blank]);
  if (previous && valid && analysis && previous.revision_net != null)
    changes.push([
      "Revisi (poin)",
      previous.revision_net,
      analysis.gains - analysis.losses,
    ]);
  if (previous && valid)
    for (const s of subjects) {
      const current = measures(
        rows.filter((q) => q.segment === s),
        analysis,
      ).median;
      const past = previous.median_ms[s];
      if (current && past)
        changes.push([
          "Median " + s + " (dtk)",
          Math.round(past / 1000),
          Math.round(current / 1000),
        ]);
    }
  return (
    <div className={styles.stack}>
      <StudyError study={study} />
      {study.loading ? (
        <p>Memuat perkembangan…</p>
      ) : (
        study.data && (
          <>
            {previous ? (
              <>
                <p>
                  Dibandingkan dengan{" "}
                  <Link href={"/session/" + previous.id + "/result"}>
                    latihan{" "}
                    {new Date(previous.date).toLocaleDateString("id-ID")}
                  </Link>
                  .{" "}
                  {previous.same_revision
                    ? "Paket dan versi soal sama. Ingatan terhadap soal dapat memengaruhi kenaikan nilai."
                    : previous.same_package
                      ? "Paket sama dengan versi berbeda atau tanpa rekaman versi."
                      : "Paket berbeda. Tingkat kesulitan bisa berbeda."}
                </p>
                {focus && focus.topic !== "Tanpa subtopik" && (
                  <div className={styles.tile}>
                    <b>
                      Fokus sesi lalu · {focus.segment} · {focus.topic}
                    </b>
                    <span>
                      {currentFocus
                        ? `Porsi poin ${focus.percent}% (${focus.total} soal) → ${currentFocus.percent}% (${currentFocus.total} soal). Perubahan ${signed(currentFocus.percent - focus.percent)} poin persentase.`
                        : "Subtopik ini tidak diujikan pada sesi sekarang."}
                    </span>
                    <Link
                      href={reviewHref(currentFocus ? session : previous.id, {
                        segment: focus.segment,
                        topic: focus.topic,
                        practice: "1",
                      })}
                    >
                      Latih ulang fokus sesi lalu
                    </Link>
                  </div>
                )}
                {goal && (
                  <div className={styles.tile}>
                    <b>
                      Target sebelumnya · {goal.segment} {goal.target} poin
                    </b>
                    <span>
                      {scoreOf(scores, goal.segment) >= goal.target
                        ? "Tercapai"
                        : "Belum tercapai"}{" "}
                      · Nilai sekarang {scoreOf(scores, goal.segment)} (
                      {signed(scoreOf(scores, goal.segment) - goal.target)} dari
                      target)
                    </span>
                  </div>
                )}
                <div className={styles.compare}>
                  <table>
                    <caption>Perubahan hasil</caption>
                    <thead>
                      <tr>
                        <th>Metrik</th>
                        <th>Lalu</th>
                        <th>Kini</th>
                        <th>Selisih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {changes.map(([k, a, b]) => (
                        <tr key={k}>
                          <th>{k}</th>
                          <td>{a}</td>
                          <td>{b}</td>
                          <td>{signed(b - a)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!!comparisons.length && (
                  <div>
                    <h3>Perkembangan subtopik</h3>
                    <p>
                      Porsi poin sebelumnya digabung dari maksimal 5 sesi
                      terakhir, termasuk ujian ulang pada paket yang sama.
                      Panjang batang menunjukkan porsi poin sesi ini. Garis
                      tegak menandai porsi poin sebelumnya. Jumlah soal bisa
                      berbeda.
                    </p>
                    <div className={styles.rows}>
                      {comparisons.map((t) => (
                        <Link
                          prefetch={false}
                          key={JSON.stringify([t.segment, t.topic])}
                          href={reviewHref(session, {
                            topic: t.topic,
                            segment: t.segment,
                          })}
                        >
                          <div className={styles.topicRow}>
                            <b>
                              {t.segment} · {t.topic}
                            </b>
                            <small>
                              {t.previousTotal} soal dari {t.samples} sesi →{" "}
                              {t.total} soal sesi ini
                            </small>
                            <div className={styles.meter} aria-hidden="true">
                              <i style={{ width: t.percent + "%" }} />
                              <span
                                className={styles.historyMark}
                                style={{ left: t.previous + "%" }}
                              />
                            </div>
                          </div>
                          <strong>
                            {t.previous}% → {t.percent}%
                          </strong>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p>
                Ini sesi pertama yang dapat dibandingkan. Simpan target untuk
                mengevaluasi latihan berikutnya.
              </p>
            )}
            <div>
              <h3>Pola kesalahan yang kamu tandai</h3>
              {main ? (
                <>
                  <p>
                    {ranked
                      .map(
                        ([k, n]) =>
                          reasons[k] +
                          " · " +
                          n +
                          " soal dalam " +
                          sessions.get(k) +
                          " sesi",
                      )
                      .join(" / ")}
                  </p>
                  <p>{suggestions[main]}</p>
                </>
              ) : (
                <p>
                  Isi alasan kesalahan di pembahasan untuk melihat pola yang
                  berulang.
                </p>
              )}
            </div>
            {weak && (
              <p>
                Prioritas berulang · {weak.topic} ({weak.segment}) di bawah 70%
                poin pada sesi ini dan gabungan sesi sebelumnya.{" "}
                <Link
                  href={reviewHref(session, {
                    segment: weak.segment,
                    topic: weak.topic,
                    practice: "1",
                  })}
                >
                  Latih ulang subtopik
                </Link>
              </p>
            )}
            {!!saved && (
              <Link href={reviewHref(session, { filter: "saved" })}>
                Buka {saved} soal tersimpan
              </Link>
            )}
            {prior.some((p) => p.saved_count > 0) && (
              <div className={styles.rows}>
                <h3>Soal tersimpan dari latihan sebelumnya</h3>
                {prior
                  .filter((p) => p.saved_count > 0)
                  .map((p) => (
                    <Link
                      key={p.id}
                      href={reviewHref(p.id, { filter: "saved" })}
                    >
                      <b>
                        {new Date(p.date).toLocaleDateString("id-ID")} ·{" "}
                        {p.total_score} poin
                      </b>
                      <strong>{p.saved_count} soal →</strong>
                    </Link>
                  ))}
              </div>
            )}
            {priority && (
              <GoalEditor
                study={study}
                rows={rows}
                scores={scores}
                recommended={priority}
              />
            )}
          </>
        )
      )}
    </div>
  );
}

export function ProgressPlan(props: Props) {
  const { focus, session, rows, analysis } = props;
  const [expanded, setExpanded] = useState(false);
  const topic = focus
    ? { segment: focus.segment, topic: focus.topic }
    : undefined;
  const pending = rows.filter((q) => q.points !== q.max_points).length;
  return (
    <section className={"panel " + styles.summary} aria-label="Rencana belajar">
      <div className={styles.heading}>
        <h2>
          <Target size={20} /> Latihan berikutnya
        </h2>
        <button
          type="button"
          className="button button-small button-secondary no-print"
          onClick={() => {
            const folds = Array.from(
              document.querySelectorAll<HTMLDetailsElement>(
                "#analysis details[data-print]",
              ),
            ).filter((n) => !n.open);
            folds.forEach((n) => {
              n.open = true;
            });
            window.addEventListener(
              "afterprint",
              () =>
                folds.forEach((n) => {
                  n.open = false;
                }),
              { once: true },
            );
            window.print();
          }}
        >
          <Printer size={15} /> Cetak / Simpan PDF
        </button>
      </div>
      <div className={styles.brief}>
        <div>
          <span>01 · Tinjau</span>
          <h3>
            {pending
              ? pending + " soal belum meraih poin maksimal"
              : "Pertahankan ketepatan"}
          </h3>
          <p>
            {pending
              ? "Tandai penyebab kesalahan dan soal yang perlu diulang."
              : "Coba paket lain untuk memeriksa konsistensi."}
          </p>
          <Link
            className={styles.action}
            href={
              pending
                ? reviewHref(session, { filter: "needs-review" })
                : "/catalog"
            }
          >
            {pending ? "Tinjau " + pending + " soal" : "Pilih paket lain"}{" "}
            <ArrowRight size={15} />
          </Link>
        </div>
        <div>
          <span>02 · Latih</span>
          <h3>
            {focus ? focus.segment + " · " + focus.topic : "Latihan mandiri"}
          </h3>
          <p>
            {reliable(analysis) && analysis && analysis.losses > analysis.gains
              ? "Coba jawab ulang. Ubah pilihan saat menemukan bukti yang lebih kuat."
              : "Coba tanpa melihat kunci. Poin latihan tidak mengubah nilai ujian."}
          </p>
          <Link
            className={styles.action}
            href={reviewHref(session, { ...topic, practice: "1" })}
          >
            Ulangi soal paket <ArrowRight size={15} />
          </Link>
        </div>
      </div>
      <div className="between" style={{ gap: 12, flexWrap: "wrap" }}>
        <div>
          <h3>Uji dengan soal lain</h3>
          <p>
            Kerjakan set pendek dari bank latihan terpisah. Soal yang jatuh
            tempo didahulukan.
          </p>
        </div>
        <Link
          className="button button-small"
          href={"/belajar?source=" + encodeURIComponent(session)}
        >
          Latihan adaptif <ArrowRight size={15} />
        </Link>
      </div>
      <details
        className={styles.fold}
        onToggle={(e) => {
          if (e.currentTarget.open) setExpanded(true);
        }}
      >
        <summary>Bandingkan sesi dan atur target berikutnya</summary>
        {expanded && <History {...props} />}
      </details>
    </section>
  );
}
