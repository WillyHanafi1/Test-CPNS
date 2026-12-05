"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, ChevronUp } from "lucide-react";
import { PASSING, type ParticipantRow } from "./data";
import styles from "./studio.module.css";

export interface VariantProps {
  rows: ParticipantRow[];
  me: ParticipantRow;
  top10Cutoff: number;
  avg: { score: number; twk: number; tiu: number; tkp: number };
  median: number;
  percentile: number;
  gapToPrev: number;
  gapToTop10: number;
  prevRow: ParticipantRow | null;
}

/* ============================================================================
 * 01. Kurva Distribusi & Persentil (Recharts AreaChart + Neighbor Strip)
 * ============================================================================ */
export function BellCurveVariant({
  rows,
  me,
  percentile,
  gapToPrev,
  prevRow,
}: VariantProps) {
  // Smooth score distribution across 280..500 in 20-point buckets
  const centers = [280, 300, 320, 340, 360, 380, 400, 420, 440, 460, 480];
  const curveData = centers.map((c) => {
    const density = rows.reduce((acc, r) => {
      const z = (r.score - c) / 28;
      return acc + Math.exp(-0.5 * z * z);
    }, 0);
    return {
      score: c,
      density: Number(density.toFixed(2)),
    };
  });

  const idx = rows.findIndex((r) => r.isCurrentUser);
  const neighbors = rows.slice(Math.max(0, idx - 1), Math.min(rows.length, idx + 2));

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Posisimu pada sebaran 20 peserta</h3>
          <p className={styles.vSub}>
            Lebih tinggi dari {percentile}% peserta pada paket ini · Ambang batas kumulatif PG 311
          </p>
        </div>
        <div className={styles.kpiRow}>
          <span className={`${styles.kpiChip} ${styles.kpiChipAccent}`}>
            #{me.rank} dari {rows.length}
          </span>
          <span className={styles.kpiChip}>Skor {me.score}</span>
        </div>
      </div>

      <div className={styles.chartBox}>
        <div style={{ width: "100%", height: 190 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={260}>
            <AreaChart data={curveData} margin={{ top: 18, right: 16, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="lbDistGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis
                dataKey="score"
                type="number"
                domain={[275, 490]}
                tick={{ fontSize: 11, fill: "var(--muted)" }}
                tickLine={false}
              />
              <YAxis hide domain={[0, "dataMax + 0.8"]} />
              <Tooltip
                formatter={(v) => [String(v), "Kepadatan"]}
                labelFormatter={(l) => `Rentang skor ~${l}`}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="density"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#lbDistGrad)"
              />
              <ReferenceLine
                x={PASSING.total}
                stroke="var(--warning)"
                strokeDasharray="4 4"
                label={{
                  value: "PG 311",
                  position: "top",
                  fill: "var(--warning)",
                  fontSize: 11,
                }}
              />
              <ReferenceLine
                x={me.score}
                stroke="var(--accent-solid)"
                strokeWidth={2.2}
                label={{
                  value: `Kamu (${me.score})`,
                  position: "top",
                  fill: "var(--accent)",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className={styles.rowList} style={{ marginTop: 12 }}>
        {neighbors.map((r) => (
          <div
            key={r.rank}
            className={`${styles.compactRow} ${r.isCurrentUser ? styles.compactRowMine : ""}`}
          >
            <span className={styles.rankCell}>#{r.rank}</span>
            <div>
              <strong>{r.name}</strong>
              <div className={styles.subMetrics}>
                TWK {r.twk} · TIU {r.tiu} · TKP {r.tkp}
              </div>
            </div>
            <span className={styles.scoreCell}>{r.score}</span>
          </div>
        ))}
      </div>

      {prevRow && (
        <div className={styles.nudgeBar}>
          <span>
            Tinggal <strong>+{gapToPrev} poin</strong> untuk menyalip #{prevRow.rank} ({prevRow.score}).
          </span>
          <span className="muted" style={{ fontSize: 12 }}>
            Fokus tambah poin di subtes terlemahmu
          </span>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 02. Lollipop Stem-Line Chart (Custom Crisp SVG)
 * ============================================================================ */
export function LollipopVariant({ rows, me, avg, top10Cutoff }: VariantProps) {
  const [expanded, setExpanded] = useState(false);
  const top10 = rows.slice(0, 10);
  const meOutside = me.rank > 10;
  const shown = expanded ? rows : meOutside ? [...top10, me] : top10;

  const minS = 260;
  const maxS = 500;
  const leftPad = 148;
  const rightPad = 52;
  const width = 620;
  const plotW = width - leftPad - rightPad;
  const rowH = 26;
  const topPad = 24;
  const hasGap = !expanded && meOutside;
  const gapExtra = hasGap ? 18 : 0;
  const height = topPad + shown.length * rowH + gapExtra + 14;
  const xOf = (s: number) => leftPad + ((s - minS) / (maxS - minS)) * plotW;

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Garis skor &amp; jarak antarpemeringkat</h3>
          <p className={styles.vSub}>
            Garis putus-putus menandai rata-rata ({avg.score}) dan batas Top 10 ({top10Cutoff})
          </p>
        </div>
        <button
          type="button"
          className={styles.toggleLink}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? (
            <>
              Ringkas Top 10 <ChevronUp size={14} />
            </>
          ) : (
            <>
              Lihat semua 20 peserta <ChevronDown size={14} />
            </>
          )}
        </button>
      </div>

      <div className={styles.chartBox}>
        <svg
          className={styles.svgResponsive}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Lollipop chart peringkat skor peserta"
        >
          {[300, 350, 400, 450, 500].map((tick) => {
            const tx = xOf(tick);
            return (
              <g key={tick}>
                <line
                  x1={tx}
                  y1={topPad - 4}
                  x2={tx}
                  y2={height - 10}
                  stroke="var(--line)"
                  strokeWidth="1"
                />
                <text
                  x={tx}
                  y={13}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--muted)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <line
            x1={xOf(avg.score)}
            y1={topPad - 6}
            x2={xOf(avg.score)}
            y2={height - 10}
            stroke="var(--chart-2)"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <text
            x={xOf(avg.score)}
            y={height - 1}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            fill="var(--chart-2)"
          >
            Rata-rata {avg.score}
          </text>

          {shown.map((r, idx) => {
            const extra = hasGap && idx === shown.length - 1 ? gapExtra : 0;
            const cy = topPad + idx * rowH + rowH / 2 + extra;
            const cx = xOf(r.score);
            const isMine = Boolean(r.isCurrentUser);
            return (
              <g key={r.rank}>
                {hasGap && idx === shown.length - 1 && (
                  <g>
                    <line
                      x1={8}
                      y1={cy - rowH / 2 - 9}
                      x2={width - 8}
                      y2={cy - rowH / 2 - 9}
                      stroke="var(--line)"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={leftPad + 12}
                      y={cy - rowH / 2 - 12}
                      fontSize="9.5"
                      fill="var(--muted)"
                    >
                      Posisimu di luar Top 10
                    </text>
                  </g>
                )}
                {isMine && (
                  <rect
                    x={4}
                    y={cy - 11}
                    width={width - 8}
                    height={22}
                    rx={6}
                    fill="var(--accent-soft)"
                  />
                )}
                <text
                  x={12}
                  y={cy + 4}
                  fontSize="11"
                  fontWeight={isMine ? "700" : "600"}
                  fill={isMine ? "var(--accent)" : "var(--muted)"}
                >
                  #{r.rank}
                </text>
                <text
                  x={44}
                  y={cy + 4}
                  fontSize="11.5"
                  fontWeight={isMine ? "700" : "500"}
                  fill={isMine ? "var(--accent)" : "var(--ink)"}
                >
                  {r.name}
                </text>
                <line
                  x1={leftPad}
                  y1={cy}
                  x2={cx}
                  y2={cy}
                  stroke={isMine ? "var(--accent-solid)" : "var(--control-line)"}
                  strokeWidth={isMine ? "3" : "1.8"}
                  strokeLinecap="round"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isMine ? 5.5 : 4}
                  fill={isMine ? "var(--accent-solid)" : "var(--surface)"}
                  stroke={isMine ? "var(--accent-solid)" : "var(--ink)"}
                  strokeWidth="2"
                />
                <text
                  x={cx + 10}
                  y={cy + 4}
                  fontSize="11"
                  fontWeight={isMine ? "700" : "600"}
                  fill={isMine ? "var(--accent)" : "var(--ink)"}
                >
                  {r.score}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
 * 03. Stacked Bar Komposisi TWK · TIU · TKP (Recharts)
 * ============================================================================ */
export function StackedBarVariant({ rows, me }: VariantProps) {
  const [showAll, setShowAll] = useState(false);
  const top10 = rows.slice(0, 10);
  const meOutside = me.rank > 10;
  const visible = showAll ? rows : meOutside ? [...top10, me] : top10;
  const chartData = visible.map((r) => ({
    label: `#${r.rank} ${r.isCurrentUser ? "Kamu" : r.name.replace("Peserta ", "")}`,
    TWK: r.twk,
    TIU: r.tiu,
    TKP: r.tkp,
    Total: r.score,
    isMine: r.isCurrentUser,
  }));
  const refRow = meOutside ? rows[9] : rows[0];
  const diffs = [
    { name: "TWK", val: me.twk - refRow.twk },
    { name: "TIU", val: me.tiu - refRow.tiu },
    { name: "TKP", val: me.tkp - refRow.tkp },
  ];
  const chartHeight = Math.max(260, chartData.length * 29);

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Komposisi subtes TWK · TIU · TKP</h3>
          <p className={styles.vSub}>
            Lihat langsung subtes mana yang membedakan posisimu dari #{refRow.rank}
          </p>
        </div>
        <button
          type="button"
          className={styles.toggleLink}
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? "Ringkas Top 10" : "Tampilkan semua 20"}
        </button>
      </div>

      <div className={styles.chartBox}>
        <div style={{ width: "100%", height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={260}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
              barSize={14}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 550]}
                tick={{ fontSize: 11, fill: "var(--muted)" }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={94}
                tick={{ fontSize: 11, fill: "var(--ink)" }}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="TWK" stackId="skd" fill="var(--chart-4)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="TIU" stackId="skd" fill="var(--chart-1)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="TKP" stackId="skd" fill="var(--chart-2)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className={styles.kpiRow} style={{ marginTop: 8, fontSize: 12 }}>
          <span className={styles.kpiChip}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: "var(--chart-4)", display: "inline-block" }} />
            TWK (maks 150)
          </span>
          <span className={styles.kpiChip}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: "var(--chart-1)", display: "inline-block" }} />
            TIU (maks 175)
          </span>
          <span className={styles.kpiChip}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: "var(--chart-2)", display: "inline-block" }} />
            TKP (maks 225)
          </span>
        </div>
      </div>

      <div className={styles.nudgeBar}>
        <span>
          <strong>Kamu (#{me.rank}) vs #{refRow.rank}:</strong>{" "}
          {diffs
            .map((d) => `${d.name} ${d.val >= 0 ? "+" : ""}${d.val}`)
            .join(" · ")}
        </span>
        <span className="muted" style={{ fontSize: 12 }}>
          Total {me.score} vs {refRow.score}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 04. Dot Strip / Beeswarm 1-Garis (Interactive Single-Axis SVG)
 * ============================================================================ */
export function DotStripVariant({ rows, me, top10Cutoff, gapToTop10 }: VariantProps) {
  const [selectedRank, setSelectedRank] = useState<number>(me.rank);
  const inspected = rows.find((r) => r.rank === selectedRank) ?? me;

  const minS = 270;
  const maxS = 495;
  const width = 620;
  const padX = 28;
  const axisY = 66;
  const xOf = (s: number) => padX + ((s - minS) / (maxS - minS)) * (width - padX * 2);

  // Subtle vertical jitter for closely clustered dots so no dots overlap
  const placed = rows.map((r, i) => ({
    ...r,
    cx: xOf(r.score),
    cy: r.isCurrentUser ? axisY : axisY + ((i % 3) - 1) * 9,
  }));

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Satu garis skor — seluruh 20 peserta terlihat sekaligus</h3>
          <p className={styles.vSub}>
            Klik titik mana saja untuk memeriksa rincian TWK · TIU · TKP
          </p>
        </div>
        <span className={`${styles.kpiChip} ${styles.kpiChipAccent}`}>
          #{me.rank} / {rows.length} · Skor {me.score}
        </span>
      </div>

      <div className={styles.chartBox}>
        <svg
          className={styles.svgResponsive}
          viewBox={`0 0 ${width} 116`}
          role="img"
          aria-label="Dot strip satu garis untuk 20 peserta"
        >
          {/* Zone bands */}
          <rect
            x={xOf(PASSING.total)}
            y={axisY - 18}
            width={xOf(PASSING.competitive) - xOf(PASSING.total)}
            height={36}
            rx={6}
            fill="var(--surface-subtle)"
          />
          <rect
            x={xOf(PASSING.competitive)}
            y={axisY - 18}
            width={xOf(maxS) - xOf(PASSING.competitive)}
            height={36}
            rx={6}
            fill="var(--success-soft)"
            opacity="0.55"
          />

          {/* Main number line */}
          <line
            x1={padX}
            y1={axisY}
            x2={width - padX}
            y2={axisY}
            stroke="var(--control-line)"
            strokeWidth="1.5"
          />

          {/* Passing grade & Top 10 markers */}
          <line
            x1={xOf(PASSING.total)}
            y1={axisY - 24}
            x2={xOf(PASSING.total)}
            y2={axisY + 24}
            stroke="var(--warning)"
            strokeDasharray="3 3"
          />
          <text
            x={xOf(PASSING.total)}
            y={axisY + 37}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--warning)"
          >
            PG 311
          </text>

          <line
            x1={xOf(top10Cutoff)}
            y1={axisY - 24}
            x2={xOf(top10Cutoff)}
            y2={axisY + 24}
            stroke="var(--chart-2)"
            strokeDasharray="3 3"
          />
          <text
            x={xOf(top10Cutoff)}
            y={axisY + 37}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--chart-2)"
          >
            Top 10 ({top10Cutoff})
          </text>

          {/* Scale endpoints */}
          <text x={padX} y={axisY + 37} fontSize="10" fill="var(--muted)">
            270
          </text>
          <text x={width - padX} y={axisY + 37} textAnchor="end" fontSize="10" fill="var(--muted)">
            495
          </text>

          {/* Participant dots */}
          {placed.map((p) => {
            const isMine = Boolean(p.isCurrentUser);
            const isSel = p.rank === inspected.rank;
            return (
              <g
                key={p.rank}
                style={{ cursor: "pointer" }}
                onClick={() => setSelectedRank(p.rank)}
              >
                {isMine && (
                  <>
                    <line
                      x1={p.cx}
                      y1={24}
                      x2={p.cx}
                      y2={p.cy - 9}
                      stroke="var(--accent-solid)"
                      strokeWidth="1.5"
                    />
                    <rect
                      x={p.cx - 38}
                      y={4}
                      width={76}
                      height={20}
                      rx={10}
                      fill="var(--accent-solid)"
                    />
                    <text
                      x={p.cx}
                      y={17.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="var(--on-accent)"
                    >
                      Kamu #{p.rank}
                    </text>
                  </>
                )}
                <circle
                  cx={p.cx}
                  cy={p.cy}
                  r={isMine ? 7.5 : isSel ? 6 : 4.5}
                  fill={
                    isMine
                      ? "var(--accent-solid)"
                      : p.passed
                        ? "var(--surface)"
                        : "var(--danger-soft)"
                  }
                  stroke={
                    isMine
                      ? "var(--surface)"
                      : isSel
                        ? "var(--accent)"
                        : p.passed
                          ? "var(--ink)"
                          : "var(--danger)"
                  }
                  strokeWidth={isMine || isSel ? 2.2 : 1.4}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className={styles.dotInspect}>
        <div>
          <strong>
            #{inspected.rank} · {inspected.name}
          </strong>{" "}
          <span className="muted">
            (TWK {inspected.twk} · TIU {inspected.tiu} · TKP {inspected.tkp})
          </span>
        </div>
        <div>
          <strong>Skor {inspected.score}</strong>
          {me.rank > 10 && (
            <span className="muted" style={{ marginLeft: 10 }}>
              Jarakmu ke Top 10: +{gapToTop10} poin
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. Kurva Tangga 20 Peringkat (Recharts ComposedChart: Line + ReferenceDot)
 * ============================================================================ */
export function StepTrajectoryVariant({ rows, me, top10Cutoff }: VariantProps) {
  const data = rows.map((r) => ({
    rank: r.rank,
    name: r.name,
    score: r.score,
    twk: r.twk,
    tiu: r.tiu,
    tkp: r.tkp,
  }));

  // Count how many ranks +15 points would jump
  const boostedScore = me.score + 15;
  const newRank = rows.filter((r) => r.score > boostedScore).length + 1;
  const jump = Math.max(0, me.rank - newRank);

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Kurva kepadatan skor peringkat #1 sampai #20</h3>
          <p className={styles.vSub}>
            Bagian kurva yang landai berarti jarak poin rapat — naik sedikit bisa melompat banyak peringkat
          </p>
        </div>
        <span className={`${styles.kpiChip} ${styles.kpiChipAccent}`}>
          +15 poin → potensi naik ke #{newRank} ({jump > 0 ? `+${jump} peringkat` : "puncak"})
        </span>
      </div>

      <div className={styles.chartBox}>
        <div style={{ width: "100%", height: 230 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={260}>
            <ComposedChart data={data} margin={{ top: 14, right: 20, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis
                dataKey="rank"
                tickFormatter={(v) => `#${v}`}
                tick={{ fontSize: 11, fill: "var(--muted)" }}
              />
              <YAxis
                domain={[260, 500]}
                tick={{ fontSize: 11, fill: "var(--muted)" }}
              />
              <Tooltip
                formatter={(val) => [`${val} poin`, "Skor total"]}
                labelFormatter={(rank) => {
                  const row = rows.find((r) => r.rank === Number(rank));
                  return row
                    ? `#${row.rank} ${row.name} (TWK ${row.twk} · TIU ${row.tiu} · TKP ${row.tkp})`
                    : `#${rank}`;
                }}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <ReferenceLine
                y={PASSING.total}
                stroke="var(--warning)"
                strokeDasharray="4 4"
                label={{ value: "PG 311", position: "insideBottomLeft", fill: "var(--warning)", fontSize: 10.5 }}
              />
              <ReferenceLine
                y={top10Cutoff}
                stroke="var(--chart-2)"
                strokeDasharray="4 4"
                label={{ value: `Batas Top 10 (${top10Cutoff})`, position: "insideTopRight", fill: "var(--chart-2)", fontSize: 10.5 }}
              />
              <Line
                type="stepAfter"
                dataKey="score"
                stroke="var(--chart-1)"
                strokeWidth={2.2}
                dot={{ r: 3, fill: "var(--surface)", stroke: "var(--chart-1)", strokeWidth: 1.8 }}
                activeDot={{ r: 6 }}
              />
              <ReferenceDot
                x={me.rank}
                y={me.score}
                r={7}
                fill="var(--accent-solid)"
                stroke="var(--surface)"
                strokeWidth={2.5}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
