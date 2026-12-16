"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, ClipboardList } from "lucide-react";
import { useResource } from "@/lib/useResource";
import { AdminBadge } from "@/components/admin";

type PackageChoice = {
  package_id: string;
  title: string;
  published_revision_id: string | null;
  attempts_count: number;
};

type RevisionChoice = {
  revision_id: string;
  created_at: string | null;
  attempts_count: number;
};

type OptionDist = {
  label: string;
  score: number;
  count: number;
  pct: number;
  is_key: boolean;
  is_weak_distractor: boolean;
};

type ItemStat = {
  question_id: string;
  number: number;
  segment: string;
  topic: string;
  max_points: number;
  attempts_count: number;
  answered_count: number;
  blank_rate: number;
  difficulty_index: number | null;
  correct_rate: number | null;
  discrimination_index: number | null;
  timing_sample_size: number;
  median_active_ms: number | null;
  p75_active_ms: number | null;
  revision_rate: number | null;
  doubt_rate: number | null;
  skip_rate: number | null;
  avg_revision_delta: number | null;
  flags: string[];
  option_distribution: OptionDist[];
};

type ItemAnalysisPayload = {
  package_id: string;
  package_title: string;
  revisions: RevisionChoice[];
  analysis: {
    revision_id: string;
    attempts_count: number;
    complete_timing_sessions: number;
    summary: {
      total_questions: number;
      avg_difficulty: number | null;
      avg_discrimination: number | null;
      flagged_questions: number;
      flag_counts: Record<string, number>;
    };
    items: ItemStat[];
  } | null;
};

const FLAG_META: Record<string, { label: string; tone: "warning" | "danger" | "neutral" }> = {
  too_hard: { label: "Terlalu sulit", tone: "danger" },
  too_easy: { label: "Terlalu mudah", tone: "neutral" },
  low_discrimination: { label: "Daya pembeda rendah", tone: "danger" },
  high_revision: { label: "Revisi tinggi", tone: "warning" },
  time_sink: { label: "Penyedot waktu", tone: "warning" },
  weak_distractor: { label: "Pengecoh lemah", tone: "neutral" },
};

const FILTER_OPTIONS = [
  ["all", "Semua soal"],
  ["flagged", "Perlu evaluasi"],
  ["too_hard", "Terlalu sulit"],
  ["too_easy", "Terlalu mudah"],
  ["low_discrimination", "Daya pembeda rendah"],
  ["time_sink", "Penyedot waktu"],
  ["high_revision", "Revisi tinggi"],
] as const;

function fmtMs(ms: number | null) {
  if (ms === null) return "—";
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} dtk` : `${Math.floor(s / 60)}m ${s % 60}d`;
}

function fmtPct(rate: number | null) {
  if (rate === null) return "—";
  return `${Math.round(rate * 100)}%`;
}

export default function ItemQualityPanel() {
  const pkgRes = useResource<{ packages: PackageChoice[] }>("/admin/analytics/item-packages");
  const packages = useMemo(() => pkgRes.data?.packages ?? [], [pkgRes.data?.packages]);

  const [selectedPkgId, setSelectedPkgId] = useState<string>("");
  const [selectedRevId, setSelectedRevId] = useState<string>("");
  const [flagFilter, setFlagFilter] = useState<string>("all");
  const [segFilter, setSegFilter] = useState<string>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activePkgId = selectedPkgId || packages[0]?.package_id || "";
  const queryPath = activePkgId
    ? `/admin/analytics/packages/${activePkgId}/items${
        selectedRevId ? `?revision_id=${selectedRevId}` : ""
      }`
    : null;

  const itemRes = useResource<ItemAnalysisPayload>(queryPath ?? "", Boolean(queryPath));
  const payload = itemRes.data;
  const analysis = payload?.analysis;

  const filteredItems = useMemo(() => {
    const items = analysis?.items ?? [];
    return items.filter((item) => {
      if (segFilter !== "ALL" && item.segment !== segFilter) return false;
      if (flagFilter === "all") return true;
      if (flagFilter === "flagged") return item.flags.length > 0;
      return item.flags.includes(flagFilter);
    });
  }, [analysis?.items, flagFilter, segFilter]);

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">
              Analisis kualitas butir soal
            </h2>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Statistik jawaban mencakup semua sesi selesai pada revisi ini, termasuk
            soal kosong. Median waktu hanya memakai sesi dengan catatan lengkap.
            Daya pembeda memakai kelompok 27% atas dan bawah dengan skor seri
            digabungkan. Jika kedua kelompok tumpang tindih, nilainya tidak ditampilkan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih paket soal"
            className="rounded-lg border border-line bg-surface-subtle px-3 py-1.5 text-xs text-ink"
            value={activePkgId}
            onChange={(e) => {
              setSelectedPkgId(e.target.value);
              setSelectedRevId("");
              setExpandedId(null);
            }}
            disabled={pkgRes.loading || packages.length === 0}
          >
            {packages.length === 0 ? (
              <option value="">Belum ada paket aktif</option>
            ) : (
              packages.map((p) => (
                <option key={p.package_id} value={p.package_id}>
                  {p.title} ({p.attempts_count} sesi)
                </option>
              ))
            )}
          </select>

          {payload && payload.revisions.length > 1 && (
            <select
              aria-label="Pilih revisi paket"
              className="rounded-lg border border-line bg-surface-subtle px-3 py-1.5 text-xs text-ink"
              value={selectedRevId || analysis?.revision_id || ""}
              onChange={(e) => {
                setSelectedRevId(e.target.value);
                setExpandedId(null);
              }}
            >
              {payload.revisions.map((rev, idx) => (
                <option key={rev.revision_id} value={rev.revision_id}>
                  Revisi #{payload.revisions.length - idx} ({rev.attempts_count} sesi)
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {pkgRes.error || itemRes.error ? (
        <div role="alert" className="flex items-center gap-2 text-sm">
          <span>Analisis butir soal belum bisa dimuat.</span>
          <button type="button" className="button button-small button-secondary"
            onClick={pkgRes.error ? pkgRes.reload : itemRes.reload}>
            Coba lagi
          </button>
        </div>
      ) : pkgRes.loading || itemRes.loading ? (
        <p className="text-xs text-muted py-6 text-center">
          Memuat analisis butir soal…
        </p>
      ) : !analysis ? (
        <p className="text-xs text-muted py-6 text-center">
          Belum ada revisi terbit atau sesi selesai untuk paket ini.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3">
              <div className="text-[11px] font-medium text-muted">Sesi selesai (revisi ini)</div>
              <div className="text-lg font-semibold text-ink tabular-nums mt-0.5">
                {analysis.attempts_count}
              </div>
              <div className="text-[11px] text-muted">
                {analysis.complete_timing_sessions} sesi durasi lengkap
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3">
              <div className="text-[11px] font-medium text-muted">Rata-rata kesukaran (p)</div>
              <div className="text-lg font-semibold text-ink tabular-nums mt-0.5">
                {analysis.summary.avg_difficulty !== null
                  ? `${Math.round(analysis.summary.avg_difficulty * 100)}%`
                  : "—"}
              </div>
              <div className="text-[11px] text-muted">Ideal: 30%–85%</div>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3">
              <div className="text-[11px] font-medium text-muted">Rata-rata daya pembeda (D)</div>
              <div className="text-lg font-semibold text-ink tabular-nums mt-0.5">
                {analysis.summary.avg_discrimination !== null
                  ? analysis.summary.avg_discrimination.toFixed(2)
                  : "—"}
              </div>
              <div className="text-[11px] text-muted">Minimal 10 sesi · Baik ≥0,20</div>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3">
              <div className="text-[11px] font-medium text-muted">Butir perlu evaluasi</div>
              <div className="text-lg font-semibold text-ink tabular-nums mt-0.5 flex items-center gap-1.5">
                {analysis.summary.flagged_questions}
                {analysis.summary.flagged_questions > 0 && (
                  <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                )}
              </div>
              <div className="text-[11px] text-muted">
                dari {analysis.summary.total_questions} soal
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter indikasi soal">
              {FILTER_OPTIONS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={flagFilter === key}
                  onClick={() => setFlagFilter(key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                    flagFilter === key
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-surface-subtle text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex gap-1" role="group" aria-label="Filter segmen soal">
              {["ALL", "TWK", "TIU", "TKP"].map((seg) => (
                <button
                  key={seg}
                  type="button"
                  aria-pressed={segFilter === seg}
                  onClick={() => setSegFilter(seg)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium border ${
                    segFilter === seg
                      ? "border-accent bg-accent-solid text-white"
                      : "border-line bg-surface-subtle text-muted hover:text-ink"
                  }`}
                >
                  {seg === "ALL" ? "Semua" : seg}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead className="bg-surface-subtle text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">No</th>
                  <th className="px-3 py-2.5 font-semibold">Segmen & Topik</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Kesukaran</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Daya Pembeda</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Median Waktu</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Revisi</th>
                  <th className="px-3 py-2.5 font-semibold">Indikasi</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Opsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-muted">
                      Tidak ada soal yang cocok dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const isOpen = expandedId === item.question_id;
                    return (
                      <React.Fragment key={item.question_id}>
                        <tr className="hover:bg-surface-subtle/50">
                          <td className="px-3 py-2.5 font-semibold text-ink">#{item.number}</td>
                          <td className="px-3 py-2.5">
                            <span className="font-semibold text-ink">{item.segment}</span>
                            <span className="text-muted"> · {item.topic}</span>
                          </td>
                          <td className="px-3 py-2.5 text-right">{fmtPct(item.difficulty_index)}</td>
                          <td className="px-3 py-2.5 text-right">
                            {item.discrimination_index !== null
                              ? item.discrimination_index.toFixed(2)
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {fmtMs(item.median_active_ms)}
                            {item.timing_sample_size > 0 && (
                              <span className="text-muted"> (n={item.timing_sample_size})</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">{fmtPct(item.revision_rate)}</td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {item.flags.length === 0 ? (
                                <AdminBadge tone="success">Normal</AdminBadge>
                              ) : (
                                item.flags.map((fl) => {
                                  const meta = FLAG_META[fl] ?? { label: fl, tone: "neutral" as const };
                                  return (
                                    <AdminBadge key={fl} tone={meta.tone}>
                                      {meta.label}
                                    </AdminBadge>
                                  );
                                })
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={`Distribusi opsi soal ${item.number}`}
                              onClick={() => setExpandedId(isOpen ? null : item.question_id)}
                              className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] text-muted hover:text-ink"
                            >
                              A–E
                              {isOpen ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-surface-subtle/40">
                            <td colSpan={8} className="px-4 py-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] text-muted">
                                <span>
                                  Dijawab: <strong className="text-ink">{item.answered_count}/{item.attempts_count}</strong> · Kosong: {fmtPct(item.blank_rate)}
                                </span>
                                <span>
                                  Ragu: {fmtPct(item.doubt_rate)} · Dilewati: {fmtPct(item.skip_rate)} · P75 waktu: {fmtMs(item.p75_active_ms)}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                                {item.option_distribution.map((opt) => (
                                  <div
                                    key={opt.label}
                                    className={`rounded-lg border p-2 ${
                                      opt.is_key
                                        ? "border-success bg-success-soft/30"
                                        : opt.is_weak_distractor
                                          ? "border-warning/60 bg-surface"
                                          : "border-line bg-surface"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <strong className="text-ink">
                                        Opsi {opt.label} {opt.is_key ? "★" : ""}
                                      </strong>
                                      <span className="text-[11px] text-muted">
                                        {opt.score} pt
                                      </span>
                                    </div>
                                    <div className="mt-1 text-sm font-semibold text-ink">
                                      {opt.pct}%{" "}
                                      <span className="text-[11px] font-normal text-muted">
                                        ({opt.count})
                                      </span>
                                    </div>
                                    {opt.is_weak_distractor && (
                                      <div className="text-[10px] text-warning mt-0.5">
                                        Pengecoh jarang dipilih
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
