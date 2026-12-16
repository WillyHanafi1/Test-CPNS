import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Timer } from "lucide-react";
import { api } from "@/lib/api";
import { activityKey, syncActivity } from "./activity";
import styles from "./analysis.module.css";

type Metrics = {
  number: number;
  segment: string;
  active_ms: number;
  first_visit_ms: number;
  first_answer_ms: number | null;
  visits: number;
  changes: number;
  skipped: boolean;
  doubted: boolean;
  history: string[];
  final: string | null;
  delta: number | null;
};
type Bucket = {
  start_ms: number;
  end_ms: number;
  moves: number;
  first_answers: number;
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
  questions: Record<string, Metrics>;
};

export function useExamAnalysis(session: string, owner?: string) {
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
          "/exam/session/" + session + "/analysis",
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
  }, [key, session]);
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

function Pace({ buckets }: { buckets: Bucket[] }) {
  const rate = (b: Bucket) =>
    (b.moves * 60000) / Math.max(1, b.end_ms - b.start_ms);
  const peak = Math.max(1, ...buckets.map(rate));
  const full = buckets.filter((b) => b.end_ms - b.start_ms === 600000);
  const change =
    full.length > 1 ? rate(full[full.length - 1]) - rate(full[0]) : null;
  return (
    <section className={styles.pace}>
      <h3>Ritme pengerjaan</h3>
      {change !== null && (
        <p>
          Dari 10 menit pertama ke interval 10 menit penuh terakhir, laju
          perpindahan
          {change === 0
            ? " tetap."
            : (change > 0 ? " naik " : " turun ") +
              decimal(Math.abs(change)) +
              " kali/menit."}
        </p>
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
  const data = useExamAnalysis(session, owner);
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
        </section>
      </div>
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
        <Pace buckets={data.buckets} />
        <section>
          <h3>Soal paling lama</h3>
          <p>Pilih soal untuk melihat riwayat jawaban dan pembahasannya.</p>
          {longest(data).map(([id, q]) => (
            <Link
              key={id}
              href={base + "question=" + id}
              className={styles.row}
            >
              <span>
                Soal {q.number} · {q.segment}
              </span>
              <strong>{time(q.active_ms)}</strong>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          ))}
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
