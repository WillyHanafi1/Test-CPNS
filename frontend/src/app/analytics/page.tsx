"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell, {
  Loading,
  ErrorPanel,
  EmptyState,
} from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { SessionInfo, dateLabel } from "@/lib/api";
import { ThresholdTrend } from "@/features/exam/ThresholdComparison";
import styles from "./analytics.module.css";

type TopicMastery = {
  segment: string;
  sub_category: string;
  total_answered: number;
  points: number;
  maximum: number;
  correct_count: number;
  mastery_percentage: number;
};

type QuadrantTopic = {
  segment: string;
  topic: string;
  question_count: number;
  timed_count: number;
  session_count?: number;
  points: number;
  maximum: number;
  mastery_percentage: number;
  median_ms: number;
  avg_ms: number;
  threshold_ms: number;
  quadrant: "mastered" | "slow_accurate" | "fast_inaccurate" | "priority_focus";
  quadrant_label: string;
};

type BehaviorTrendItem = {
  session_id: string;
  package_title: string;
  date: string | null;
  total_score: number;
  is_passed: boolean;
  avg_sec_per_question: number | null;
  question_count: number;
  repeat?: boolean;
  net_revision_delta: number;
  complete: boolean;
};

type SegmentRevStat = {
  changed: number;
  improved: number;
  worsened: number;
  gains: number;
  losses: number;
  net: number;
};

type BehaviorAnalytics = {
  freshness?: { updated_at: string | null; pending: number };
  sessions_analyzed: number;
  complete_sessions: number;
  confidence: "none" | "initial" | "recurring";
  session_trend: BehaviorTrendItem[];
  quadrant_topics: QuadrantTopic[];
  revision_summary: {
    total_changed: number;
    improved: number;
    worsened: number;
    unchanged: number;
    gains: number;
    losses: number;
    net: number;
    by_segment: Record<string, SegmentRevStat>;
    note: string | null;
  };
  skip_summary: {
    skipped_count: number;
    revisited_count: number;
    answered_count: number;
    revisit_rate_pct: number;
  };
  profiles: {
    code: string;
    label: string;
    tone: string;
    is_recurring: boolean;
    session_count: number;
    detail: string;
  }[];
  recommendations: {
    kind: string;
    badge: string;
    title: string;
    reason: string;
    action_label: string;
    href: string;
  }[];
};

const QUADRANT_META = [
  {
    key: "priority_focus" as const,
    title: "Lambat & Belum Optimal",
    hint: "Prioritas utama: perkuat konsep sekaligus latih batas waktu.",
  },
  {
    key: "slow_accurate" as const,
    title: "Paham tapi Lambat",
    hint: "Penguasaan ≥70%, tetapi median waktu di atas target segmen — latih cara cepat.",
  },
  {
    key: "fast_inaccurate" as const,
    title: "Cepat tapi Kurang Teliti",
    hint: "Waktu cepat, namun perolehan poin <70% — waspadai kata kunci pengecoh.",
  },
  {
    key: "mastered" as const,
    title: "Cepat & Tepat",
    hint: "Penguasaan ≥70% dengan waktu efisien — pertahankan ritme ini.",
  },
];

function formatDurationMs(ms: number) {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec} dtk`;
  return `${Math.floor(sec / 60)}m ${sec % 60}d`;
}

function signedPoints(n: number) {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return "0";
}

export default function Progress() {
  return <Suspense fallback={<Loading />}><ProgressContent /></Suspense>;
}

function ProgressContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const session = useSearchParams().get("session");
  const [segmentFilter, setSegmentFilter] = useState("Semua");

  const sessions = useResource<SessionInfo[]>(
    "/exam/sessions/me?limit=20",
    !!user,
  );
  const mastery = useResource<TopicMastery[]>("/user/me/mastery", !!user);
  const weakPoints = useResource<TopicMastery[]>(
    "/user/me/weak-points",
    !!user,
  );
  const behavior = useResource<BehaviorAnalytics>(
    "/user/me/behavior-analytics",
    !!user,
  );

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login?next=/analytics");
  }, [authLoading, user, router]);

  const finished = (sessions.data || []).filter((s) => s.status === "finished");
  const chronological = [...finished].slice(0, 10).reverse();

  const bestScore = finished.length
    ? Math.max(...finished.map((s) => s.total_score))
    : 0;
  const avgTotal = finished.length
    ? Math.round(
        finished.reduce((acc, s) => acc + s.total_score, 0) / finished.length,
      )
    : 0;
  const avgTwk = finished.length
    ? Math.round(
        finished.reduce((acc, s) => acc + s.score_twk, 0) / finished.length,
      )
    : 0;
  const avgTiu = finished.length
    ? Math.round(
        finished.reduce((acc, s) => acc + s.score_tiu, 0) / finished.length,
      )
    : 0;
  const avgTkp = finished.length
    ? Math.round(
        finished.reduce((acc, s) => acc + s.score_tkp, 0) / finished.length,
      )
    : 0;
  const passedCount = finished.filter((s) => s.is_passed).length;

  const topics = (mastery.data || []).filter(
    (t) => segmentFilter === "Semua" || t.segment === segmentFilter,
  );
  const bData = behavior.data;
  const focused = bData?.session_trend?.find(row => row.session_id === session);
  const linked = session && finished.find(item => item.id === session);
  const pending = bData?.freshness?.pending ?? 0;
  const reloadBehavior = behavior.reload;
  const ready = !!bData;
  useEffect(() => {
    if (!session || !ready || location.hash !== "#perkembangan") return;
    document.getElementById("perkembangan")?.scrollIntoView({ block: "start" });
  }, [session, ready]);
  useEffect(() => {
    if (!pending || !session || focused) return;
    const timer = setInterval(() => {
      if (!document.hidden) reloadBehavior();
    }, 60000);
    return () => clearInterval(timer);
  }, [pending, session, focused, reloadBehavior]);
  const quadrantTopics = (bData?.quadrant_topics || []).filter(
    (t) => segmentFilter === "Semua" || t.segment === segmentFilter,
  );

  return (
    <AppShell
      title="Statistik & Topik"
      description="Lihat perkembangan skor dan topik yang masih perlu kamu latih."
    >
      {authLoading || sessions.loading ? (
        <Loading />
      ) : sessions.error ? (
        <ErrorPanel message={sessions.error} retry={sessions.reload} />
      ) : !finished.length ? (
        <EmptyState title="Belum ada latihan yang selesai">
          <p>
            Selesaikan satu paket latihan untuk melihat tren skor dan analisis
            penguasaan sub-topikmu di sini.
          </p>
          <Link className="button" href="/catalog">
            Pilih paket soal
          </Link>
        </EmptyState>
      ) : (
        <div className="stack">
          <section className="operations-grid">
            <div className="panel stack" style={{ gap: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>
                LATIHAN SELESAI
              </span>
              <strong className="metric-value">{finished.length}</strong>
              <span className="muted" style={{ fontSize: 13 }}>
                sesi terbaru tercatat
              </span>
            </div>
            <div className="panel stack" style={{ gap: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>
                SKOR TERBAIK
              </span>
              <strong className="metric-value">{bestScore}</strong>
              <span className="muted" style={{ fontSize: 13 }}>
                dari 550 poin maksimal
              </span>
            </div>
            <div className="panel stack" style={{ gap: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>
                RATA-RATA SKOR
              </span>
              <strong className="metric-value">{avgTotal}</strong>
              <span className="muted" style={{ fontSize: 13 }}>
                TWK {avgTwk} · TIU {avgTiu} · TKP {avgTkp}
              </span>
            </div>
            <div className="panel stack" style={{ gap: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>
                MEMENUHI PASSING GRADE
              </span>
              <strong className="metric-value">
                {passedCount} / {finished.length}
              </strong>
              <span className="muted" style={{ fontSize: 13 }}>
                mengikuti aturan setiap paket
              </span>
            </div>
          </section>

          <ThresholdTrend sessions={chronological} />
          <div className="two-column">
            <section className="panel stack">
              <div className="between">
                <div>
                  <h2>Tren {chronological.length} sesi terakhir</h2>
                  <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    Urutan dari sesi lebih awal ke sesi terbaru.
                  </p>
                </div>
                <Link className="muted" href="/history">
                  Riwayat lengkap →
                </Link>
              </div>
              <div className="stack" style={{ gap: 16 }}>
                {chronological.map((s) => {
                  const pct = Math.min(
                    100,
                    Math.max(4, Math.round((s.total_score / 550) * 100)),
                  );
                  return (
                    <div
                      key={s.id}
                      className="stack"
                      style={{
                        gap: 8,
                        paddingBottom: 14,
                        borderBottom: "1px solid var(--line)",
                      }}
                    >
                      <div className="between">
                        <div>
                          <strong>{s.package_title}</strong>
                          <p className="muted" style={{ fontSize: 12 }}>
                            {dateLabel(s.start_time)} · TWK {s.score_twk} · TIU{" "}
                            {s.score_tiu} · TKP {s.score_tkp}
                          </p>
                        </div>
                        <div className="inline">
                          <span
                            className={`badge ${s.is_passed ? "badge-green" : "badge-amber"}`}
                          >
                            {s.total_score} poin
                          </span>
                          <Link
                            className="button button-small button-secondary"
                            href={`/session/${s.id}/review`}
                          >
                            Pembahasan
                          </Link>
                        </div>
                      </div>
                      <progress
                        className="donation-progress"
                        style={{ margin: 0 }}
                        value={pct}
                        max={100}
                        aria-label={`Skor ${s.package_title}`}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <aside className="panel stack">
              <div>
                <p className="eyebrow">FOKUS BELAJAR BERIKUTNYA</p>
                <h2>Sub-topik yang perlu diperkuat</h2>
                <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                  Diurutkan dari persentase poin terendah agar kamu tahu bagian
                  mana yang sebaiknya dipelajari ulang.
                </p>
              </div>
              {weakPoints.loading ? (
                <Loading label="Memuat analisis topik…" />
              ) : !weakPoints.data?.length ? (
                <p className="muted">
                  Data sub-topik akan muncul setelah jawaban sesi tercatat.
                </p>
              ) : (
                <div className="stack" style={{ gap: 14 }}>
                  {weakPoints.data.map((w) => (
                    <div
                      key={`${w.segment}:${w.sub_category}`}
                      className="panel stack"
                      style={{ padding: 16, gap: 8 }}
                    >
                      <div className="between">
                        <span className="badge">{w.segment}</span>
                        <strong>{w.mastery_percentage}% poin</strong>
                      </div>
                      <strong>{w.sub_category}</strong>
                      <p className="muted" style={{ fontSize: 13 }}>
                        {w.points} dari {w.maximum} poin maksimal ({w.total_answered}{" "}
                        soal dijawab)
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <Link className="button button-secondary" href="/catalog">
                Latih paket soal lagi
              </Link>
            </aside>
          </div>

          <section className="panel stack">
            <div className="between" style={{ flexWrap: "wrap" }}>
              <div>
                <h2>Penguasaan per sub-topik</h2>
                <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  Dihitung dari poin jawaban aktual dibandingkan poin maksimal
                  pada setiap sub-materi.
                </p>
              </div>
              <div
                className="filters"
                style={{ margin: 0 }}
                aria-label="Filter segmen materi"
              >
                {["Semua", "TWK", "TIU", "TKP"].map((seg) => (
                  <button
                    type="button"
                    key={seg}
                    className="filter"
                    aria-pressed={segmentFilter === seg}
                    onClick={() => setSegmentFilter(seg)}
                  >
                    {seg}
                  </button>
                ))}
              </div>
            </div>

            {mastery.loading ? (
              <Loading label="Memuat hasil per topik…" />
            ) : mastery.error ? (
              <ErrorPanel message={mastery.error} retry={mastery.reload} />
            ) : !topics.length ? (
              <p className="muted">Belum ada data pada kategori ini.</p>
            ) : (
              <div className="stack" style={{ gap: 14 }}>
                {topics.map((t) => (
                  <div
                    key={`${t.segment}:${t.sub_category}`}
                    className="history-row"
                    style={{
                      paddingBottom: 12,
                      borderBottom: "1px solid var(--line)",
                    }}
                  >
                    <div>
                      <div className="inline">
                        <span className="badge badge-neutral">{t.segment}</span>
                        <strong>{t.sub_category}</strong>
                      </div>
                      <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                        {t.points} / {t.maximum} poin · {t.total_answered} soal
                        dijawab
                      </p>
                    </div>
                    <span
                      className={`badge ${t.mastery_percentage >= 70 ? "badge-green" : "badge-amber"}`}
                    >
                      {t.mastery_percentage}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div id="perkembangan" className={styles.freshness} role="status">
            {linked && <Link href={`/session/${linked.id}/result#analysis`}>← Kembali ke hasil {linked.package_title}</Link>}
            {focused && <p>Sesi pilihanmu ditandai di tabel perkembangan. <a href="#tren-waktu">Ke tabel ↓</a></p>}
            {linked && !focused && !pending && bData && <p>Sesi ini belum memiliki catatan di 10 sesi teranalisis terbaru.</p>}
            {pending > 0 && <>
              <span>{pending} sesi masih menunggu pembaruan analisis.</span>
              <button className="button button-small button-secondary" disabled={behavior.refreshing} onClick={reloadBehavior}>Perbarui</button>
            </>}
            {bData?.freshness?.updated_at && <small>Analisis terakhir diperbarui {new Date(bData.freshness.updated_at).toLocaleString("id-ID", {timeZone:"Asia/Jakarta"})} WIB</small>}
          </div>
          {behavior.error && (
            <ErrorPanel message="Analisis pola pengerjaan belum bisa dimuat." retry={behavior.reload} />
          )}
          {bData && bData.sessions_analyzed > 0 && (
            <>
              {bData.complete_sessions < bData.sessions_analyzed && (
                <p className="muted">
                  {bData.complete_sessions} dari {bData.sessions_analyzed} sesi memiliki
                  catatan lengkap. Sesi parsial hanya muncul di tabel perkembangan.
                </p>
              )}
              {bData.recommendations.length > 0 && (
                <section className="panel stack" aria-label="Rencana latihan personal">
                  <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <p className="eyebrow">RENCANA LATIHAN PERSONAL</p>
                      <h2>Prioritas latihan berikutnya</h2>
                      <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                        Disusun otomatis dari kombinasi kecepatan, akurasi sub-topik, dan kebiasaan revisimu.
                      </p>
                    </div>
                    <span className="badge badge-neutral">
                      Berbasis {bData.complete_sessions} sesi lengkap
                    </span>
                  </div>
                  <div className={styles.recGrid}>
                    {bData.recommendations.map((rec, idx) => (
                      <article key={`${rec.kind}-${idx}`} className={styles.recCard}>
                        <span className="badge">{rec.badge}</span>
                        <h3>{rec.title}</h3>
                        <p>{rec.reason}</p>
                        <Link href={rec.href} className={styles.recAction}>
                          {rec.action_label} →
                        </Link>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {bData.quadrant_topics.length > 0 && <section className="panel stack" aria-label="Matriks kecepatan dan penguasaan">
                <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <p className="eyebrow">KUADRAN KECEPATAN × AKURASI</p>
                    <h2>Peta efisiensi per sub-topik</h2>
                    <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                      Patokan latihan menggunakan median waktu TWK ≤45 dtk, TIU ≤65 dtk,
                      TKP ≤45 dtk dan minimal 70% poin pada soal dengan waktu tercatat.
                      Saran per topik memerlukan sedikitnya 5 soal dari 2 sesi lengkap.
                    </p>
                  </div>
                  <div className="filters" style={{ margin: 0 }}>
                    {["Semua", "TWK", "TIU", "TKP"].map((seg) => (
                      <button
                        type="button"
                        key={seg}
                        className="filter"
                        aria-pressed={segmentFilter === seg}
                        onClick={() => setSegmentFilter(seg)}
                      >
                        {seg}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={styles.quadrantGrid}>
                  {QUADRANT_META.map((meta) => {
                    const list = quadrantTopics.filter(
                      (t) => t.quadrant === meta.key,
                    );
                    return (
                      <div
                        key={meta.key}
                        className={styles.quadrantCard}
                        data-quadrant={meta.key}
                      >
                        <div className={styles.quadrantHeader}>
                          <h3>{meta.title}</h3>
                          <span className="badge badge-neutral">{list.length}</span>
                        </div>
                        <p className={styles.quadrantHint}>{meta.hint}</p>
                        {list.length === 0 ? (
                          <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                            Belum ada sub-topik pada kuadran ini.
                          </p>
                        ) : (
                          <div className={styles.topicList}>
                            {list.slice(0, 6).map((t) => (
                              <div
                                key={`${t.segment}:${t.topic}`}
                                className={styles.topicRow}
                              >
                                <div className={styles.topicMeta}>
                                  <span className="badge badge-neutral">
                                    {t.segment}
                                  </span>
                                  <span>{t.topic}</span>
                                  <small className="muted">{t.timed_count} soal{t.session_count != null && ` · ${t.session_count} sesi`}</small>
                                </div>
                                <div className={styles.topicNumbers}>
                                  <span>{formatDurationMs(t.median_ms)}</span>
                                  <span>{t.mastery_percentage}%</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>}

              <div className={styles.gridTwo}>
                <section className="panel stack">
                  <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <p className="eyebrow">KARAKTERISTIK PENGERJAAN</p>
                      <h2>Profil perilaku lintas tryout</h2>
                    </div>
                    <span
                      className={`badge ${bData.confidence === "recurring" ? "badge-green" : "badge-amber"}`}
                    >
                      {bData.confidence === "recurring"
                        ? `${bData.complete_sessions} sesi lengkap`
                        : bData.complete_sessions ? "Indikasi awal" : "Data belum lengkap"}
                    </span>
                  </div>
                  <div className={styles.profileList}>
                    {!bData.profiles.length && (
                      <p className="muted">Belum ada pola yang cukup kuat. Kebiasaan berulang ditampilkan jika pola yang sama muncul pada minimal tiga sesi lengkap.</p>
                    )}
                    {bData.profiles.map((p) => (
                      <div
                        key={p.code}
                        className={styles.profileItem}
                        data-tone={p.tone}
                      >
                        <strong>{p.label}</strong>
                        <small>{p.is_recurring ? "Berulang" : "Indikasi awal"} · {p.session_count} sesi</small>
                        <p>{p.detail}</p>
                      </div>
                    ))}
                  </div>
                  {bData.revision_summary.note && (
                    <p className="muted" style={{ fontSize: 13 }}>
                      {bData.revision_summary.note}
                    </p>
                  )}
                  <div className={styles.segRow}>
                    {(["TWK", "TIU", "TKP"] as const).map((seg) => {
                      const st = bData.revision_summary.by_segment[seg];
                      if (!st || st.changed === 0) return null;
                      return (
                        <span
                          key={seg}
                          className={styles.segChip}
                          data-sign={Math.sign(st.net)}
                        >
                          Revisi {seg}: {signedPoints(st.net)} poin ({st.changed}×)
                        </span>
                      );
                    })}
                  </div>
                  {bData.skip_summary.skipped_count > 0 && (
                    <p className="muted" style={{ fontSize: 13 }}>
                      Strategi melewati soal: {bData.skip_summary.revisited_count} dari{" "}
                      {bData.skip_summary.skipped_count} soal dilewati berhasil dibuka kembali (
                      {bData.skip_summary.revisit_rate_pct}%), {bData.skip_summary.answered_count}{" "}
                      akhirnya dijawab.
                    </p>
                  )}
                </section>

                <section className="panel stack">
                  <div>
                    <p className="eyebrow">TREN KECEPATAN & REVISI</p>
                    <h2 id="tren-waktu">Perkembangan {bData.session_trend.length} sesi teranalisis</h2>
                    <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                      Rata-rata hanya menghitung soal dengan waktu positif. Dampak revisi tersedia untuk sesi lengkap.
                    </p>
                  </div>
                  <div className={styles.trendTableWrap}>
                    <table className={styles.trendTable}>
                      <thead>
                        <tr>
                          <th>Sesi</th>
                          <th>Skor</th>
                          <th>Rata-rata/soal</th>
                          <th>Revisi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bData.session_trend.map((item) => (
                          <tr key={item.session_id} className={item.session_id === session ? styles.selected : undefined}>
                            <td>
                              <Link href={`/session/${item.session_id}/result`}>
                                <strong>{item.package_title}</strong>
                              </Link>
                              {item.session_id === session && <div>Sesi pilihanmu</div>}
                              {item.repeat && <small>Latihan ulang</small>}
                              {item.date && (
                                <div className="muted" style={{ fontSize: 11 }}>
                                  {dateLabel(item.date)}
                                  {!item.complete ? " · parsial" : ""}
                                </div>
                              )}
                            </td>
                            <td>{item.total_score}</td>
                            <td>{item.avg_sec_per_question == null ? "—" : `${item.avg_sec_per_question} dtk`}
                              <div>{item.question_count} soal</div>
                            </td>
                            <td>{item.complete ? signedPoints(item.net_revision_delta) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
