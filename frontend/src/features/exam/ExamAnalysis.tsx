import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Timer } from "lucide-react";
import { api } from "@/lib/api";
import { activityKey, syncActivity } from "./activity";
import styles from "./analysis.module.css";

type Metrics = {
  number: number;
  segment: string;
  topic?: string | null;
  active_ms: number;
  first_visit_ms: number;
  first_answer_ms: number | null;
  visits: number;
  changes: number;
  skipped: boolean;
  doubted: boolean;
  history: string[];
  final: string | null;
  points?: number;
  max_points?: number;
  delta: number | null;
};
type Bucket = {
  start_ms: number;
  end_ms: number;
  moves: number;
  first_answers: number;
};
type SegmentRevision = {
  changed: number;
  improved: number;
  worsened: number;
  unchanged: number;
  gains: number;
  losses: number;
  net: number;
};
type SessionInsights = {
  pace?: {
    has_comparison: boolean;
    nav_start_rpm: number | null;
    nav_end_rpm: number | null;
    nav_delta_rpm: number | null;
    nav_pct_change: number | null;
    answer_start_rpm: number | null;
    answer_end_rpm: number | null;
    answer_delta_rpm: number | null;
    answer_pct_change: number | null;
    pattern: string;
  };
  revisions?: {
    total: number;
    improved: number;
    worsened: number;
    unchanged: number;
    gains: number;
    losses: number;
    net: number;
    by_segment: Record<string, SegmentRevision>;
    on_revisit?: { count: number; net: number };
    last_ten_minutes?: { count: number; net: number };
  };
  traits?: { code: string; label: string; tone: string; evidence: string }[];
  highlights?: string[];
  priorities?: { title: string; detail: string; segment: string; href: string }[];
};
type PeerBenchmark = {
  median_ms: number | null;
  sample_size: number;
  correct_rate: number | null;
  attempts: number;
};
type Analysis = {
  version: number;
  complete: boolean;
  active_ms: number;
  elapsed_ms: number;
  segments: Record<string, number>;
  gains: number;
  losses: number;
  unchanged: number;
  buckets: Bucket[];
  visits: [number, number, number][];
  insights?: SessionInsights;
  benchmarks?: Record<string, PeerBenchmark>;
  questions: Record<string, Metrics>;
};

export function useExamAnalysis(session: string, owner?: string, includePeers = true) {
  const [report, setReport] = useState<{ key: string; data: Analysis }>();
  const key = owner && activityKey(owner, session);
  useEffect(() => {
    if (!key) return;
    let stopped = false;
    let busy = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let retries = 0;
    const load = async () => {
      if (busy || stopped) return;
      busy = true;
      let failed = false;
      try {
        await syncActivity(key, session, true).catch(() => {
          failed = true;
        });
        if (stopped) return;
        const { analysis } = await api<{ analysis?: Analysis }>(
          "/exam/session/" + session + "/analysis" + (includePeers ? "" : "?include_peers=false"),
          { priority: "low" },
        );
        if (!stopped && analysis?.version === 1)
          setReport({ key, data: analysis });
      } catch {
        failed = true;
      } finally {
        busy = false;
        if (!stopped && failed && retries++ < 2)
          retry = setTimeout(load, 15000);
      }
    };
    void load();
    window.addEventListener("online", load);
    return () => {
      stopped = true;
      clearTimeout(retry);
      window.removeEventListener("online", load);
    };
  }, [key, session, includePeers]);
  return report && report.key === key ? report.data : undefined;
}

function time(ms: number) {
  if (ms > 0 && ms < 1000) return "<1 dtk";
  const seconds = Math.round(ms / 1000);
  return seconds < 60
    ? seconds + " dtk"
    : Math.floor(seconds / 60) + " mnt " + (seconds % 60) + " dtk";
}
const signed = (n: number) => (n > 0 ? "+" : "") + n;
const decimal = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function longest(data?: Analysis) {
  return Object.entries(data?.questions ?? {})
    .sort(([, a], [, b]) => b.active_ms - a.active_ms || a.number - b.number)
    .slice(0, 5);
}

function Pace({
  buckets,
  paceInsight,
}: {
  buckets: Bucket[];
  paceInsight?: SessionInsights["pace"] | null;
}) {
  const rate = (b: Bucket) =>
    (b.moves * 60000) / Math.max(1, b.end_ms - b.start_ms);
  const peak = Math.max(1, ...buckets.map(rate));
  const full = buckets.filter((b) => b.end_ms - b.start_ms === 600000);
  const change =
    full.length > 1 ? rate(full[full.length - 1]) - rate(full[0]) : null;
  return (
    <section className={styles.pace}>
      <h3>Ritme pengerjaan</h3>
      {paceInsight?.has_comparison && paceInsight.nav_pct_change !== null ? (
        <p>
          Dibandingkan rata-rata interval penuh sebelumnya, laju perpindahan
          pada 10 menit penuh terakhir
          {paceInsight.nav_pct_change === 0
            ? " stabil"
            : (paceInsight.nav_pct_change > 0 ? " naik " : " turun ") +
              Math.abs(paceInsight.nav_pct_change) +
              "%"}
          {paceInsight.answer_delta_rpm !== null &&
            paceInsight.answer_delta_rpm !== 0 ?
            `, sementara jawaban baru ${
              paceInsight.answer_delta_rpm > 0 ? "naik" : "turun"
            } ${decimal(Math.abs(paceInsight.answer_delta_rpm))} soal/menit.` : "."}
        </p>
      ) : (
        paceInsight === undefined && change !== null && (
          <p>
            Dari 10 menit pertama ke interval 10 menit penuh terakhir, laju
            perpindahan
            {change === 0
              ? " tetap."
              : (change > 0 ? " naik " : " turun ") +
                decimal(Math.abs(change)) +
                " kali/menit."}
          </p>
        )
      )}
      <p>Waktu termasuk jeda. Jawaban baru dihitung sekali per soal.</p>
      <table>
        <thead>
          <tr>
            <th>Menit</th>
            <th>Laju tiap menit</th>
            <th>Pindah soal</th>
            <th>Jawaban baru</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.start_ms}>
              <th scope="row">
                {b.start_ms / 60000}–
                {b.end_ms - b.start_ms < 3000
                  ? "<" + decimal(b.start_ms / 60000 + 0.1)
                  : decimal(b.end_ms / 60000)}
              </th>
              <td>
                <div className={styles.rate}>
                  <span className={styles.track}>
                    <i style={{ width: (rate(b) / peak) * 100 + "%" }} />
                  </span>
                  {decimal(rate(b))}
                </div>
              </td>
              <td>{b.moves}</td>
              <td>{b.first_answers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function VisitList({ data, base }: { data: Analysis; base: string }) {
  const [page, setPage] = useState(0);
  const size = 15;
  const start = page * size;
  const end = Math.min(data.visits.length, start + size);
  const questions = new Map(
    Object.entries(data.questions).map(([id, q]) => [q.number, id]),
  );
  return (
    <details className={styles.visits}>
      <summary>Urutan pengerjaan · {data.visits.length} kunjungan</summary>
      <p>
        Waktu mulai dihitung dari awal ujian. Durasi aktif hanya mencakup
        kunjungan tersebut.
      </p>
      <ol start={start + 1}>
        {data.visits.slice(start, end).map(([number, at, duration], index) => (
          <li key={start + index}>
            <Link
              prefetch={false}
              className={styles.row}
              href={base + "question=" + questions.get(number)}
            >
              <span>Soal {number}</span>
              <span>+{time(at)}</span>
              <strong>{time(duration)}</strong>
            </Link>
          </li>
        ))}
      </ol>
      {data.visits.length > size && (
        <div className="inline">
          <button
            className="button button-small button-secondary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Sebelumnya
          </button>
          <span>
            {start + 1}–{end}
          </span>
          <button
            className="button button-small button-secondary"
            disabled={end === data.visits.length}
            onClick={() => setPage(page + 1)}
          >
            Berikutnya
          </button>
        </div>
      )}
    </details>
  );
}

export function AnalysisPanel({
  session,
  owner,
}: {
  session: string;
  owner?: string;
}) {
  const data = useExamAnalysis(session, owner, false);
  if (!data || !Object.keys(data.questions).length) return null;
  const questions = Object.values(data.questions);
  const skipped = questions.filter((q) => q.skipped);
  const revisited = questions.filter((q) => q.visits > 1).length;
  const net = data.gains - data.losses;
  const base = "/session/" + session + "/review?";
  const segments = Object.entries(data.segments);
  return (
    <section
      className={"panel " + styles.panel}
      aria-labelledby="analysis-title"
    >
      <header>
        <h2 id="analysis-title">
          <Timer size={20} aria-hidden="true" /> Pola pengerjaan
        </h2>
        <p>
          Waktu aktif menghitung saat soal tampil di tab yang terlihat. Jeda
          membaca tetap terhitung. Catatan ini tidak memengaruhi nilai.
        </p>
        {!data.complete && (
          <p className={styles.notice}>
            Sebagian aktivitas belum terekam. Angka di bawah hanya mencakup data
            yang tersedia.
          </p>
        )}
      </header>
      <div className={styles.split}>
        <section>
          <h3>Waktu aktif</h3>
          <strong className={styles.total}>{time(data.active_ms)}</strong>
          <p>dari {time(data.elapsed_ms)} waktu ujian yang terpakai</p>
          <div className={styles.distribution} aria-hidden="true">
            {segments.map(([segment, value], index) => (
              <i
                key={segment}
                style={{
                  width: (value * 100) / (data.active_ms || 1) + "%",
                  background: "var(--chart-" + (index + 1) + ")",
                }}
              />
            ))}
          </div>
          {segments.map(([segment, value], index) => (
            <div className={styles.line} key={segment}>
              <span>
                <b style={{ color: "var(--chart-" + (index + 1) + ")" }}>●</b>{" "}
                {segment}
              </span>
              <strong>{time(value)}</strong>
            </div>
          ))}
        </section>
        <section>
          <h3>Dampak revisi jawaban</h3>
          <strong className={styles.total} data-sign={Math.sign(net)}>
            {signed(net)} poin
          </strong>
          <p>
            Pilihan pertama dibandingkan jawaban yang dinilai, termasuk bobot
            TKP.
          </p>
          <div className={styles.line}>
            <span>Poin bertambah</span>
            <strong>+{data.gains}</strong>
          </div>
          <div className={styles.line}>
            <span>Poin berkurang</span>
            <strong>{signed(-data.losses)}</strong>
          </div>
          <div className={styles.line}>
            <span>Nilai tetap setelah revisi</span>
            <strong>{data.unchanged} soal</strong>
          </div>
          {data.insights?.revisions?.by_segment &&
            Object.entries(data.insights.revisions.by_segment).some(
              ([, seg]) => seg.changed > 0,
            ) && (
              <div className={styles.segRevisions}>
                {Object.entries(data.insights.revisions.by_segment)
                  .filter(([, seg]) => seg.changed > 0)
                  .map(([segment, seg]) => (
                    <span
                      key={segment}
                      className={styles.pill}
                      data-sign={Math.sign(seg.net)}
                    >
                      {segment}: {signed(seg.net)} ({seg.changed}×)
                    </span>
                  ))}
              </div>
            )}
          {data.complete && !!data.insights?.revisions?.on_revisit?.count && (
            <p>Revisi terakhir saat kunjungan ulang pada {data.insights.revisions.on_revisit.count} soal
              {" "}({signed(data.insights.revisions.on_revisit.net)} poin).</p>
          )}
          {data.complete && !!data.insights?.revisions?.last_ten_minutes?.count && (
            <p>Dalam 10 menit terakhir, revisi akhir pada {data.insights.revisions.last_ten_minutes.count} soal
              {" "}berdampak {signed(data.insights.revisions.last_ten_minutes.net)} poin.
              {" "}Soal ini juga bisa termasuk kunjungan ulang.</p>
          )}
        </section>
      </div>
      {data.insights &&
        (!!data.insights.highlights?.length ||
          !!data.insights.traits?.length ||
          !!data.insights.priorities?.length) && (
          <section
            className={styles.insightsBox}
            aria-label="Evaluasi strategi pengerjaan"
          >
            <div className={styles.insightsHeader}>
              <h3>Evaluasi strategi pengerjaanmu</h3>
              {!!data.insights.traits?.length && (
                <div className={styles.traitList}>
                  {data.insights.traits.map((trait) => (
                    <span
                      key={trait.code}
                      className={styles.traitBadge}
                      data-tone={trait.tone}
                      title={trait.evidence}
                    >
                      {trait.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {!!data.insights.highlights?.length && (
              <ul className={styles.highlightList}>
                {data.insights.highlights.map((text, idx) => (
                  <li key={idx}>{text}</li>
                ))}
              </ul>
            )}
            {!!data.insights.priorities?.length && (
              <div className={styles.priorityGrid}>
                {data.insights.priorities.map((item, idx) => (
                  <div key={idx} className={styles.priorityCard}>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                    <Link href={item.href} className={styles.priorityLink}>
                      Pelajari panduan{" "}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      <div className={styles.links}>
        {[
          {
            filter: "changed",
            label: "soal direvisi",
            count: questions.filter((q) => q.changes).length,
          },
          {
            filter: "doubted",
            label: "pernah ragu",
            count: questions.filter((q) => q.doubted).length,
          },
          {
            filter: "skipped",
            label: "sempat dilewati",
            count: skipped.length,
          },
        ].map(({ filter, label, count }) =>
          count ? (
            <Link key={filter} href={base + "filter=" + filter}>
              {count} {label}
            </Link>
          ) : (
            <span key={filter}>0 {label}</span>
          ),
        )}
      </div>
      <p>
        {revisited} soal dibuka kembali. Dari {skipped.length} soal yang sempat
        dilewati tanpa jawaban, {skipped.filter((q) => q.final).length} akhirnya
        dijawab.
      </p>
      <div className={styles.split}>
        <Pace buckets={data.buckets} paceInsight={data.complete ? data.insights?.pace : null} />
        <section>
          <h3>Soal paling lama</h3>
          <p>Pilih soal untuk melihat riwayat jawaban dan pembahasannya.</p>
          {longest(data).map(([id, q]) => {
            const maxPts = q.max_points ?? 5;
            const outcomeLabel =
              q.points === undefined
                ? null
                : q.final === null
                  ? "Kosong"
                  : q.segment === "TKP"
                    ? `${q.points}/${maxPts}`
                    : q.points >= maxPts
                      ? "Benar"
                      : "Salah";
            const outcomeTone =
              q.points === undefined
                ? undefined
                : q.final === null
                  ? "neutral"
                  : q.points >= maxPts
                    ? "good"
                    : q.segment === "TKP" && q.points >= 4
                      ? "good"
                      : "bad";
            return (
              <Link
                key={id}
                href={base + "question=" + id}
                className={styles.row}
              >
                <span>
                  Soal {q.number} · {q.segment}
                </span>
                {outcomeLabel && (
                  <span
                    className={styles.outcomeTag}
                    data-outcome={outcomeTone}
                  >
                    {outcomeLabel}
                  </span>
                )}
                <strong>{time(q.active_ms)}</strong>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            );
          })}
        </section>
      </div>
      {!!data.visits?.length && <VisitList data={data} base={base} />}
    </section>
  );
}

export function QuestionActivity({
  data,
  id,
}: {
  data?: Analysis;
  id: string;
}) {
  if (!data) return null;
  const item = data.questions[id];
  if (!item)
    return (
      <p className="muted">Tidak ada aktivitas yang tercatat untuk soal ini.</p>
    );
  const first = item.first_answer_ms;
  const peer = data.benchmarks?.[id];
  const peerDiffMs =
    data.complete && item.active_ms > 0 && peer && peer.median_ms !== null
      ? item.active_ms - peer.median_ms
      : null;
  return (
    <aside className={styles.detail} aria-label="Aktivitas soal">
      <div>
        <strong>{time(item.active_ms)} aktif</strong>
        <span>{item.visits} kunjungan</span>
        <span>{item.changes} perubahan</span>
        {item.skipped && <span>Sempat dilewati</span>}
        {item.doubted && <span>Pernah ragu</span>}
      </div>
      <p>
        Kunjungan pertama {time(item.first_visit_ms)}
        {item.visits > 1 &&
          " · Kunjungan ulang " + time(item.active_ms - item.first_visit_ms)}
        {first !== null && (
          <>
            {" "}
            · Hingga pilihan pertama {time(first)} · Setelah memilih{" "}
            {time(item.active_ms - first)}
          </>
        )}
      </p>
      {peer && (peer.median_ms !== null || peer.correct_rate !== null) && (
        <p>
          {peer.median_ms !== null && (
            <>
              Median peserta lain <strong>{time(peer.median_ms)}</strong> (n=
              {peer.sample_size})
              {peerDiffMs !== null && Math.abs(peerDiffMs) >= 3000 && (
                <>
                  {" "}
                  · Kamu {time(Math.abs(peerDiffMs))}{" "}
                  {peerDiffMs > 0 ? "lebih lama" : "lebih cepat"}
                </>
              )}
            </>
          )}
          {peer.correct_rate !== null && (
            <>
              {peer.median_ms !== null ? " · " : ""}
              {Math.round(peer.correct_rate * 100)}% peserta lain meraih poin
              maksimal (n={peer.attempts})
            </>
          )}
          {" "}· Percobaan pertama pada versi soal yang sama.
        </p>
      )}
      {!!item.history.length && (
        <p>
          Urutan pilihan <strong>{item.history.join(" → ")}</strong>
          {item.delta !== null && (
            <strong data-sign={Math.sign(item.delta)}>
              {" "}
              · {signed(item.delta)} poin
            </strong>
          )}
          {item.history.at(-1) !== item.final &&
            " · Jawaban yang dinilai " + (item.final || "kosong")}
        </p>
      )}
      {!data.complete && <p>Catatan sesi ini belum lengkap.</p>}
    </aside>
  );
}
