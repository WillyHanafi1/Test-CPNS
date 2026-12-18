"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  LayoutGrid,
  RotateCcw,
  Trophy,
  X,
} from "lucide-react";
import AppShell, { Loading, ErrorPanel } from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import { ResultReferralOffer } from "@/components/ReferralOffers";
import { ResultRanking } from "./ResultRanking";
import { useReportUsage } from "./useReportUsage";
import {
  AnalysisStatus,
  groupLabel,
  longest,
  QuestionActivity,
  useExamAnalysis,
} from "./ExamAnalysis";
import { EvaluationPanel } from "./EvaluationPanel";
import { ThresholdComparison } from "./ThresholdComparison";
import {
  Practice,
  Reflection,
  StudyError,
  StudyProgress,
  useStudy,
} from "./Study";
import {
  paceKey,
  paceLabels,
  reliable,
  topicName,
  type PaceKey,
} from "./evaluation";
import {
  activityKey,
  activityRetryDelay,
  processingActivityDelay,
  syncActivity,
} from "./activity";
import { useResource } from "@/lib/useResource";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import Modal from "@/components/Modal";
import { useExamStore } from "@/store/useExamStore";
import {
  ExamText,
  ImageDialog,
  QuestionActions,
  QuestionImage,
  QuestionNavigator,
  ReviewChoices,
  reviewOutcome,
  segments,
  segmentNames,
  type ExamImage,
  type ReviewQuestion,
} from "./ExamLayout";
import { resolveExamShortcut } from "./shortcuts";
import styles from "./exam.module.css";

type Result = {
  status: string;
  package_id: string;
  package_title?: string | null;
  can_repeat?: boolean;
  revision_id?: string | null;
  ranking_available?: boolean;
  total_score: number;
  score_twk: number;
  score_tiu: number;
  score_tkp: number;
  is_passed: boolean;
  passing_grades?: Record<string, number>;
  answers?: Record<string, string>;
};

type Review = {
  revision_id?: string | null;
  package_title: string;
  questions: ReviewQuestion[];
};

const statusFilters = [
  ["all", "Semua"],
  ["needs-review", "Perlu Ditinjau"],
  ["wrong", "Salah"],
  ["blank", "Kosong"],
  ["partial", "TKP < 5"],
] as const;
const activityFilters = [
  ["longest", "Paling lama"],
  ["changed", "Direvisi"],
  ["doubted", "Pernah ragu"],
  ["skipped", "Sempat dilewati"],
] as const;
const studyFilters = [
  ["saved", "Disimpan"],
  ["unresolved", "Pelajari lagi"],
  ["understood", "Dipahami"],
] as const;
const filters = [
  ...statusFilters,
  ...activityFilters,
  ...studyFilters,
] as const;
type ReviewFilter = (typeof filters)[number][0];
type SegmentFilter = "ALL" | (typeof segments)[number];
const segmentOptions: readonly SegmentFilter[] = ["ALL", ...segments];
const RESULT_POLL_SLOW_MS = 60000;
const FINAL_ACTIVITY_MAX_ATTEMPTS = 3;

export function resultPollDelay(attempt: number, random = Math.random): number {
  if (attempt <= 0) return 1000 + Math.floor(random() * 200);
  if (attempt === 1) return 2000 + Math.floor(random() * 300);
  if (attempt === 2) return 3000 + Math.floor(random() * 400);
  return 4500 + Math.floor(random() * 500);
}

export function ResultView({ id }: { id: string }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const ownerId = user?.id;
  const pending = useExamStore(
    (state) =>
      state.ownerId === ownerId &&
      state.sessionId === id &&
      Object.keys(state.pending).length > 0,
  );
  const unsubmittedCount = useExamStore((state) =>
    state.ownerId === ownerId && state.sessionId === id
      ? state.unsubmittedCount
      : 0,
  );
  const attemptTitle = useExamStore((state) =>
    state.ownerId === ownerId && state.sessionId === id ? state.title : "",
  );
  const { data, error, loading, refreshing, reload } = useResource<Result>(
    `/exam/result/${id}${pending ? "?include_answers=true" : ""}`,
    !!user,
  );
  const [slowId, setSlowId] = useState<string | null>(null);
  const slow = slowId === id;
  const processingStartedAt = useRef<number | null>(null);
  const processingSessionId = useRef<string | null>(null);
  const pollAttempt = useRef(0);
  const retryResult = useCallback(() => {
    processingStartedAt.current = null;
    processingSessionId.current = null;
    pollAttempt.current = 0;
    setSlowId(null);
    reload();
  }, [reload]);

  const done =
    data?.status === "finished" || data?.status === "already finished";
  const activityPhase = done
    ? "done"
    : data?.status === "processing"
      ? "processing"
      : null;

  useEffect(() => {
    if (ownerId && data?.answers)
      useExamStore.getState().recordSubmission(ownerId, id, data.answers);
  }, [data?.answers, id, ownerId]);
  useEffect(() => {
    if (!authLoading && !user)
      router.replace(
        `/login?next=${encodeURIComponent(`/session/${id}/result`)}`,
      );
  }, [user, authLoading, id, router]);
  useEffect(() => {
    if (!ownerId || !activityPhase) return;
    const key = activityKey(ownerId, id);
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flushOnLeave = () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", flushOnLeave);
      void syncActivity(key, id, true).catch(() => {});
    };
    const attemptSync = (attempt: number) => {
      if (cancelled) return;
      void syncActivity(key, id, true)
        .then(() => {
          window.removeEventListener("pagehide", flushOnLeave);
        })
        .catch(() => {
          if (cancelled || attempt >= FINAL_ACTIVITY_MAX_ATTEMPTS) return;
          timer = setTimeout(
            () => attemptSync(attempt + 1),
            activityRetryDelay(attempt),
          );
        });
    };
    if (activityPhase === "done") {
      attemptSync(1);
    } else {
      window.addEventListener("pagehide", flushOnLeave);
      timer = setTimeout(() => attemptSync(1), processingActivityDelay());
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("pagehide", flushOnLeave);
    };
  }, [ownerId, id, activityPhase]);
  useEffect(() => {
    if (data?.status !== "processing") {
      processingStartedAt.current = null;
      processingSessionId.current = null;
      pollAttempt.current = 0;
      return;
    }
    if (processingSessionId.current !== id) {
      processingSessionId.current = id;
      processingStartedAt.current = null;
      pollAttempt.current = 0;
    }
    if (slow || loading || refreshing) return;
    if (processingStartedAt.current === null) {
      processingStartedAt.current = Date.now();
      pollAttempt.current = 0;
    }
    const elapsed = Date.now() - processingStartedAt.current;
    const remaining = RESULT_POLL_SLOW_MS - elapsed;
    if (remaining <= 0) {
      const timer = setTimeout(() => setSlowId(id), 0);
      return () => clearTimeout(timer);
    }
    const delay = resultPollDelay(pollAttempt.current);
    if (delay >= remaining) {
      const timer = setTimeout(() => setSlowId(id), remaining);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      if (
        processingStartedAt.current !== null &&
        Date.now() - processingStartedAt.current >= RESULT_POLL_SLOW_MS
      ) {
        setSlowId(id);
        return;
      }
      pollAttempt.current += 1;
      reload();
    }, delay);
    return () => clearTimeout(timer);
  }, [data?.status, id, loading, refreshing, reload, slow]);

  const waiting = authLoading || !user || (!data && loading);
  const reviewUrl = `/session/${id}/review`;
  useReportUsage(done && !waiting && !error, reviewUrl);
  const title = data?.package_title || attemptTitle;
  const leaderboardUrl =
    data?.ranking_available && data.revision_id
      ? `/leaderboard?${new URLSearchParams({
          package_id: data.package_id,
          revision_id: data.revision_id,
        })}`
      : null;
  const breadcrumbItems = [
    { name: "Paket Soal", path: "/catalog" },
    ...(data?.package_id
      ? [{ name: title || "Detail Paket", path: `/catalog/${data.package_id}` }]
      : []),
    { name: "Hasil", path: `/session/${id}/result` },
  ];
  const segmentMax = { TWK: 150, TIU: 175, TKP: 225 } as const;

  return (
    <AppShell>
      <Breadcrumbs items={breadcrumbItems} />
      <header className={styles.resultHeading}>
        <h1>Hasil Latihan</h1>
        {title && <p>{title}</p>}
      </header>
      <div className="stack">
        {unsubmittedCount > 0 && (
          <p className="notice notice-warning" role="status">
            {unsubmittedCount} pilihan terakhir dari tab ini belum tercatat saat
            ujian dikumpulkan. Hasil dihitung dari jawaban yang diterima server.
          </p>
        )}
        {waiting ? (
          <Loading label="Memuat hasil latihan…" />
        ) : error ? (
          <ErrorPanel message={error} retry={retryResult} />
        ) : done && data ? (
          <>
            <section className={styles.resultHero} aria-label="Ringkasan nilai">
              <div>
                <p>Skor total</p>
                <div className={styles.resultTotalRow}>
                  <strong>{data.total_score}</strong>
                  <span className={styles.resultTotalMax}>/ 550</span>
                </div>
                <a className={styles.scoreReviewLink} href="#analysis">
                  Pola pengerjaan ↓
                </a>
              </div>
              <span
                className={`badge ${data.is_passed ? "badge-green" : "badge-amber"}`}
              >
                {data.is_passed
                  ? "Lulus Passing Grade"
                  : "Belum Lulus Passing Grade"}
              </span>
            </section>
            <div className={styles.scoreCards}>
              {segments.map((segment) => {
                const value = {
                  TWK: data.score_twk,
                  TIU: data.score_tiu,
                  TKP: data.score_tkp,
                }[segment];
                const target =
                  data.passing_grades?.[segment] ??
                  { TWK: 65, TIU: 80, TKP: 166 }[segment];
                const max = segmentMax[segment];
                const met = value >= target;
                const diff = value - target;
                const fillPct = Math.min(100, Math.max(0, (value / max) * 100));
                const pgPct = Math.min(100, Math.max(0, (target / max) * 100));
                const guidePath = {
                  TWK: "/panduan/cara-cepat-twk",
                  TIU: "/panduan/cara-cepat-tiu",
                  TKP: "/panduan/cara-cepat-tkp",
                }[segment];
                return (
                  <section className={styles.scoreCard} key={segment}>
                    <div className={styles.scoreCardTop}>
                      <h2>
                        {segment} · {segmentNames[segment]}
                      </h2>
                      <div className={styles.scoreValueRow}>
                        <strong>{value}</strong>
                        <span className={styles.scoreMax}>/ {max}</span>
                      </div>
                    </div>
                    <div
                      className={styles.scoreBar}
                      role="img"
                      aria-label={`Skor ${segment} ${value} dari ${max}, passing grade ${target}`}
                    >
                      <span
                        className={styles.scoreBarFill}
                        data-met={met}
                        style={{ width: `${fillPct}%` }}
                      />
                      <span
                        className={styles.scoreBarPg}
                        style={{ left: `${pgPct}%` }}
                        title={`Passing Grade ${target}`}
                      />
                    </div>
                    <p className={styles.scoreMeta} data-met={met}>
                      {met ? (
                        <>
                          <Check size={14} aria-hidden="true" />
                          {diff > 0
                            ? `Lulus PG (+${diff} poin)`
                            : `Lulus PG (${target})`}
                        </>
                      ) : (
                        <>
                          <X size={14} aria-hidden="true" />
                          Kurang {Math.abs(diff)} poin (PG {target})
                        </>
                      )}
                    </p>
                    {!met && (
                      <div className={styles.scoreCardLinks}>
                        <Link
                          className={styles.scoreReviewLink}
                          href={`${reviewUrl}?segment=${segment}&filter=needs-review`}
                        >
                          Review {segment}{" "}
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                        <Link
                          className={styles.scoreGuideLink}
                          href={guidePath}
                        >
                          Panduan cepat
                        </Link>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
            <ThresholdComparison scores={data} />
            <div className={styles.resultActions}>
              <Link className="button" href={reviewUrl}>
                <BookOpen size={17} aria-hidden="true" /> Lihat Pembahasan
              </Link>
              {data.can_repeat && (
                <Link
                  className="button button-secondary"
                  href={`/catalog/${data.package_id}`}
                >
                  <RotateCcw size={16} aria-hidden="true" /> Ulangi Ujian
                </Link>
              )}
              {leaderboardUrl && (
                <Link className="button button-secondary" href={leaderboardUrl}>
                  <Trophy size={16} aria-hidden="true" /> Leaderboard
                </Link>
              )}
            </div>
            <section id="analysis" className={styles.analysisAnchor}>
              {ownerId && (
                <EvaluationPanel
                  key={id + ownerId}
                  session={id}
                  owner={ownerId}
                  scores={data}
                />
              )}
            </section>
            <Link
              className={styles.scoreReviewLink}
              href={`/analytics?session=${id}#perkembangan`}
            >
              Lihat perkembangan saya{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            {data.ranking_available && data.revision_id && (
              <ResultRanking
                packageId={data.package_id}
                revisionId={data.revision_id}
                score={data.total_score}
                isPassed={data.is_passed}
              />
            )}
            <ResultReferralOffer packageId={data.package_id} sessionId={id} />
            <p className="muted" style={{ fontSize: 13 }}>
              Passing Grade ini berlaku untuk simulasi. Untuk seleksi resmi,
              ikuti aturan tahun dan formasi yang kamu lamar.
            </p>
          </>
        ) : (
          <section className="panel stack">
            <h2>
              {data?.status === "ongoing"
                ? "Ujian belum dikumpulkan"
                : "Jawaban sudah dikumpulkan"}
            </h2>
            <p className="muted">
              {data?.status === "ongoing"
                ? "Kembali ke sesi untuk melanjutkan ujian."
                : slow
                  ? "Pemrosesan membutuhkan waktu lebih lama. Jawaban tetap tersimpan dan hasil bisa diperiksa dari riwayat."
                  : "Nilai sedang dihitung. Hasil akan muncul otomatis."}
            </p>
            <div className="inline">
              {data?.status === "ongoing" ? (
                <Link className="button" href={`/session/${id}`}>
                  Kembali ke Ujian
                </Link>
              ) : (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={retryResult}
                >
                  Periksa Hasil
                </button>
              )}
              <Link className="button button-secondary" href="/history">
                Riwayat
              </Link>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

export function ReviewView({
  id,
  initialTopic,
  initialPace,
  initialPractice,
  initialGroup,
  initialFilter,
  initialSegment,
  initialQuestion,
}: {
  id: string;
  initialGroup?: string;
  initialTopic?: string;
  initialPace?: string;
  initialPractice?: string;
  initialFilter?: string;
  initialSegment?: string;
  initialQuestion?: string;
}) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { data, error, loading, reload } = useResource<Review>(
    `/exam/session/${id}/review`,
    !!user,
  );
  const report = useExamAnalysis(id, data ? user?.id : undefined);
  const analysis = report.data;
  const study = useStudy(id, !!user && !!data);
  const [practice, setPractice] = useState(initialPractice === "1");
  const [groupCode, setGroupCode] = useState(() =>
    ["slow-low", "fast-low", "revision-loss", "blank"].find(
      (key) => key === initialGroup,
    ),
  );
  const [filter, setFilter] = useState<ReviewFilter>(() =>
    groupCode
      ? "all"
      : (filters.find(([key]) => key === initialFilter)?.[0] ?? "all"),
  );
  const [segmentFilter, setSegmentFilter] = useState<SegmentFilter>(() => {
    const normalized = initialSegment?.toUpperCase();
    return segmentOptions.find((seg) => seg === normalized) ?? "ALL";
  });
  const [active, setActive] = useState(initialQuestion);
  const [topic, setTopic] = useState(initialTopic ?? "");
  const [pace, setPace] = useState<PaceKey | undefined>(() =>
    (Object.keys(paceLabels) as PaceKey[]).find((k) => k === initialPace),
  );
  const [mapOpen, setMapOpen] = useState(false);
  const [reportQuestion, setReportQuestion] = useState<ReviewQuestion | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const [zoom, setZoom] = useState<ExamImage | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!authLoading && !user) {
      const next = `/session/${id}/review${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [user, authLoading, id, router]);

  const questions = data?.questions ?? [];
  const segmentQuestions =
    segmentFilter === "ALL"
      ? questions
      : questions.filter((question) => question.segment === segmentFilter);
  const topics = Array.from(
    new Set(segmentQuestions.map((q) => topicName(q.sub_category))),
  );
  const byTopic = segmentQuestions.filter(
    (q) => !topic || topicName(q.sub_category) === topic,
  );
  const segmentScoped = byTopic.filter((q) => {
    if (!pace || !reliable(analysis)) return true;
    const { selected, max } = reviewOutcome(q);
    return (
      paceKey(
        {
          points: selected?.score ?? null,
          max_points: max,
          segment: q.segment,
        },
        analysis?.questions[q.id]?.active_ms,
      ) === pace
    );
  });
  const slowest = longest(
    analysis,
    segmentFilter,
    new Set(segmentScoped.map((q) => q.id)),
  ).map(([id]) => id);
  function matches(question: ReviewQuestion, key: ReviewFilter) {
    const metrics = analysis?.questions[question.id];
    if (key === "longest") return slowest.includes(question.id);
    if (key === "changed") return !!metrics?.changes;
    if (key === "doubted") return !!metrics?.doubted;
    if (key === "skipped") return !!metrics?.skipped;
    const { status: outcome } = reviewOutcome(question);
    const entry = study.data?.entries[question.id];
    if (key === "saved") return !!entry?.saved;
    if (key === "understood") return !!entry?.understood;
    if (key === "unresolved")
      return !entry?.understood && (outcome !== "best" || !!entry?.saved);
    return (
      key === "all" ||
      (key === "needs-review" ? outcome !== "best" : outcome === key)
    );
  }
  const visibleFilters = [
    ...statusFilters,
    ...(analysis ? activityFilters : []),
    ...(study.data ? studyFilters : []),
  ];
  const waitingForStudy =
    !study.data && studyFilters.some(([key]) => key === filter);
  const group =
    (groupCode &&
      analysis?.insights?.review_groups?.find(
        (item) => item.code === groupCode && item.segment === segmentFilter,
      )) ||
    undefined;
  const waitingForActivity =
    !analysis &&
    (!!groupCode || activityFilters.some(([key]) => key === filter));
  const items = segmentScoped.filter((question) =>
    group
      ? group.question_ids.includes(question.id)
      : waitingForActivity || matches(question, filter),
  );
  if (group)
    items.sort(
      (a, b) =>
        group.question_ids.indexOf(a.id) - group.question_ids.indexOf(b.id),
    );
  if (!waitingForActivity && filter === "longest")
    items.sort((a, b) => slowest.indexOf(a.id) - slowest.indexOf(b.id));
  const q = items.find((question) => question.id === active) ?? items[0];
  const index = items.findIndex((question) => question.id === q?.id);
  const status = q && reviewOutcome(q);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      loading ||
      !data ||
      waitingForActivity ||
      waitingForStudy ||
      (pace && report.loading)
    )
      return;
    const params = new URLSearchParams();
    if (practice) params.set("practice", "1");
    if (group) params.set("group", group.code);
    if (topic) params.set("topic", topic);
    if (pace) params.set("pace", pace);
    if (filter !== "all") params.set("filter", filter);
    if (segmentFilter !== "ALL") params.set("segment", segmentFilter);
    if (q?.id) params.set("question", q.id);
    const qs = params.toString();
    const targetUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (targetUrl !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", targetUrl);
    }
  }, [
    filter,
    segmentFilter,
    q?.id,
    loading,
    data,
    waitingForActivity,
    waitingForStudy,
    report.loading,
    group,
    topic,
    pace,
    practice,
  ]);

  const goTo = useCallback((questionId: string) => {
    setActive(questionId);
    setMapOpen(false);
    requestAnimationFrame(() => {
      heading.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      heading.current?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => {
    if (
      authLoading ||
      !user ||
      loading ||
      mapOpen ||
      !!reportQuestion ||
      !!zoom ||
      practice
    )
      return;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveExamShortcut(event);
      if (!action) return;
      if (action.type === "prev" && index > 0) {
        event.preventDefault();
        goTo(items[index - 1].id);
      } else if (
        action.type === "next" &&
        index >= 0 &&
        index < items.length - 1
      ) {
        event.preventDefault();
        goTo(items[index + 1].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    authLoading,
    user,
    loading,
    practice,
    mapOpen,
    reportQuestion,
    zoom,
    index,
    items,
    goTo,
  ]);

  function openReport(question: ReviewQuestion) {
    setReportQuestion(question);
    setMessage("");
    setSent(false);
    setSendError("");
  }

  const navigator = q && (
    <QuestionNavigator
      items={items.map((question) => ({
        id: question.id,
        number: question.number,
        segment: question.segment,
        status: reviewOutcome(question).status,
      }))}
      active={q.id}
      current={`${items.length} dari ${questions.length} soal ditampilkan`}
      onSelect={goTo}
      review
    />
  );

  return (
    <AppShell hideFooter compact>
      <Breadcrumbs
        items={[
          { name: "Riwayat", path: "/history" },
          { name: "Hasil", path: `/session/${id}/result` },
          { name: "Pembahasan", path: `/session/${id}/review` },
        ]}
      />
      <header className={styles.reviewHeader}>
        <div className={styles.context} style={{ marginBlockEnd: 0 }}>
          <h1>Pembahasan</h1>
          {data?.package_title && <p>{data.package_title}</p>}
        </div>
        <Link
          className="button button-small button-secondary"
          href={`/session/${id}/result#analysis`}
        >
          <ArrowLeft size={15} aria-hidden="true" /> Kembali ke Hasil
        </Link>
      </header>
      {authLoading || !user || loading ? (
        <Loading label="Memuat pembahasan…" />
      ) : error ? (
        <ErrorPanel message={error} retry={reload} />
      ) : (
        <>
          {study.error && (!study.data || !q || practice) && (
            <StudyError study={study} />
          )}
          {waitingForStudy && study.loading ? (
            <Loading label="Memuat catatan belajar…" />
          ) : practice && (waitingForActivity || pace) && report.loading ? (
            <Loading label="Menyiapkan soal latihan…" />
          ) : practice &&
            items.length > 0 &&
            !waitingForActivity &&
            !waitingForStudy &&
            (!pace || reliable(analysis)) ? (
            <Practice
              items={items}
              zoom={setZoom}
              close={() => setPractice(false)}
            />
          ) : (
            <>
              <AnalysisStatus report={report} />
              {study.data &&
                !waitingForActivity &&
                (!pace || reliable(analysis)) && (
                  <StudyProgress
                    study={study}
                    questions={items}
                    practice={() => setPractice(true)}
                  />
                )}
              <div className="inline">
                <label className="inline">
                  Subtopik
                  <select
                    value={topic}
                    style={{ maxWidth: "min(16rem, 70vw)" }}
                    onChange={(e) => {
                      setGroupCode(undefined);
                      setTopic(e.target.value);
                      setActive(undefined);
                    }}
                  >
                    <option value="">Semua subtopik</option>
                    {topics.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                {(pace || reliable(analysis)) && (
                  <label className="inline">
                    Efisiensi
                    <select
                      value={pace ?? ""}
                      style={{ maxWidth: "min(18rem, 70vw)" }}
                      onChange={(e) => {
                        setGroupCode(undefined);
                        setPace(
                          (e.target.value || undefined) as PaceKey | undefined,
                        );
                        setActive(undefined);
                      }}
                    >
                      <option value="">Semua durasi</option>
                      {Object.entries(paceLabels).map(([k, name]) => (
                        <option key={k} value={k}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {pace && !reliable(analysis) && (
                <p role="status">
                  Filter efisiensi memerlukan waktu lengkap. Menampilkan soal
                  tanpa batasan durasi.
                </p>
              )}
              {waitingForActivity && (
                <p className="muted">
                  Filter aktivitas belum tersedia. Menampilkan semua soal di
                  segmen ini.
                </p>
              )}
              {group && (
                <div className={styles.priorityNav} role="status">
                  <span>
                    <strong>{groupLabel(group)}</strong> · {index + 1} dari{" "}
                    {items.length} soal prioritas
                  </span>
                  <button
                    className="button button-small button-secondary"
                    onClick={() => {
                      setGroupCode(undefined);
                      setFilter("all");
                      setSegmentFilter("ALL");
                    }}
                  >
                    Semua soal
                  </button>
                </div>
              )}
              <div className={styles.reviewBar}>
                <div
                  className="filters"
                  role="group"
                  aria-label="Filter status pembahasan"
                >
                  {visibleFilters.map(([key, name]) => {
                    const count = segmentScoped.filter((question) =>
                      matches(question, key),
                    ).length;
                    const isDisabled =
                      key !== "all" && count === 0 && filter !== key;
                    return (
                      <button
                        type="button"
                        className="filter"
                        key={key}
                        disabled={isDisabled}
                        aria-pressed={!group && filter === key}
                        onClick={() => {
                          setGroupCode(undefined);
                          setFilter(key);
                          if (key === "longest") setActive(undefined);
                        }}
                      >
                        {name}
                        <span className={styles.filterCount}>{count}</span>
                      </button>
                    );
                  })}
                </div>
                <div
                  className={`filters ${styles.segmentFilters}`}
                  role="group"
                  aria-label="Filter segmen soal"
                >
                  {segmentOptions.map((seg) => (
                    <button
                      type="button"
                      className="filter"
                      key={seg}
                      aria-pressed={segmentFilter === seg}
                      onClick={() => {
                        setGroupCode(undefined);
                        setSegmentFilter(seg);
                        setTopic("");
                      }}
                    >
                      {seg === "ALL" ? "Semua Segmen" : seg}
                    </button>
                  ))}
                </div>
              </div>
              {q && status ? (
                <div className={styles.workspace}>
                  <article
                    className={styles.question}
                    aria-labelledby="review-question"
                  >
                    <header className={styles.questionMeta}>
                      <h2
                        className={styles.questionLabel}
                        id="review-question"
                        ref={heading}
                        tabIndex={-1}
                      >
                        <strong>{q.segment}</strong>
                        {q.sub_category && (
                          <span className={styles.subCategory}>
                            {q.sub_category}
                          </span>
                        )}
                        <span>
                          Soal {q.number} dari {questions.length}
                        </span>
                      </h2>
                      <span
                        className={styles.reviewPoints}
                        data-status={status.status}
                      >
                        {!status.selected ? "Belum dijawab · " : ""}
                        {status.selected?.score ?? 0} / {status.max} poin
                      </span>
                    </header>
                    <QuestionActivity data={analysis} id={q.id} />
                    <div className={styles.prompt}>
                      <ExamText>{q.content}</ExamText>
                      {q.image_url && (
                        <QuestionImage
                          image={{
                            src: q.image_url,
                            label: `Gambar soal ${q.number}`,
                          }}
                          onZoom={setZoom}
                        />
                      )}
                    </div>
                    <ReviewChoices question={q} zoom={setZoom} />
                    <section
                      className={styles.discussion}
                      aria-labelledby="discussion-title"
                    >
                      <span className={styles.discussionIcon}>
                        <BookOpen size={19} aria-hidden="true" />
                      </span>
                      <div className={styles.discussionBody}>
                        <h3 id="discussion-title">Pembahasan soal</h3>
                        <ExamText onImageClick={setZoom}>
                          {q.discussion ||
                            "Pembahasan belum tersedia untuk soal ini."}
                        </ExamText>
                      </div>
                    </section>
                    {study.data && !study.loading && (
                      <Reflection
                        key={q.id}
                        study={study}
                        q={q}
                        optimal={status.status === "best"}
                      />
                    )}
                    <p className={styles.saveStatus}>
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        onClick={() => openReport(q)}
                      >
                        Laporkan masalah soal
                      </button>
                    </p>
                    <QuestionActions
                      previous={
                        index > 0 ? () => goTo(items[index - 1].id) : undefined
                      }
                      next={
                        index < items.length - 1
                          ? () => goTo(items[index + 1].id)
                          : undefined
                      }
                      openMap={() => setMapOpen(true)}
                    />
                    <p className={styles.shortcutHint}>
                      Pintasan keyboard: <kbd>←</kbd>/<kbd>→</kbd> pindah soal
                    </p>
                  </article>
                  <aside className={styles.navigator}>
                    <div className={styles.navHeading}>
                      <h2>Daftar soal</h2>
                      <LayoutGrid size={18} aria-hidden="true" />
                    </div>
                    {navigator}
                  </aside>
                </div>
              ) : (
                <section className="panel stack">
                  <h2>Tak ada soal yang cocok</h2>
                  <p className="muted">
                    Coba ubah filter status atau tampilkan semua segmen.
                  </p>
                  <div className="inline">
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        setGroupCode(undefined);
                        setTopic("");
                        setPace(undefined);
                        setPractice(false);
                        setFilter("all");
                        setSegmentFilter("ALL");
                      }}
                    >
                      Tampilkan semua soal
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}
      <Modal
        open={mapOpen}
        title="Daftar soal"
        onClose={() => setMapOpen(false)}
      >
        {mapOpen && navigator}
      </Modal>
      <Modal
        open={!!reportQuestion}
        title="Laporkan masalah soal"
        onClose={() => setReportQuestion(null)}
      >
        {sent ? (
          <p className="notice">
            Laporan terkirim. Terima kasih sudah membantu perbaikan soal.
          </p>
        ) : (
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!reportQuestion) return;
              setSending(true);
              setSendError("");
              try {
                await api("/user/feedback", {
                  method: "POST",
                  body: JSON.stringify({
                    category: "correction",
                    content: `Soal ${reportQuestion.number}: ${message}`,
                    path_context: `/session/${id}/review?question=${reportQuestion.id}${data?.revision_id ? `&revision=${data.revision_id}` : ""}`,
                  }),
                });
                setSent(true);
              } catch (e) {
                setSendError(
                  e instanceof Error ? e.message : "Laporan belum terkirim.",
                );
              } finally {
                setSending(false);
              }
            }}
          >
            <p className="muted">
              Konteks sesi dan soal {reportQuestion?.number} akan disertakan.
            </p>
            <label className="field">
              Apa yang perlu diperiksa?
              <textarea
                className="input"
                minLength={10}
                maxLength={3000}
                required
                rows={5}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </label>
            {sendError && <ErrorPanel message={sendError} />}
            <button type="submit" className="button" disabled={sending}>
              {sending ? "Mengirim…" : "Kirim laporan"}
            </button>
          </form>
        )}
      </Modal>
      <ImageDialog image={zoom} close={() => setZoom(null)} />
    </AppShell>
  );
}
