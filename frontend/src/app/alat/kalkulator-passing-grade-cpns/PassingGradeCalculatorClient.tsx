"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import {
  evaluatePassingGrade,
  evaluateSkd2024Reuse,
  PASSING_GRADE_TRACKS,
  SKD_2024_REUSE_CRITERIA,
  SKD_LIMITS,
  type PassingGradeTrackId,
} from "@/lib/passing-grade";

function formatDelta(delta: number | null): string {
  if (delta === null) return "Tidak ditetapkan terpisah";
  if (delta > 0) return `+${delta} di atas ambang`;
  if (delta === 0) return "Tepat di ambang batas";
  return `${delta} di bawah ambang`;
}

export default function PassingGradeCalculatorClient() {
  const [trackId, setTrackId] = useState<PassingGradeTrackId>("umum");
  const [twk, setTwk] = useState(95);
  const [tiu, setTiu] = useState(115);
  const [tkp, setTkp] = useState(185);
  const [checkedReuse, setCheckedReuse] = useState<string[]>([
    "same_nik",
    "same_education",
    "pass_admin",
    "not_taking_2026",
  ]);

  const result = useMemo(
    () => evaluatePassingGrade({ trackId, twk, tiu, tkp }),
    [trackId, twk, tiu, tkp],
  );

  const reuse = useMemo(
    () =>
      evaluateSkd2024Reuse(
        result.status === "passed" || result.status === "relative",
        checkedReuse,
      ),
    [result.status, checkedReuse],
  );

  function toggleReuse(id: string) {
    setCheckedReuse((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function resetExample() {
    setTrackId("umum");
    setTwk(95);
    setTiu(115);
    setTkp(185);
  }

  const statusBadgeClass =
    result.status === "passed"
      ? "badge badge-green"
      : result.status === "relative"
        ? "badge badge-amber"
        : "badge badge-danger";

  const statusHeadline =
    result.status === "passed"
      ? "Memenuhi Nilai Ambang Batas 2026"
      : result.status === "relative"
        ? "Mengikuti Peringkat Terendah Jalur Khusus"
        : `Belum Memenuhi Ambang Batas (${result.failedLabels.join(", ")})`;

  const competitivenessText =
    result.competitivenessBand === "strong"
      ? "Skor sangat kompetitif (≥ 420) untuk bersaing masuk peringkat 3× jumlah formasi di banyak instansi pusat."
      : result.competitivenessBand === "competitive"
        ? "Skor kompetitif (380–419). Pertahankan akurasi dan kejar tambahan poin pada subtes yang paling rendah."
        : result.competitivenessBand === "threshold"
          ? "Sudah lolos ambang batas, namun perlu tambahan skor agar lebih aman menembus kuota 3× jumlah formasi."
          : "Perbaiki terlebih dahulu subtes yang belum mencapai ambang batas agar tidak gugur secara otomatis.";

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="panel stack" aria-labelledby="input-kalkulator">
        <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              SIMULASI SKOR SKD · KEPMENPANRB 674/2026
            </p>
            <h2 id="input-kalkulator" style={{ margin: 0 }}>
              Masukkan Skor atau Estimasi Hasil Tryout
            </h2>
          </div>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={resetExample}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset contoh
          </button>
        </div>

        <label className="field">
          Jenis kebutuhan / jalur formasi
          <select
            className="input"
            value={trackId}
            onChange={(e) => setTrackId(e.target.value as PassingGradeTrackId)}
          >
            {PASSING_GRADE_TRACKS.map((track) => (
              <option key={track.id} value={track.id}>
                {track.label}
              </option>
            ))}
          </select>
        </label>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>
          {result.track.note}
        </p>

        <div
          className="two-column"
          style={{
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
            gap: 16,
          }}
        >
          <div className="panel stack" style={{ gap: 10, padding: 16 }}>
            <div className="between">
              <label htmlFor="calc-twk" style={{ fontWeight: 650 }}>
                TWK (0–{SKD_LIMITS.twkMax})
              </label>
              <span className="muted" style={{ fontSize: 13 }}>
                {Math.round(twk / 5)} / {SKD_LIMITS.twkQuestions} benar
              </span>
            </div>
            <input
              id="calc-twk"
              className="input"
              type="number"
              min={0}
              max={SKD_LIMITS.twkMax}
              step={5}
              value={twk}
              onChange={(e) => setTwk(Number(e.target.value) || 0)}
            />
            <input
              aria-label="Geser skor TWK"
              type="range"
              min={0}
              max={SKD_LIMITS.twkMax}
              step={5}
              value={twk}
              onChange={(e) => setTwk(Number(e.target.value))}
            />
          </div>

          <div className="panel stack" style={{ gap: 10, padding: 16 }}>
            <div className="between">
              <label htmlFor="calc-tiu" style={{ fontWeight: 650 }}>
                TIU (0–{SKD_LIMITS.tiuMax})
              </label>
              <span className="muted" style={{ fontSize: 13 }}>
                {Math.round(tiu / 5)} / {SKD_LIMITS.tiuQuestions} benar
              </span>
            </div>
            <input
              id="calc-tiu"
              className="input"
              type="number"
              min={0}
              max={SKD_LIMITS.tiuMax}
              step={5}
              value={tiu}
              onChange={(e) => setTiu(Number(e.target.value) || 0)}
            />
            <input
              aria-label="Geser skor TIU"
              type="range"
              min={0}
              max={SKD_LIMITS.tiuMax}
              step={5}
              value={tiu}
              onChange={(e) => setTiu(Number(e.target.value))}
            />
          </div>

          <div className="panel stack" style={{ gap: 10, padding: 16 }}>
            <div className="between">
              <label htmlFor="calc-tkp" style={{ fontWeight: 650 }}>
                TKP (0–{SKD_LIMITS.tkpMax})
              </label>
              <span className="muted" style={{ fontSize: 13 }}>
                Rata-rata {(tkp / SKD_LIMITS.tkpQuestions).toFixed(2)} / 5
              </span>
            </div>
            <input
              id="calc-tkp"
              className="input"
              type="number"
              min={0}
              max={SKD_LIMITS.tkpMax}
              step={1}
              value={tkp}
              onChange={(e) => setTkp(Number(e.target.value) || 0)}
            />
            <input
              aria-label="Geser skor TKP"
              type="range"
              min={0}
              max={SKD_LIMITS.tkpMax}
              step={1}
              value={tkp}
              onChange={(e) => setTkp(Number(e.target.value))}
            />
          </div>
        </div>
      </section>

      <section
        className="panel stack"
        aria-live="polite"
        aria-labelledby="hasil-kalkulator"
        style={{ borderColor: "var(--accent-border)" }}
      >
        <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
          <div>
            <span className={statusBadgeClass}>{statusHeadline}</span>
            <h2 id="hasil-kalkulator" style={{ marginTop: 10, marginBottom: 0 }}>
              Total Skor SKD: {result.total} / {SKD_LIMITS.totalMax}
            </h2>
          </div>
          <span className="badge badge-neutral">
            Jalur {result.track.shortLabel}
          </span>
        </div>

        <p className="muted" style={{ margin: 0 }}>
          {competitivenessText}
        </p>

        <div className="score-grid">
          {result.checks.map((item) => (
            <div key={item.label} style={{ paddingRight: 10 }}>
              <span className="eyebrow">{item.label}</span>
              <strong>
                {item.score}
                <span
                  className="muted"
                  style={{ fontSize: 13, fontWeight: 500 }}
                >
                  {" "}
                  / {item.max}
                </span>
              </strong>
              <span
                className="muted"
                style={{ display: "block", fontSize: 12, marginTop: 4 }}
              >
                {item.threshold !== null ? `Ambang ≥ ${item.threshold} · ` : ""}
                {formatDelta(item.delta)}
              </span>
            </div>
          ))}
        </div>

        <div className="inline" style={{ flexWrap: "wrap" }}>
          <Link href="/catalog" className="button">
            Uji Skor Aslimu di Simulasi CAT
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/panduan/passing-grade-cpns-2026"
            className="button button-secondary"
          >
            Baca Tabel Resmi KepmenPANRB 674/2026
          </Link>
        </div>
      </section>

      <section className="panel stack" aria-labelledby="cek-skd-2024">
        <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              LAMPIRAN I HURUF F ANGKA 6 · KEPMENPANRB 674/2026
            </p>
            <h2 id="cek-skd-2024" style={{ margin: 0 }}>
              Cek Kelayakan Pakai Nilai SKD 2024 di CPNS 2026
            </h2>
          </div>
          <span
            className={
              reuse.eligible ? "badge badge-green" : "badge badge-amber"
            }
          >
            {reuse.eligible
              ? "Memenuhi 5/5 syarat"
              : `${reuse.missingCount} syarat belum terpenuhi`}
          </span>
        </div>

        <p className="muted" style={{ margin: 0 }}>
          Masukkan nilai SKD 2024 kamu pada kalkulator di atas, lalu centang
          keempat syarat administratif berikut:
        </p>

        <div className="stack" style={{ gap: 10 }}>
          <div className="inline" style={{ alignItems: "flex-start", gap: 10 }}>
            <Check
              size={18}
              color={
                result.status === "passed" || result.status === "relative"
                  ? "var(--accent)"
                  : "var(--muted)"
              }
              aria-hidden="true"
              style={{ marginTop: 2, flexShrink: 0 }}
            />
            <span className="muted">
              <strong style={{ color: "var(--ink)" }}>
                Otomatis dari kalkulator:
              </strong>{" "}
              Nilai SKD 2024 memenuhi Nilai Ambang Batas SKD 2026 pada jalur{" "}
              {result.track.label} (
              {result.status === "passed" || result.status === "relative"
                ? "Terpenuhi"
                : "Belum terpenuhi"}
              ).
            </span>
          </div>

          {SKD_2024_REUSE_CRITERIA.map((item) => {
            const checked = checkedReuse.includes(item.id);
            return (
              <label
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleReuse(item.id)}
                  style={{ marginTop: 4 }}
                />
                <span className="muted">{item.label}</span>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
