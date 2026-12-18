"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarClock, ChevronRight, Target } from "lucide-react";
import AppShell, { ErrorPanel, Loading } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { useResource } from "@/lib/useResource";
import { reviewHref } from "@/features/exam/evaluation";
import { isProfile, profiles } from "@/features/exam/thresholds";
import styles from "./learning.module.css";

type Brief = { segment: string; topic: string; kind: "due" | "new" | "repeat" };
type Option = { text: string; score?: number; why?: string };
type Question = Brief & {
  id: string;
  prompt: string;
  options: Option[];
  choice: number | null;
  principle: string | null;
};
type Run = { size: number; questions: Question[]; completed: boolean };
type Status = {
  version: number;
  target: number;
  daily: { date: string; answered: number; points: number };
  deferred: boolean;
  due: number;
  next_due: string | null;
  run: Run | null;
};
type Focus = {
  source: string | null;
  segment: string | null;
  topic: string | null;
  goal: { segment: string; target: number } | null;
  pending: number;
  deficit: number;
  profile?: string;
  total_gap?: number;
};
type Plan = Status & { focus: Focus; preview: Brief[] };
type Change =
  | { action: "start"; source?: string }
  | { action: "answer"; question: string; choice: number }
  | { action: "resume" | "defer" };
const path = "/exam/learning/plan";
const labels = {
  new: "Soal baru",
  due: "Ulasan terjadwal",
  repeat: "Latihan ulang",
};
const prettyDate = (date: string) =>
  new Date(date + "T12:00:00+07:00").toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Jakarta",
  });
const answered = (run: Run) => run.questions.filter((q) => q.choice !== null);
const points = (q: Question) =>
  q.choice === null ? 0 : (q.options[q.choice]?.score ?? 0);

function useLearning(source?: string) {
  const resource = useResource<Plan>(
    path + (source ? "?source=" + encodeURIComponent(source) : ""),
  );
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState("");
  const [conflict, setConflict] = useState(false);
  const busy = saving || resource.refreshing;
  const plan = resource.data;
  const pending = useRef(false);
  async function send(change: Change) {
    if (!plan || pending.current || busy || conflict || resource.error)
      return false;
    pending.current = true;
    setSaving(true);
    setIssue("");
    try {
      const result = await api<Status>(path, {
        method: "POST",
        body: JSON.stringify({ ...change, version: plan.version }),
      });
      if (result.version !== plan.version + 1)
        throw new Error(
          "Progres belum terkonfirmasi. Muat ulang untuk memeriksanya.",
        );
      resource.setData({ ...plan, ...result });
      return true;
    } catch (e) {
      setConflict(e instanceof ApiError && e.status === 409);
      setIssue(
        e instanceof Error ? e.message : "Belum dapat menyimpan progres.",
      );
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  function refresh() {
    setConflict(false);
    setIssue("");
    resource.reload();
  }
  return {
    plan: plan?.daily && plan?.focus ? plan : null,
    loading: resource.loading,
    busy,
    blocked: busy || conflict || !!resource.error,
    error: resource.error || issue,
    send,
    refresh,
  };
}
type Learning = ReturnType<typeof useLearning>;

function Day({ plan }: { plan: Plan }) {
  const { daily, target } = plan;
  const complete = daily.answered >= target;
  return (
    <div className={styles.day}>
      <div className={styles.row}>
        <b>{complete ? "Target harian tercapai" : "Target hari ini"}</b>
        <span>
          {daily.answered > target
            ? `${daily.answered} soal · target ${target}`
            : `${daily.answered} dari ${target} soal`}{" "}
          · {prettyDate(daily.date)} WIB
        </span>
      </div>
      <progress
        aria-label="Progres latihan harian"
        max={target}
        value={Math.min(target, daily.answered)}
      />
      <small>
        {daily.answered > 0 &&
          `Poin latihan ${daily.points}/${daily.answered * 5} · `}
        {plan.due
          ? `${plan.due} soal jatuh tempo`
          : plan.next_due
            ? "Ulasan berikutnya " + prettyDate(plan.next_due)
            : "Belum ada ulasan terjadwal"}
      </small>
    </div>
  );
}

function Shortcuts({ focus }: { focus: Focus }) {
  if (!focus.source) return null;
  return (
    <div className={styles.links}>
      {focus.goal && (
        <span>
          <Target size={15} /> Target {focus.goal.segment} {focus.goal.target}{" "}
          poin
        </span>
      )}
      {focus.pending > 0 && (
        <Link href={reviewHref(focus.source, { filter: "unresolved" })}>
          {focus.pending} soal perlu dipelajari
        </Link>
      )}
      <Link href={"/session/" + focus.source + "/result#analysis"}>
        Buka evaluasi
      </Link>
    </div>
  );
}

function Issue({ state }: { state: Learning }) {
  return state.error ? (
    <div role="alert" className="notice">
      {state.error}{" "}
      <button
        className="button button-secondary button-small"
        onClick={state.refresh}
        disabled={state.busy}
      >
        Muat ulang progres
      </button>
    </div>
  ) : null;
}

function Defer({ state }: { state: Learning }) {
  const deferred = state.plan?.deferred;
  return (
    <button
      type="button"
      className="button button-small button-secondary"
      disabled={state.blocked}
      onClick={() => void state.send({ action: deferred ? "resume" : "defer" })}
    >
      {deferred ? "Belajar sekarang" : "Tunda sampai besok"}
    </button>
  );
}

export function LearningCard() {
  const state = useLearning();
  const p = state.plan;
  if (!p) return state.error ? <Issue state={state} /> : null;
  const active = p.run && !p.run.completed ? p.run : null;
  const first = active ? active.questions.at(-1) : p.preview[0];
  return (
    <section
      className={"panel " + styles.card}
      aria-label="Rencana belajar harian"
    >
      <div className={styles.row}>
        <div>
          <p className="eyebrow">RENCANA HARI INI</p>
          <h2>
            {p.deferred
              ? "Latihan ditunda sampai besok"
              : active
                ? "Lanjutkan set latihan"
                : first
                  ? first.segment + " · " + first.topic
                  : "Jadwal ulasanmu"}
          </h2>
        </div>
        <CalendarClock size={24} aria-hidden />
      </div>
      <Day plan={p} />
      <Shortcuts focus={p.focus} />
      <div className="inline">
        {!p.deferred && (
          <Link className="button button-small" href="/belajar">
            {active
              ? "Lanjutkan latihan"
              : p.daily.answered >= p.target
                ? "Lihat progres hari ini"
                : "Buka latihan adaptif"}
            <ArrowRight size={15} />
          </Link>
        )}
        {(active ||
          p.deferred ||
          (p.preview.length > 0 && p.daily.answered < p.target)) && (
          <Defer state={state} />
        )}
      </div>
      <Issue state={state} />
    </section>
  );
}

function Introduction({
  state,
  onBegin,
}: {
  state: Learning;
  onBegin: () => void;
}) {
  const p = state.plan!;
  const f = p.focus;
  const fresh = p.preview.filter((q) => q.kind === "new").length;
  const groups = new Map<string, Brief & { count: number }>();
  for (const item of p.preview) {
    const key = [item.segment, item.topic, item.kind].join("/");
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { ...item, count: 1 });
  }
  const mixed =
    f.segment &&
    p.preview.some(
      (q) =>
        q.kind === "new" &&
        (q.segment !== f.segment || (f.topic && q.topic !== f.topic)),
    );
  return (
    <section className={"panel " + styles.card}>
      <p className="eyebrow">LATIHAN ADAPTIF</p>
      <h2>
        {p.deferred
          ? "Ditunda sampai besok"
          : p.preview.length
            ? `${p.preview.length} soal untuk set berikutnya`
            : "Semua soal sudah dicoba"}
      </h2>
      {f.segment && (
        <p>
          Fokus dari hasil ujianmu{" "}
          <strong>
            {f.segment}
            {f.topic && " · " + f.topic}
          </strong>
          {f.deficit > 0 && ` (kurang ${f.deficit} poin dari ambang segmen)`}.
          {isProfile(f.profile) && <> Acuan latihan · {profiles[f.profile]}.</>}
          {!!f.total_gap && <> Skor total kurang {f.total_gap} poin.</>}
        </p>
      )}
      {p.preview.length > 0 ? (
        <>
          {(p.due > 0 || mixed) && (
            <p className="muted">
              {p.due > 0 && "Ulasan terjadwal didahulukan. "}
              {mixed && "Soal baru dipilih dari materi terdekat yang tersedia."}
            </p>
          )}
          <ul className={styles.preview}>
            {Array.from(groups, ([key, q]) => (
              <li key={key}>
                <span className={styles.num}>{q.count}×</span>
                <span>
                  <strong>{q.topic}</strong>
                  <small>{q.segment}</small>
                </span>
                <b className={styles.kind}>{labels[q.kind]}</b>
              </li>
            ))}
          </ul>
          <div className="inline">
            {!p.deferred && (
              <button
                type="button"
                className="button"
                disabled={state.blocked}
                onClick={onBegin}
              >
                {state.busy
                  ? "Menyimpan…"
                  : fresh
                    ? "Mulai set latihan"
                    : "Mulai pengulangan"}
                <ArrowRight size={16} />
              </button>
            )}
            <Defer state={state} />
          </div>
        </>
      ) : (
        <p>
          Ulasan akan tersedia sesuai jadwal. Kamu masih bisa mempelajari soal
          tersimpan atau mencoba paket lain.
        </p>
      )}
      <Shortcuts focus={f} />
    </section>
  );
}

function Feedback({ q }: { q: Question }) {
  if (q.choice === null) return null;
  const best = q.options.findIndex((o) => o.score === 5);
  const correct = q.choice === best;
  const primary = correct ? [best] : [q.choice, best];
  const others = q.options.map((_, i) => i).filter((i) => !primary.includes(i));
  function reason(i: number) {
    const o = q.options[i];
    return (
      <div key={i} data-best={i === best} className={styles.reason}>
        <div className={styles.row}>
          <b>
            {"ABCDE"[i]}
            {q.choice === i ? " · Jawabanmu" : i === best ? " · Terbaik" : ""}
          </b>
          <strong>{o.score} poin</strong>
        </div>
        <p>{o.text}</p>
        <p className="muted">{o.why}</p>
      </div>
    );
  }
  return (
    <div className={styles.feedback}>
      <div role="status" className={styles.takeaway}>
        <strong>
          {correct
            ? "Poin maksimal"
            : `Pilihanmu ${"ABCDE"[q.choice]} · Pilihan terbaik ${"ABCDE"[best]}`}{" "}
          · {points(q)}/5 poin
        </strong>
        <p>{q.principle}</p>
      </div>
      {primary.map(reason)}
      <details className={styles.detail}>
        <summary>Alasan {others.length} opsi lainnya</summary>
        <div className={styles.feedback}>{others.map(reason)}</div>
      </details>
    </div>
  );
}

function Recap({
  run,
  header,
}: {
  run: Run;
  header: React.Ref<HTMLHeadingElement>;
}) {
  const rows = answered(run);
  return (
    <section className={"panel " + styles.card} aria-label="Hasil latihan">
      <p className="eyebrow">SET SELESAI</p>
      <h2 ref={header} tabIndex={-1}>
        {rows.reduce((n, q) => n + points(q), 0)} dari {run.size * 5} poin
        latihan
      </h2>
      <p>
        {rows.filter((q) => points(q) === 5).length} dari {run.size} soal meraih
        poin maksimal. Nilai tryout tetap sama.
      </p>
      <div>
        {rows.map((q, i) => (
          <details className={styles.detail} key={q.id}>
            <summary>
              {i + 1}. {q.topic} · {points(q)}/5 poin
            </summary>
            <p className={styles.prompt}>{q.prompt}</p>
            <Feedback q={q} />
          </details>
        ))}
      </div>
    </section>
  );
}

function Session({ source }: { source?: string }) {
  const state = useLearning(source);
  const [feedback, setFeedback] = useState<string | null>(null);
  const p = state.plan;
  const header = useRef<HTMLHeadingElement>(null);
  function focusHeading() {
    requestAnimationFrame(() => {
      header.current?.focus({ preventScroll: true });
      header.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  if (state.loading) return <Loading label="Menyiapkan latihan…" />;
  if (!p)
    return (
      <div className="stack">
        <ErrorPanel
          message={state.error || "Rencana belum tersedia."}
          retry={state.refresh}
        />
        <Link href="/dashboard">Kembali ke dashboard</Link>
      </div>
    );
  const run = p.run;
  const reviewed = run?.questions.find(
    (q) => q.id === feedback && q.choice !== null,
  );
  const question =
    reviewed ?? (run && !run.completed ? run.questions.at(-1) : null);
  async function begin() {
    if (await state.send({ action: "start", source })) {
      setFeedback(null);
      focusHeading();
    }
  }
  async function pick(id: string, i: number) {
    if (await state.send({ action: "answer", question: id, choice: i })) {
      setFeedback(id);
      focusHeading();
    }
  }
  function advance() {
    setFeedback(null);
    if (run?.completed) state.refresh();
    focusHeading();
  }
  return (
    <div className={styles.shell}>
      <Day plan={p} />
      <Issue state={state} />
      {question && run ? (
        <section className={"panel " + styles.card} aria-label="Soal latihan">
          <div className={styles.row}>
            <span className="eyebrow">
              SOAL {run.questions.indexOf(question) + 1} DARI {run.size}
            </span>
            <span className={styles.kind}>{labels[question.kind]}</span>
          </div>
          <h2 ref={header} tabIndex={-1}>
            {question.segment} · {question.topic}
          </h2>
          <p className={styles.prompt}>{question.prompt}</p>
          {question.choice === null ? (
            <>
              <p className="muted">
                Pilih satu jawaban untuk melihat pembahasan.
              </p>
              <div className={styles.answers}>
                {question.options.map((o, i) => (
                  <button
                    key={i}
                    type="button"
                    className={styles.answer}
                    disabled={state.blocked}
                    onClick={() => void pick(question.id, i)}
                  >
                    <b>{"ABCDE"[i]}</b>
                    <span>{o.text}</span>
                  </button>
                ))}
              </div>
              <div className="inline">
                <Defer state={state} />
                {p.deferred && (
                  <Link href="/dashboard">Kembali ke dashboard</Link>
                )}
              </div>
              {p.deferred && (
                <small>
                  Progres tetap tersimpan. Menjawab sekarang akan membatalkan
                  penundaan.
                </small>
              )}
            </>
          ) : (
            <>
              <Feedback q={question} />
              <button type="button" className="button" onClick={advance}>
                {run.completed ? "Lihat hasil latihan" : "Soal berikutnya"}
                <ChevronRight size={16} />
              </button>
            </>
          )}
          {answered(run).length > 0 && !reviewed && (
            <details className={styles.detail}>
              <summary>Pembahasan sebelumnya</summary>
              {answered(run).map((q) => (
                <div key={q.id}>
                  <p className={styles.prompt}>{q.prompt}</p>
                  <Feedback q={q} />
                </div>
              ))}
            </details>
          )}
        </section>
      ) : (
        <>
          {run?.completed && <Recap run={run} header={header} />}
          <Introduction state={state} onBegin={() => void begin()} />
        </>
      )}
      <details className={styles.detail}>
        <summary>Bagaimana jadwal pengulangan bekerja?</summary>
        <p>
          Setiap soal baru kembali dua hari setelah dijawab. Jika kamu mendapat
          poin maksimal saat mengulang, soal kembali lima hari kemudian. Dua
          pengulangan maksimal menuntaskan jadwal soal itu. Bila poin belum
          maksimal, coba lagi setelah dua hari.
        </p>
        <p>
          Target harian diperbarui tengah malam WIB. Menunda tidak menghapus
          jawaban. Latihan ini memakai bank tersendiri dan tidak mengubah nilai
          atau peringkat ujian.
        </p>
      </details>
      <div className={styles.links}>
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/analytics">Lihat statistik</Link>
        <Link href="/catalog">Pilih tryout</Link>
      </div>
    </div>
  );
}

export function LearningPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const source = useSearchParams().get("source") || undefined;
  useEffect(() => {
    if (!loading && !user)
      router.replace(
        "/login?next=" +
          encodeURIComponent("/belajar" + window.location.search),
      );
  }, [loading, user, router]);
  return (
    <AppShell
      title="Latihan harian"
      description="Latihan singkat dari bank soal terpisah. Progres tersimpan di akunmu."
    >
      {loading || !user ? (
        <Loading />
      ) : (
        <Session key={user.id + ":" + (source || "")} source={source} />
      )}
    </AppShell>
  );
}
