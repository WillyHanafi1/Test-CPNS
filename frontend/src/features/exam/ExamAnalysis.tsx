import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Timer } from "lucide-react";
import { api } from "@/lib/api";
import { activityKey, syncActivity } from "./activity";
import styles from "./analysis.module.css";

type Metrics = {
  visit_details?: {
    start_ms: number;
    end_ms: number;
    active_ms: number;
    after_last_choice_ms: number | null;
    next: number | null;
    actions: [number, string][];
  }[];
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
export type ReviewGroup = {
  code: "slow-low" | "fast-low" | "revision-loss" | "blank";
  segment: string;
  question_ids: string[];
  active_ms: number;
  delta: number | null;
  threshold_ms?: number;
};
type SessionInsights = {
  version?: number;
  review_groups?: ReviewGroup[];
  time_by_segment?: Record<
    string,
    {
      median_ms: number | null;
      timed_count: number;
      review_ms: number;
      wrong_ms: number;
      blank_ms: number;
    }
  >;
  skip_strategy?: { optimal_count: number; unrevisited_count: number };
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
  priorities?: {
    title: string;
    detail: string;
    segment: string;
    href: string;
  }[];
};
type PeerBenchmark = {
  median_ms: number | null;
  sample_size: number;
  correct_rate: number | null;
  attempts: number;
};
export type Analysis = {
  menu?: { map_ms: number; changed: number; same: number };
  quality?: {
    usable: boolean;
    reasons: string[];
    synced: boolean;
    observed: number;
    total: number;
    answered: number;
    matched: number;
  };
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

export function useExamAnalysis(
  session: string,
  owner?: string,
  includePeers = true,
) {
  const [report, setReport] = useState<{
    key: string;
    data?: Analysis;
    error?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);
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
          "/exam/session/" +
            session +
            "/analysis" +
            (includePeers ? "" : "?include_peers=false"),
          { priority: "low" },
        );
        if (!stopped) {
          if (analysis && analysis.version !== 1)
            throw new Error("Unsupported report");
          setReport({
            key,
            data: analysis ?? undefined,
            error: failed && !analysis,
          });
        }
      } catch {
        failed = true;
        if (!stopped)
          setReport((prev) =>
            prev?.key === key && prev.data ? prev : { key, error: true },
          );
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
  }, [key, session, includePeers, attempt]);
  const current = report?.key === key ? report : undefined;
  return {
    data: current?.data,
    loading: !current,
    error: current?.error,
    retry: () => {
      setReport(undefined);
      setAttempt((n) => n + 1);
    },
  };
}

export function AnalysisStatus({
  report,
}: {
  report: ReturnType<typeof useExamAnalysis>;
}) {
  if (report.data) return null;
  return (
    <div role="status" className="inline muted">
      {report.loading ? (
        "Memuat analisis…"
      ) : report.error ? (
        <>
          Analisis belum bisa dimuat.{" "}
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={report.retry}
          >
            Coba lagi
          </button>
        </>
      ) : (
        "Tidak ada catatan waktu untuk sesi ini."
      )}
    </div>
  );
}

export function time(ms: number) {
  if (ms > 0 && ms < 1000) return "<1 dtk";
  const seconds = Math.round(ms / 1000);
  return seconds < 60
    ? seconds + " dtk"
    : Math.floor(seconds / 60) + " mnt " + (seconds % 60) + " dtk";
}
const signed = (n: number) => (n > 0 ? "+" : "") + n;
const decimal = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function longest(data?: Analysis, segment = "ALL", eligible?: Set<string>) {
  return Object.entries(data?.questions ?? {})
    .filter(
      ([id, q]) =>
        (!eligible || eligible.has(id)) && q.active_ms > 0 && (segment === "ALL" || q.segment === segment),
    )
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
  const showRate = (b: Bucket) => b.end_ms - b.start_ms >= 60000;
  const peak = Math.max(1, ...buckets.filter(showRate).map(rate));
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
          paceInsight.answer_delta_rpm !== 0
            ? `, sementara jawaban baru ${
                paceInsight.answer_delta_rpm > 0 ? "naik" : "turun"
              } ${decimal(Math.abs(paceInsight.answer_delta_rpm))} soal/menit.`
            : "."}
        </p>
      ) : (
        paceInsight === undefined &&
        change !== null && (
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
      <p>
        Waktu termasuk jeda. Pilihan pertama di perangkat dihitung sekali per
        soal. Laju ditampilkan untuk interval minimal 1 menit.
      </p>
      <table>
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Pindah/menit</th>
            <th>Pindah soal</th>
            <th>Pilihan pertama</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.start_ms}>
              <th scope="row">
                {b.end_ms - b.start_ms < 60000
                  ? time(b.start_ms) + " +" + time(b.end_ms - b.start_ms)
                  : decimal(b.start_ms / 60000) +
                    "–" +
                    decimal(b.end_ms / 60000) +
                    " mnt"}
              </th>
              <td>
                {showRate(b) ? (
                  <div className={styles.rate}>
                    <span className={styles.track}>
                      <i style={{ width: (rate(b) / peak) * 100 + "%" }} />
                    </span>
                    {decimal(rate(b))}
                  </div>
                ) : (
                  "—"
                )}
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

export function groupLabel(group: ReviewGroup) {
  const outcome = group.segment === "TKP" ? "≤3 poin" : "salah";
  return {
    "slow-low": "Lama dan " + outcome,
    "fast-low": "Cepat dan " + outcome,
    "revision-loss": "Revisi mengurangi poin",
    blank: "Belum dijawab",
  }[group.code];
}

function GroupLink({
  group,
  base,
  primary,
}: {
  group: ReviewGroup;
  base: string;
  primary?: boolean;
}) {
  const { segment, code, question_ids: ids } = group;
  const params = new URLSearchParams({
    segment,
    group: code,
    question: ids[0],
  });
  const count = ids.length + " soal " + segment;
  const outcome =
    segment === "TKP" ? "bernilai maksimal 3 poin" : "masih salah";
  const description = {
    "slow-low":
      count + " yang " + outcome + " memakan " + time(group.active_ms) + ".",
    "fast-low":
      count + " dijawab dalam ≤20 detik per soal dan " + outcome + ".",
    "revision-loss":
      "Revisi pada " +
      count +
      " mengurangi " +
      Math.abs(group.delta ?? 0) +
      " poin.",
    blank: count + " belum dijawab.",
  }[code];
  const href = base + params.toString();
  if (!primary)
    return (
      <Link className={styles.row} href={href}>
        {count} · {groupLabel(group)} <ArrowUpRight size={16} />
      </Link>
    );
  return (
    <div className={styles.focus}>
      <span>Prioritas pembahasan</span>
      <h3>{description}</h3>
      {group.threshold_ms && (
        <p>
          Setiap soal terlihat setidaknya {time(group.threshold_ms)}. Mulai dari
          soal terlama.
        </p>
      )}
      <Link className="button button-small" href={href} data-priority-link>
        Tinjau {count} <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}

function Coverage({ data }: { data: Analysis }) {
  const quality = data.quality;
  if (quality?.usable ?? data.complete) return null;
  return (
    <div className={styles.notice} role="status">
      {quality?.reasons.includes("late_start")
        ? "Pencatatan dimulai terlambat."
        : quality?.reasons.includes("writer_changed")
          ? "Tab atau perangkat pengerjaan berganti."
          : quality?.reasons.includes("answer_mismatch")
            ? "Sebagian pilihan berbeda dari jawaban yang dinilai."
            : "Catatan sesi ini belum lengkap."}
      {quality && (
        <>
          {" "}
          Waktu tercatat pada {quality.observed} dari {quality.total} soal.
          Riwayat cocok untuk {quality.matched} dari {quality.answered} jawaban
          tersimpan.
        </>
      )}{" "}
      Nilai tetap mengikuti jawaban yang diterima server.
    </div>
  );
}

function visitMedian(visits: Analysis["visits"]) {
  const sorted = visits
    .slice(0, -1)
    .map(([, , ms]) => ms)
    .sort((a, b) => a - b);
  const n = sorted.length;
  return n
    ? time((sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2)
    : "—";
}

function VisitList({
  data,
  base,
  storageKey,
}: {
  data: Analysis;
  base: string;
  storageKey: string;
}) {
  const [page, setPage] = useState(() => {
    try {
      const value = Number(sessionStorage.getItem(storageKey));
      return Number.isInteger(value) &&
        value >= 0 &&
        value * 15 < data.visits.length
        ? value
        : 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, String(page));
    } catch {
      /* Optional. */
    }
  }, [storageKey, page]);
  const size = 15;
  const start = page * size;
  const end = Math.min(data.visits.length, start + size);
  const questions = new Map(
    Object.entries(data.questions).map(([id, q]) => [q.number, id]),
  );
  return (
    <details data-section="visits" className={styles.visits}>
      <summary>Urutan pengerjaan · {data.visits.length} kunjungan</summary>
      <p>
        {data.visits.length - 1} perpindahan · Median waktu aktif sebelum pindah{" "}
        {visitMedian(data.visits)}. Tanda + menunjukkan waktu mulai dari awal
        ujian. Durasi hanya mencakup waktu soal terlihat.
      </p>
      {data.menu && data.menu.map_ms > 0 && (
        <p>
          Daftar soal terbuka {time(data.menu.map_ms)} · {data.menu.changed}{" "}
          kali berpindah nomor · {data.menu.same} kali tetap di nomor yang sama.
          Waktu ini terpisah dari waktu aktif soal.
        </p>
      )}
      <ol start={start + 1}>
        {data.visits.slice(start, end).map(([number, at, duration], index) => (
          <li key={start + index}>
            <Link
              prefetch={false}
              className={styles.row}
              href={base + "question=" + questions.get(number)}
            >
              <span>
                Soal {number}{" "}
                {data.visits[start + index + 1]
                  ? "→ " + data.visits[start + index + 1][0]
                  : "· terakhir"}
              </span>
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
  report,
  secondaryOnly,
}: {
  session: string;
  owner?: string;
  report: ReturnType<typeof useExamAnalysis>;
  secondaryOnly: boolean;
}) {
  const data = report.data;
  if (!data) return <AnalysisStatus report={report} />;
  return (
    <SessionReport
      key={session}
      session={session}
      secondaryOnly={secondaryOnly}
      data={data}
      storageKey={activityKey(owner ?? "", session) + ":display"}
    />
  );
}

function SessionReport({
  data,
  session,
  storageKey,
  secondaryOnly,
}: {
  data: Analysis;
  session: string;
  storageKey: string;
  secondaryOnly: boolean;
}) {
  const usable = data.quality?.usable ?? data.complete;
  const groups = data.insights?.review_groups ?? [];
  const primary = secondaryOnly ? undefined : groups[0];
  const otherGroups = primary ? groups.slice(1) : groups;
  const legacy = !data.insights?.version || data.insights.version < 2;
  useEffect(() => {
    const root = document.getElementById("analysis");
    if (!root) return;
    const sections = Array.from(
      root.querySelectorAll<HTMLDetailsElement>("details[data-section]"),
    );
    function save() {
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify(
            sections
              .filter((node) => node.open)
              .map((node) => node.dataset.section),
          ),
        );
      } catch {
        /* Optional. */
      }
    }
    const returnKey = storageKey + ":return";
    function rememberLink(event: MouseEvent) {
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      save();
      try {
        sessionStorage.setItem(
          returnKey,
          JSON.stringify({
            href: link.getAttribute("href"),
            section: link.closest("details")?.dataset.section,
            top: link.getBoundingClientRect().top,
            at: Date.now(),
          }),
        );
      } catch {
        /* Optional. */
      }
    }
    let frame: number | undefined;
    try {
      const opened = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (Array.isArray(opened))
        sections.forEach((node) => {
          node.open = opened.includes(node.dataset.section);
        });
      const saved = JSON.parse(sessionStorage.getItem(returnKey) || "null");
      if (
        location.hash === "#analysis" &&
        saved &&
        Date.now() - saved.at < 3600000
      ) {
        const link = Array.from(root.querySelectorAll("a")).find(
          (node) =>
            node.getAttribute("href") === saved.href &&
            node.closest("details")?.dataset.section === saved.section,
        );
        if (link && Number.isFinite(saved.top))
          frame = requestAnimationFrame(() => {
            sessionStorage.removeItem(returnKey);
            link.focus({ preventScroll: true });
            const top = Math.min(
              window.innerHeight * 0.75,
              Math.max(90, saved.top),
            );
            window.scrollBy({
              top: link.getBoundingClientRect().top - top,
              behavior: "instant",
            });
          });
      }
    } catch {
      /* Optional. */
    }
    root.addEventListener("click", rememberLink, true);
    sections.forEach((node) => node.addEventListener("toggle", save));
    if (frame === undefined && location.hash === "#analysis")
      root.scrollIntoView({ block: "start" });
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      root.removeEventListener("click", rememberLink, true);
      sections.forEach((node) => node.removeEventListener("toggle", save));
    };
  }, [storageKey]);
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
          Waktu aktif menghitung saat soal terlihat, termasuk saat membaca.
          Catatan ini tidak memengaruhi nilai.
        </p>
        <Coverage data={data} />
      </header>
      <div className={styles.metrics}>
        <div>
          Waktu terpakai<strong>{time(data.elapsed_ms)}</strong>
        </div>
        <div>
          Soal terlihat<strong>{time(data.active_ms)}</strong>
        </div>
        <div>
          Revisi jawaban
          <strong data-sign={usable ? Math.sign(net) : undefined}>
            {!usable
              ? "Data terbatas"
              : questions.some((q) => q.delta !== null)
                ? signed(net) + " poin"
                : "Tidak ada"}
          </strong>
        </div>
      </div>
      {primary ? (
        <GroupLink group={primary} base={base} primary />
      ) : (
        !legacy && !secondaryOnly && (
          <div className={styles.links}>
            <span>{revisited} soal dibuka kembali.</span>
            <Link href={base + "filter=needs-review"}>
              Lihat soal yang perlu ditinjau
            </Link>
          </div>
        )
      )}
      <details data-section="time" open={legacy} className={styles.fold}>
        <summary>Waktu per segmen dan dampak revisi</summary>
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
            {Object.entries(data.insights?.time_by_segment ?? {}).map(
              ([segment, stat]) => (
                <p className={styles.segmentDetail} key={segment}>
                  <b>{segment}</b> · {stat.timed_count} soal tercatat · Median{" "}
                  {stat.median_ms == null ? "—" : time(stat.median_ms)}
                  <br />
                  Kunjungan ulang {time(stat.review_ms)} ·{" "}
                  {segment === "TKP" ? "≤3 poin" : "Salah"}{" "}
                  {time(stat.wrong_ms)} · Kosong {time(stat.blank_ms)}
                </p>
              ),
            )}
          </section>
          {usable && (
            <section>
              <h3>Dampak revisi jawaban</h3>
              <p>
                {questions.filter((q) => q.delta != null).length} soal direvisi
                · {questions.reduce((sum, q) => sum + q.changes, 0)} perubahan
                pilihan
              </p>
              <strong className={styles.total} data-sign={Math.sign(net)}>
                {signed(net)} poin
              </strong>
              <p>
                Pilihan pertama dibandingkan jawaban yang dinilai, termasuk
                bobot TKP.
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
              {data.complete &&
                !!data.insights?.revisions?.on_revisit?.count && (
                  <p>
                    Revisi terakhir saat kunjungan ulang pada{" "}
                    {data.insights.revisions.on_revisit.count} soal (
                    {signed(data.insights.revisions.on_revisit.net)} poin).
                  </p>
                )}
              {data.complete &&
                !!data.insights?.revisions?.last_ten_minutes?.count && (
                  <p>
                    Dalam 10 menit terakhir, revisi akhir pada{" "}
                    {data.insights.revisions.last_ten_minutes.count} soal{" "}
                    berdampak{" "}
                    {signed(data.insights.revisions.last_ten_minutes.net)} poin.{" "}
                    Soal ini juga bisa termasuk kunjungan ulang.
                  </p>
                )}
            </section>
          )}
        </div>
      </details>
      {otherGroups.length > 0 && (
        <details data-section="groups" className={styles.fold}>
          <summary>Prioritas lain ({otherGroups.length})</summary>
          <p>Satu soal dapat muncul di beberapa kelompok.</p>
          {otherGroups.map((group) => (
            <GroupLink
              key={group.segment + group.code}
              group={group}
              base={base}
            />
          ))}
        </details>
      )}
      <details data-section="strategy" className={styles.fold} open={legacy}>
        <summary>Strategi, revisi dan soal yang dilewati</summary>
        {usable &&
          data.insights &&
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
                      >
                        {trait.label} · {trait.evidence}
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
          {revisited} soal dibuka kembali. Dari {skipped.length} soal yang
          sempat dilewati tanpa jawaban, {skipped.filter((q) => q.final).length}{" "}
          akhirnya dijawab.
        </p>
        {data.insights?.skip_strategy && skipped.length > 0 && (
          <p>
            {data.insights.skip_strategy.optimal_count} meraih poin maksimal ·{" "}
            {data.insights.skip_strategy.unrevisited_count} tidak dibuka lagi.
          </p>
        )}
      </details>
      <details data-section="pace" className={styles.fold} open={legacy}>
        <summary>Ritme dan soal terlama</summary>
        <div className={styles.split}>
          <Pace
            buckets={data.buckets}
            paceInsight={usable ? data.insights?.pace : null}
          />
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
      </details>
      {!!data.visits?.length && (
        <VisitList data={data} base={base} storageKey={storageKey + ":page"} />
      )}
    </section>
  );
}

function VisitHistory({ item }: { item: Metrics }) {
  const [limit, setLimit] = useState(5);
  const visits = item.visit_details;
  if (!visits?.length) return null;
  return (
    <>
      <p>
        Mulai dan selesai dihitung dari awal ujian. Waktu aksi dihitung sejak
        awal kunjungan, tanpa jeda.
      </p>
      <ol className={styles.history}>
        {visits.slice(0, limit).map((visit, index) => (
          <li key={index}>
            <strong>
              {time(visit.active_ms)} aktif ·{" "}
              {visit.next == null
                ? "Kunjungan terakhir"
                : "Lanjut ke soal " + visit.next}
            </strong>
            <p>
              Mulai {time(visit.start_ms)} · Selesai {time(visit.end_ms)}
            </p>
            {visit.actions.length > 0 && (
              <p>
                {visit.actions
                  .map(([at, label]) => {
                    const action =
                      label === "flag"
                        ? "Tandai ragu"
                        : label === "clear"
                          ? "Hapus tanda ragu"
                          : "Pilih " + label;
                    return action + " (+" + time(at) + ")";
                  })
                  .join(" → ")}
              </p>
            )}
            {visit.after_last_choice_ms != null && (
              <p>
                Setelah pilihan terakhir di kunjungan ini ·{" "}
                {time(visit.after_last_choice_ms)}
              </p>
            )}
          </li>
        ))}
      </ol>
      {visits.length > limit && (
        <button
          className="button button-secondary button-small"
          onClick={() => setLimit((n) => n + 5)}
        >
          Kunjungan berikutnya
        </button>
      )}
    </>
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
      <>
        <Coverage data={data} />
        <p className="muted">
          Tidak ada aktivitas yang tercatat untuk soal ini.
        </p>
      </>
    );
  const first = item.first_answer_ms;
  const peer = data.benchmarks?.[id];
  const peerDiffMs =
    (data.quality?.usable ?? data.complete) &&
    item.active_ms > 0 &&
    peer &&
    peer.median_ms !== null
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
      <Coverage data={data} />
      <details className={styles.fold} open={!data.quality}>
        <summary>
          Riwayat pengerjaan
          {item.history.length
            ? " · " + item.history.slice(0, 8).join(" → ")
            : ""}
          {item.history.length > 8 && " …"}
          {item.delta != null && data.quality?.usable
            ? " · " + signed(item.delta) + " poin"
            : ""}
        </summary>
        <VisitHistory key={id} item={item} />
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
            )}{" "}
            · Percobaan pertama pada versi soal yang sama.
          </p>
        )}
        {!!item.history.length && (
          <p>
            Jawaban yang dinilai <strong>{item.final || "kosong"}</strong>
            {item.delta !== null && !data.quality && data.complete && (
              <strong data-sign={Math.sign(item.delta)}>
                {" "}
                · {signed(item.delta)} poin
              </strong>
            )}
            {item.history.at(-1) !== item.final &&
              " · Dampak revisi belum dapat dihitung."}
          </p>
        )}
      </details>
    </aside>
  );
}
