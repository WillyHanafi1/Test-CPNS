import Link from "next/link";
import { ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { useResource } from "@/lib/useResource";
import { AnalysisPanel, time, useExamAnalysis } from "./ExamAnalysis";
import {
  evaluationPlan,
  measures,
  reliable,
  reviewHref,
  type Evaluation,
  type ExamScores,
} from "./evaluation";
import styles from "./study.module.css";
import { ProgressPlan } from "./ProgressPlan";
import { paceKey, paceLabels, type PaceKey } from "./evaluation";

export function EvaluationPanel({
  session,
  owner,
  scores,
}: {
  session: string;
  owner: string;
  scores: ExamScores;
}) {
  const report = useExamAnalysis(session, owner, false);
  const official = useResource<Evaluation>(
    "/exam/session/" + session + "/evaluation",
    !!owner,
  );
  const rows = official.data?.questions;
  const a = report.data;
  const plan = rows?.length ? evaluationPlan(scores, rows, a) : null;
  const totals = rows && measures(rows, a);
  const tkp = rows?.filter((q) => q.segment === "TKP") ?? [];
  const priority = plan?.focus;
  const link = priority
    ? reviewHref(session, {
        segment: priority.segment,
        topic: priority.topic,
        filter: "needs-review",
      })
    : reviewHref(session, { filter: "needs-review" });
  const valid = reliable(a);
  return (
    <div className={styles.stack}>
      {official.error && (
        <div role="status" className="notice">
          Ringkasan jawaban belum tersedia.{" "}
          <button
            className="button button-small button-secondary"
            onClick={official.reload}
          >
            Muat ulang ringkasan
          </button>
        </div>
      )}
      {official.loading && (
        <p className="muted" role="status">
          Menyiapkan evaluasi…
        </p>
      )}
      {plan && rows && totals && (
        <section
          className={"panel " + styles.summary}
          aria-label="Evaluasi personal"
        >
          <div className={styles.heading}>
            <h2>
              <ChartNoAxesCombined size={21} aria-hidden="true" /> Evaluasi
              personal
            </h2>
            <span className={styles.tag}>
              {report.loading
                ? "Menyinkronkan waktu"
                : valid
                  ? "Waktu lengkap"
                  : a
                    ? "Waktu terbatas"
                    : report.error
                      ? "Waktu belum tersedia"
                      : "Tanpa catatan waktu"}
            </span>
          </div>
          {official.data?.legacy && (
            <p className="muted">
              Paket lama. Rincian mengikuti soal yang masih tersedia di
              pembahasan. Skor resmi tetap mengikuti hasil saat ujian.
            </p>
          )}
          <div className={styles.brief}>
            <div>
              <span>Hasil sesi</span>
              <h3>
                {plan.deficit
                  ? plan.deficit.segment +
                    " kurang " +
                    -plan.deficit.margin +
                    " poin dari ambang kelulusan"
                  : "Semua segmen mencapai ambang kelulusan"}
              </h3>
              <p>
                {totals.answered} dari {totals.total} soal dijawab ·{" "}
                {totals.blank} kosong.
                {plan.strength &&
                  " " +
                    plan.strength.segment +
                    (plan.strength.margin
                      ? " melampaui ambang sebesar " +
                        plan.strength.margin +
                        " poin."
                      : " tepat di ambang kelulusan.")}
                {valid &&
                  a &&
                  a.gains !== a.losses &&
                  " Revisi " +
                    (a.gains > a.losses ? "menambah " : "mengurangi ") +
                    Math.abs(a.gains - a.losses) +
                    " poin bersih."}
              </p>
            </div>
            <div>
              <span>Mulai dari sini</span>
              {priority ? (
                <>
                  <h3>
                    {priority.segment} · {priority.topic}
                  </h3>
                  <p>
                    {priority.best} dari {priority.total} soal meraih poin
                    maksimal.{" "}
                    {priority.blank > 0 && priority.blank + " belum dijawab."}
                  </p>
                  <Link
                    href={link}
                    className={styles.action}
                    data-priority-link
                  >
                    Bahas {priority.total - priority.best} soal subtopik ini{" "}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <>
                  <h3>
                    {plan.deficit || totals.earned !== scores.total_score
                      ? "Periksa pembahasan yang tersedia"
                      : "Seluruh poin diraih"}
                  </h3>
                  <p>Pertahankan ketepatan saat mencoba paket lain.</p>
                  <Link className={styles.action} href="/catalog">
                    Pilih paket berikutnya
                  </Link>
                </>
              )}
            </div>
          </div>
          <details data-print className={styles.fold}>
            <summary>Rincian jawaban dan poin TKP</summary>
            <div className={styles.grid}>
              {plan.stats.map((s) => (
                <div className={styles.tile} key={s.segment}>
                  <div className={styles.heading}>
                    <b>{s.segment}</b>
                    <strong>
                      {s.earned}/{s.max} poin
                    </strong>
                  </div>
                  <div className={styles.meter}>
                    <i style={{ width: s.percent + "%" }} />
                  </div>
                  <dl>
                    {[
                      [s.segment === "TKP" ? "Poin maksimal" : "Benar", s.best],
                      [s.segment === "TKP" ? "Poin sebagian" : "Salah", s.low],
                      ["Kosong", s.blank],
                      ["Waktu aktif", s.timed ? time(s.active) : "—"],
                      ["Median", s.median !== null ? time(s.median) : "—"],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <Link href={reviewHref(session, { segment: s.segment })}>
                    Bahas {s.segment}
                  </Link>
                </div>
              ))}
            </div>
            {!!tkp.length && (
              <div className={styles.distribution}>
                {[5, 4, 3, 2, 1, null].map((n) => (
                  <span key={n ?? "blank"}>
                    {n === null ? "Kosong" : n + " poin"}{" "}
                    <b>{tkp.filter((q) => q.points === n).length} soal</b>
                  </span>
                ))}
              </div>
            )}
            <p className="muted">
              Durasi dihitung saat soal terlihat. Median hanya memakai soal
              dengan waktu tercatat. {totals.timed} dari {totals.total} soal
              memiliki catatan waktu.
            </p>
          </details>
          <details data-print className={styles.fold}>
            <summary>Perolehan poin di {plan.topics.length} subtopik</summary>
            <p>
              Pilih subtopik untuk membuka soal terkait. Urutan berdasarkan
              selisih terhadap poin maksimal. Batang menunjukkan persentase poin
              yang diraih dari semua soal, termasuk yang kosong. Perhatikan
              jumlah soal sebelum menyimpulkan penguasaan materi.
            </p>
            <div className={styles.rows}>
              {plan.topics.map((t) => (
                <Link
                  key={JSON.stringify([t.segment, t.topic])}
                  prefetch={false}
                  href={reviewHref(session, {
                    segment: t.segment,
                    topic: t.topic,
                  })}
                >
                  <div className={styles.topicRow}>
                    <b>
                      {t.segment} · {t.topic}
                    </b>
                    <small>
                      {t.segment === "TKP"
                        ? t.earned +
                          "/" +
                          t.max +
                          " poin dari " +
                          t.total +
                          " soal"
                        : t.best + "/" + t.total + " benar"}{" "}
                      · {t.blank} kosong · Median{" "}
                      {t.median ? time(t.median) : "—"} ({t.timed} soal)
                    </small>
                    <div className={styles.meter} aria-hidden="true">
                      <i style={{ width: t.percent + "%" }} />
                    </div>
                  </div>
                  <strong>
                    {t.percent}% <ArrowUpRight size={14} />
                  </strong>
                </Link>
              ))}
            </div>
          </details>
          {valid && a && (
            <details data-print className={styles.fold}>
              <summary>Peta efisiensi pengerjaan</summary>
              <p>
                Cepat ≤20 detik. Lama mulai 75 detik untuk TWK dan TKP, 110
                detik untuk TIU. TKP bernilai 4 juga masuk kategori belum
                maksimal. Kelompok prioritas khusus TKP menyoroti nilai ≤3.
              </p>
              <div className={styles.rows}>
                {(Object.keys(paceLabels) as PaceKey[]).map((k) => {
                  const matches = rows.filter(
                    (q) => paceKey(q, a.questions[q.id]?.active_ms) === k,
                  );
                  if (!matches.length) return null;
                  const stats = measures(matches, a);
                  return (
                    <Link
                      key={k}
                      prefetch={false}
                      href={reviewHref(session, { pace: k })}
                    >
                      <div>
                        <b>{paceLabels[k]}</b>
                        <small>
                          {stats.timed
                            ? time(stats.active) + " aktif"
                            : "Durasi tidak tercatat"}
                        </small>
                      </div>
                      <strong>
                        {stats.total} soal <ArrowUpRight size={14} />
                      </strong>
                    </Link>
                  );
                })}
              </div>
            </details>
          )}
        </section>
      )}
      <AnalysisPanel
        session={session}
        owner={owner}
        report={report}
        secondaryOnly={!!plan?.fallback}
      />
      {rows?.length && plan && (
        <ProgressPlan
          session={session}
          rows={rows}
          analysis={a}
          legacy={!!official.data?.legacy}
          scores={scores}
          focus={priority}
        />
      )}
    </div>
  );
}
