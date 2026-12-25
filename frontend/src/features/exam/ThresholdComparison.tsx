"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, dateLabel, type SessionInfo } from "@/lib/api";
import { kepmenpanrb674Href } from "@/lib/references";
import { useResource } from "@/lib/useResource";
import type { ExamScores } from "./evaluation";
import {
  compare,
  difference,
  isProfile,
  metrics,
  profiles,
  type Profile,
  type Metric,
} from "./thresholds";
import styles from "./threshold.module.css";

const path = "/exam/learning/benchmark";
const signed = (n: number) => (n > 0 ? "+" + n : String(n));

type Preference = { profile: Profile };
type ResultScores = ExamScores & { revision_id?: string | null };
type Context = { scores: ResultScores } | { sessions: SessionInfo[] };

function Comparison({
  scores,
  profile,
}: {
  scores: ResultScores;
  profile: Profile;
}) {
  const result = compare(
    scores.revision_id === null ? { ...scores, passing_grades: null } : scores,
    profile,
  );
  if (!result) return <p>Ambang sesi ini tidak tersedia.</p>;
  return (
    <div className={styles.comparison} aria-live="polite">
      <strong>
        {result.met
          ? "Semua ambang tercapai"
          : "Masih ada ambang yang belum tercapai"}
      </strong>
      <div className={styles.values}>
        {result.details.map(({ metric, score, threshold, margin }) => (
          <div key={metric}>
            <b>
              {metric} {score}
            </b>
            <span>Ambang {threshold}</span>
            <strong data-met={margin >= 0}>
              {margin === 0
                ? "Tepat di ambang"
                : margin > 0
                  ? `Lebih ${margin} poin`
                  : `Kurang ${-margin} poin`}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function Trend({
  sessions,
  profile,
}: {
  sessions: SessionInfo[];
  profile: Profile;
}) {
  const options = metrics(profile);
  const [metric, setMetric] = useState<Metric>(options[0]);
  const rows = sessions.map((session) => ({
    session,
    value: difference(session, profile, metric),
  }));
  const comparable = rows.filter((r) => r.value !== null).length;
  const latest = rows.at(-1)?.value;
  const previous = rows.at(-2)?.value;
  const scale = Math.max(1, ...rows.map((r) => Math.abs(r.value?.margin ?? 0)));
  return (
    <>
      <div role="group" aria-label="Metrik grafik" className={styles.switches}>
        {options.map((key) => (
          <button
            key={key}
            type="button"
            className="filter"
            aria-pressed={key === metric}
            onClick={() => setMetric(key)}
          >
            {key}
          </button>
        ))}
      </div>
      <p className={styles.hint} aria-live="polite">
        {latest && previous && (
          <strong>
            Selisih {metric} dua sesi terakhir {signed(previous.margin)} →{" "}
            {signed(latest.margin)} poin.{" "}
          </strong>
        )}
        {comparable === 0
          ? "Ambang paket lama tidak tercatat. Pilih acuan tahun 2026 untuk membandingkan skor."
          : comparable === 1
            ? "Satu sesi menjadi titik awal. Perubahan terlihat setelah ada sesi pembanding."
            : "Dari sesi terdahulu ke terbaru. Panjang batang menunjukkan jarak poin dari ambang. Paket dapat berbeda tingkat kesulitan."}
        {sessions.some((s) => s.repeat) &&
          " Ingatan terhadap soal bisa memengaruhi hasil ujian ulang."}
      </p>
      <table className={styles.chart}>
        <caption className="sr-only">
          Jarak skor {metric} terhadap ambang, dalam poin
        </caption>
        <thead>
          <tr>
            <th scope="col">Sesi</th>
            <th scope="col">Skor / ambang</th>
            <th scope="col" aria-hidden="true">
              <div className={styles.axis}>
                <span>Kurang</span>
                <b>0</b>
                <span>Lebih</span>
              </div>
            </th>
            <th scope="col">Selisih</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ session, value }) => {
            const margin = value?.margin ?? 0;
            return (
              <tr key={session.id}>
                <th scope="row">
                  <Link href={`/session/${session.id}/result`} prefetch={false}>
                    {session.package_title}{" "}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                  <small>
                    {dateLabel(session.start_time)}
                    {session.repeat ? " · Ujian ulang" : ""}
                  </small>
                </th>
                <td>{value ? `${value.score} / ${value.threshold}` : "—"}</td>
                <td aria-hidden="true">
                  <div className={styles.track}>
                    {value && (
                      <span
                        data-met={margin >= 0}
                        style={{
                          width: (Math.abs(margin) / scale) * 50 + "%",
                          left: 50 + (Math.min(0, margin) / scale) * 50 + "%",
                        }}
                      />
                    )}
                  </div>
                </td>
                <td>
                  <strong data-met={value ? margin >= 0 : undefined}>
                    {value ? signed(margin) : "—"}
                  </strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {comparable < rows.length && (
        <small>— Ambang pada versi soal ini tidak tercatat.</small>
      )}
    </>
  );
}

function Benchmark(props: Context) {
  const preference = useResource<Preference>(path);
  const saved = isProfile(preference.data?.profile)
    ? preference.data.profile
    : undefined;
  const [selection, select] = useState<Profile>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const selected = selection ?? saved ?? "package";
  async function save() {
    if (busy || !saved || selected === saved) return;
    setBusy(true);
    setMessage("");
    try {
      const data = await api<Preference>(path, {
        method: "PUT",
        body: JSON.stringify({ profile: selected }),
      });
      if (data?.profile !== selected) throw new Error();
      preference.setData(data);
      setMessage("Acuan disimpan di akunmu.");
    } catch {
      setMessage("Acuan belum tersimpan. Coba simpan kembali.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.body}>
      <div className={styles.controls}>
        <label>
          Acuan perbandingan
          <select
            className="input"
            value={selected}
            disabled={busy}
            onChange={(e) => {
              if (isProfile(e.target.value)) {
                select(e.target.value);
                setMessage("");
              }
            }}
          >
            {Object.entries(profiles).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="button button-small button-secondary"
          type="button"
          onClick={save}
          disabled={busy || !saved || selected === saved}
        >
          {busy ? "Menyimpan…" : "Simpan acuan"}
        </button>
        <span role="status">
          {preference.loading || preference.refreshing ? (
            "Memuat acuan…"
          ) : !saved ? (
            <>
              Acuan akun belum tersedia.{" "}
              <button
                type="button"
                className="button button-small button-secondary"
                onClick={preference.reload}
              >
                Muat ulang acuan
              </button>
            </>
          ) : (
            message || (selected !== saved ? "Pratinjau belum disimpan." : "")
          )}
        </span>
      </div>
      {selected === "relative-2026" ? (
        <p>
          Ambang olahragawan berprestasi mengikuti nilai terendah pelamar pada
          kebutuhan tersebut. Data simulasi ini tidak cukup untuk menentukan
          ambangnya.
        </p>
      ) : "scores" in props ? (
        <Comparison scores={props.scores} profile={selected} />
      ) : (
        <Trend key={selected} sessions={props.sessions} profile={selected} />
      )}
      <p className={styles.hint}>
        Pilihan acuan hanya untuk belajar. Skor, durasi, status dan peringkat
        paket tetap sama. Memenuhi ambang tidak menjamin kelulusan seleksi.{" "}
        <a
          href={kepmenpanrb674Href(23)}
          target="_blank"
          rel="noopener noreferrer"
        >
          KepmenPANRB 674/2026, Lampiran II (PDF)
        </a>
      </p>
    </div>
  );
}

// Keep personal preferences off the score and initial report path.
export function ThresholdComparison({ scores }: { scores: ResultScores }) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);
  return (
    <details
      className={"panel " + styles.panel}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>Bandingkan ambang sesuai kebutuhan CPNS 2026</summary>
      {user && expanded && <Benchmark key={user.id} scores={scores} />}
    </details>
  );
}

export function ThresholdTrend({ sessions }: { sessions: SessionInfo[] }) {
  const { user } = useAuth();
  return (
    <section
      className={"panel " + styles.panel}
      aria-label="Tren jarak terhadap ambang"
    >
      <h2>
        <ChartNoAxesCombined size={21} aria-hidden="true" /> Jarak terhadap
        ambang
      </h2>
      {user && <Benchmark key={user.id} sessions={sessions} />}
    </section>
  );
}
