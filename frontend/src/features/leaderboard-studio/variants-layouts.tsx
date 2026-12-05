"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronUp } from "lucide-react";
import { PASSING, type ParticipantRow } from "./data";
import type { VariantProps } from "./variants-charts";
import styles from "./studio.module.css";

/* ============================================================================
 * 05. Jendela Fokus Relatif (±2 + Patokan #1)
 * ============================================================================ */
export function NeighborWindowVariant({
  rows,
  me,
  gapToPrev,
  prevRow,
}: VariantProps) {
  const [showAll, setShowAll] = useState(false);
  const myIdx = rows.findIndex((r) => r.isCurrentUser);
  const start = Math.max(0, myIdx - 2);
  const end = Math.min(rows.length, myIdx + 3);
  const windowRows = rows.slice(start, end);
  const showLeaderPin = !showAll && start > 0;
  const list = showAll ? rows : windowRows;

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Jendela fokus: tetangga terdekatmu (±2)</h3>
          <p className={styles.vSub}>
            Fokus pada target terdekat yang paling realistis untuk disalip di tryout berikutnya
          </p>
        </div>
        <button
          type="button"
          className={styles.toggleLink}
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? (
            <>
              Kembali ke jendela ±2 <ChevronUp size={14} />
            </>
          ) : (
            <>
              Buka semua 20 peserta <ChevronDown size={14} />
            </>
          )}
        </button>
      </div>

      <div className={styles.rowList}>
        {showLeaderPin && (
          <>
            <div className={styles.compactRow}>
              <span className={styles.rankCell}>#1</span>
              <div>
                <strong>{rows[0].name}</strong>{" "}
                <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                  Patokan tertinggi
                </span>
                <div className={styles.subMetrics}>
                  TWK {rows[0].twk} · TIU {rows[0].tiu} · TKP {rows[0].tkp}
                </div>
              </div>
              <span className={styles.scoreCell}>{rows[0].score}</span>
            </div>
            {start > 1 && (
              <div className={styles.ellipsisRow}>
                {start - 1} peserta di antara #1 dan #{windowRows[0].rank}
              </div>
            )}
          </>
        )}

        {list.map((r) => {
          const diff = r.score - me.score;
          return (
            <div
              key={r.rank}
              className={`${styles.compactRow} ${r.isCurrentUser ? styles.compactRowMine : ""}`}
            >
              <span className={styles.rankCell}>#{r.rank}</span>
              <div>
                <strong>{r.name}</strong>
                {r.isCurrentUser && (
                  <span
                    className={`badge ${r.passed ? "badge-green" : "badge-amber"}`}
                    style={{ marginLeft: 8 }}
                  >
                    {r.passed ? "Lulus PG" : "Belum PG"}
                  </span>
                )}
                <div className={styles.subMetrics}>
                  TWK {r.twk} · TIU {r.tiu} · TKP {r.tkp}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <span className={styles.scoreCell}>{r.score}</span>
                {!r.isCurrentUser && (
                  <div className={styles.subMetrics}>
                    {diff > 0 ? `+${diff} di atasmu` : diff < 0 ? `${diff} di bawahmu` : "Seri"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {prevRow && (
        <div className={styles.nudgeBar}>
          <span>
            Butuh <strong>+{gapToPrev} poin</strong> lagi untuk menyalip{" "}
            <strong>#{prevRow.rank}</strong> (setara {Math.ceil(gapToPrev / 5)} soal TWK/TIU).
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600, color: "var(--accent)" }}>
            Latih paket berikutnya <ArrowUpRight size={14} />
          </span>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 06. Split Left-Rail (Posisi Kamu di Kiri) + Top 10 di Kanan
 * ============================================================================ */
export function LeftRailSplitVariant({
  rows,
  me,
  percentile,
  gapToTop10,
  gapToPrev,
  prevRow,
}: VariantProps) {
  const [showAll, setShowAll] = useState(false);
  const rightRows = showAll ? rows : rows.slice(0, 10);

  return (
    <div className={styles.splitGrid}>
      {/* Left Rail: Dedicated "Kamu" Anchor Card */}
      <aside className={styles.leftRailCard} aria-label="Ringkasan peringkatmu">
        <div>
          <span className="eyebrow" style={{ marginBottom: 4 }}>
            POSISIMU SEKARANG
          </span>
          <div className={styles.bigRank}>#{me.rank}</div>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            dari {rows.length} peserta · Lebih tinggi dari{" "}
            <strong>{percentile}%</strong> peserta
          </p>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span className="muted" style={{ fontSize: 13 }}>Skor terbaikmu</span>
          <strong style={{ fontSize: 22, fontVariantNumeric: "tabular-nums" }}>{me.score}</strong>
        </div>

        <div className={styles.railSubGrid}>
          <div className={styles.railSubBox}>
            <span>TWK</span>
            <strong className={me.twk >= PASSING.twk ? styles.pgOk : styles.pgFail}>
              {me.twk}
            </strong>
          </div>
          <div className={styles.railSubBox}>
            <span>TIU</span>
            <strong className={me.tiu >= PASSING.tiu ? styles.pgOk : styles.pgFail}>
              {me.tiu}
            </strong>
          </div>
          <div className={styles.railSubBox}>
            <span>TKP</span>
            <strong className={me.tkp >= PASSING.tkp ? styles.pgOk : styles.pgFail}>
              {me.tkp}
            </strong>
          </div>
        </div>

        <div
          style={{
            padding: "9px 11px",
            borderRadius: 8,
            background: "var(--accent-soft)",
            fontSize: 12.5,
            lineHeight: 1.45,
          }}
        >
          {me.rank > 10 ? (
            <>
              Di luar Top 10 — tinggal <strong>+{gapToTop10} poin</strong> lagi untuk masuk 10 besar.
            </>
          ) : prevRow ? (
            <>
              Kamu sudah di Top 10! Tinggal <strong>+{gapToPrev} poin</strong> untuk menyalip #{prevRow.rank}.
            </>
          ) : (
            <>Kamu memimpin peringkat pada versi tryout ini.</>
          )}
        </div>
      </aside>

      {/* Right Column: Clean Top 10 (expandable to 20) */}
      <div>
        <div className={styles.vHeader}>
          <div>
            <h3 className={styles.vTitle}>
              {showAll ? "Semua 20 peserta" : "10 besar peserta tryout"}
            </h3>
            <p className={styles.vSub}>
              {me.rank > 10
                ? "Posisimu disematkan di panel kiri agar tetap mudah dibandingkan"
                : "Posisimu tersorot langsung di dalam daftar 10 besar"}
            </p>
          </div>
          <button
            type="button"
            className={styles.toggleLink}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? "Ringkas 10 besar" : "Lihat #11–#20"}
          </button>
        </div>

        <div className={styles.rowList}>
          {rightRows.map((r) => (
            <div
              key={r.rank}
              className={`${styles.compactRow} ${r.isCurrentUser ? styles.compactRowMine : ""}`}
            >
              <span className={styles.rankCell}>#{r.rank}</span>
              <div style={{ display: "grid", gap: 5 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{r.name}</strong>
                  <span className={styles.subMetrics}>
                    {r.twk} · {r.tiu} · {r.tkp}
                  </span>
                </div>
                <div
                  className={styles.microBarTrack}
                  style={{ display: "flex", gap: 1.5 }}
                >
                  <span
                    style={{
                      width: `${((r.twk / PASSING.max) * 100).toFixed(2)}%`,
                      height: "100%",
                      background: "var(--chart-4)",
                    }}
                  />
                  <span
                    style={{
                      width: `${((r.tiu / PASSING.max) * 100).toFixed(2)}%`,
                      height: "100%",
                      background: "var(--chart-1)",
                    }}
                  />
                  <span
                    style={{
                      width: `${((r.tkp / PASSING.max) * 100).toFixed(2)}%`,
                      height: "100%",
                      background: "var(--chart-2)",
                    }}
                  />
                </div>
              </div>
              <span className={styles.scoreCell}>{r.score}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 07. Tabel Editorial Swiss + Micro-Bar + Status PG
 * ============================================================================ */
export function SwissTableVariant({ rows, me }: VariantProps) {
  const [showAll, setShowAll] = useState(false);
  const top10 = rows.slice(0, 10);
  const meOutside = me.rank > 10;
  const visible = showAll ? rows : top10;

  const renderRow = (r: ParticipantRow) => {
    const diff = r.score - me.score;
    const pct = Math.round((r.score / PASSING.max) * 100);
    return (
      <tr key={r.rank} className={r.isCurrentUser ? styles.swissMine : undefined}>
        <td>#{r.rank}</td>
        <td>{r.name}</td>
        <td style={{ minWidth: 96 }}>
          <div className={styles.microBarTrack}>
            <div
              className={`${styles.microBarFill} ${r.isCurrentUser ? styles.microBarFillMine : ""}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </td>
        <td className={r.twk >= PASSING.twk ? styles.pgOk : styles.pgFail}>{r.twk}</td>
        <td className={r.tiu >= PASSING.tiu ? styles.pgOk : styles.pgFail}>{r.tiu}</td>
        <td className={r.tkp >= PASSING.tkp ? styles.pgOk : styles.pgFail}>{r.tkp}</td>
        <td>
          <strong>{r.score}</strong>
        </td>
        <td className="muted">
          {r.isCurrentUser ? "—" : diff > 0 ? `+${diff}` : `${diff}`}
        </td>
      </tr>
    );
  };

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Rekap presisi subtes &amp; selisih terhadap Kamu</h3>
          <p className={styles.vSub}>
            Angka hijau memenuhi ambang batas (TWK 65 · TIU 80 · TKP 166), merah di bawah ambang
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

      <div className={styles.tableScroll}>
        <table className={styles.swissTable}>
          <thead>
            <tr>
              <th>Pos</th>
              <th>Peserta</th>
              <th>Skala /550</th>
              <th>TWK</th>
              <th>TIU</th>
              <th>TKP</th>
              <th>Total</th>
              <th>vs Kamu</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(renderRow)}
            {!showAll && meOutside && (
              <>
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", color: "var(--muted)", fontSize: 11.5, padding: "5px 10px" }}>
                    · · · {me.rank - 11 > 0 ? `${me.rank - 11} peserta lain` : "batas 10 besar"} · · ·
                  </td>
                </tr>
                {renderRow(me)}
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================================================================
 * 08. Dumbbell Gap Chart (Kamu vs Rata-rata vs Puncak per Subtes)
 * ============================================================================ */
export function DumbbellGapVariant({ rows, me, avg }: VariantProps) {
  const [showList, setShowList] = useState(false);
  const top = rows[0];
  const tracks = [
    { label: "TWK", max: 150, pg: PASSING.twk, mine: me.twk, mean: avg.twk, best: top.twk },
    { label: "TIU", max: 175, pg: PASSING.tiu, mine: me.tiu, mean: avg.tiu, best: top.tiu },
    { label: "TKP", max: 225, pg: PASSING.tkp, mine: me.tkp, mean: avg.tkp, best: top.tkp },
    { label: "Total", max: 550, pg: PASSING.total, mine: me.score, mean: avg.score, best: top.score },
  ];

  // Identify weakest subtest relative to average
  const weakest = tracks.slice(0, 3).reduce((acc, cur) =>
    cur.mine / cur.max < acc.mine / acc.max ? cur : acc,
  );

  const width = 620;
  const leftPad = 68;
  const rightPad = 56;
  const plotW = width - leftPad - rightPad;
  const rowH = 44;
  const topPad = 24;
  const height = topPad + tracks.length * rowH + 14;

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Peta jarak skormu vs rata-rata &amp; puncak</h3>
          <p className={styles.vSub}>
            Setiap garis menunjukkan rentang nilai dalam persentase skor maksimal masing-masing subtes
          </p>
        </div>
        <div className={styles.kpiRow} style={{ fontSize: 12 }}>
          <span className={styles.kpiChip}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--accent-solid)", display: "inline-block" }} />
            Kamu (#{me.rank})
          </span>
          <span className={styles.kpiChip}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--chart-2)", display: "inline-block" }} />
            Rata-rata 20
          </span>
          <span className={styles.kpiChip}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", border: "2px solid var(--ink)", display: "inline-block" }} />
            Terbaik (#1)
          </span>
        </div>
      </div>

      <div className={styles.chartBox}>
        <svg
          className={styles.svgResponsive}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Dumbbell gap chart skor kamu dibanding rata-rata dan puncak"
        >
          {[0, 25, 50, 75, 100].map((pct) => {
            const x = leftPad + (pct / 100) * plotW;
            return (
              <g key={pct}>
                <line x1={x} y1={topPad - 4} x2={x} y2={height - 10} stroke="var(--line)" />
                <text x={x} y={13} textAnchor="middle" fontSize="10" fill="var(--muted)">
                  {pct}%
                </text>
              </g>
            );
          })}

          {tracks.map((t, idx) => {
            const cy = topPad + idx * rowH + rowH / 2;
            const xMine = leftPad + (t.mine / t.max) * plotW;
            const xMean = leftPad + (t.mean / t.max) * plotW;
            const xBest = leftPad + (t.best / t.max) * plotW;
            const xPg = leftPad + (t.pg / t.max) * plotW;
            const minX = Math.min(xMine, xMean, xBest);
            const maxX = Math.max(xMine, xMean, xBest);
            return (
              <g key={t.label}>
                <text x={8} y={cy + 4} fontSize="12" fontWeight="700" fill="var(--ink)">
                  {t.label}
                </text>
                {/* Full background track */}
                <line
                  x1={leftPad}
                  y1={cy}
                  x2={leftPad + plotW}
                  y2={cy}
                  stroke="var(--surface-subtle)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                {/* PG tick */}
                <line
                  x1={xPg}
                  y1={cy - 10}
                  x2={xPg}
                  y2={cy + 10}
                  stroke="var(--warning)"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                />
                {/* Dumbbell connector */}
                <line
                  x1={minX}
                  y1={cy}
                  x2={maxX}
                  y2={cy}
                  stroke="var(--control-line)"
                  strokeWidth="2.5"
                />
                {/* Best (#1) dot */}
                <circle cx={xBest} cy={cy} r={5} fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
                <text x={xBest} y={cy - 10} textAnchor="middle" fontSize="9.5" fill="var(--muted)">
                  {t.best}
                </text>
                {/* Mean dot */}
                <circle cx={xMean} cy={cy} r={5} fill="var(--chart-2)" />
                {/* Mine dot */}
                <circle cx={xMine} cy={cy} r={6.5} fill="var(--accent-solid)" stroke="var(--surface)" strokeWidth="1.8" />
                <text
                  x={xMine}
                  y={cy + 17}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--accent)"
                >
                  {t.mine}
                </text>
                <text
                  x={width - 6}
                  y={cy + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fill="var(--muted)"
                >
                  /{t.max}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className={styles.nudgeBar}>
        <span>
          <strong>Peluang kenaikan terbesar:</strong> subtes <strong>{weakest.label}</strong>{" "}
          ({weakest.mine}/{weakest.max}, selisih {weakest.best - weakest.mine} poin dari #1).
        </span>
        <button
          type="button"
          className={styles.toggleLink}
          onClick={() => setShowList((v) => !v)}
        >
          {showList ? "Tutup daftar 20 peserta" : "Lihat daftar 20 peserta"}
        </button>
      </div>

      {showList && (
        <div className={styles.rowList} style={{ marginTop: 10 }}>
          {rows.map((r) => (
            <div
              key={r.rank}
              className={`${styles.compactRow} ${r.isCurrentUser ? styles.compactRowMine : ""}`}
            >
              <span className={styles.rankCell}>#{r.rank}</span>
              <span>
                <strong>{r.name}</strong>{" "}
                <span className={styles.subMetrics}>
                  (TWK {r.twk} · TIU {r.tiu} · TKP {r.tkp})
                </span>
              </span>
              <span className={styles.scoreCell}>{r.score}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 09. Zona Kelulusan BKN (Tanpa Podium: 3 Tier Realistis SKD)
 * ============================================================================ */
export function CutoffZonesVariant({ rows, me }: VariantProps) {
  const zones = [
    {
      id: "competitive",
      title: "Zona Kompetitif (Lulus PG & Skor ≥ 400)",
      badgeClass: "badge badge-green",
      desc: "Peluang kuat menembus perangkingan 3× formasi SKB",
      items: rows.filter((r) => r.passed && r.score >= PASSING.competitive),
    },
    {
      id: "passed",
      title: "Zona Lulus Passing Grade (Memenuhi 3 Ambang Batas)",
      badgeClass: "badge",
      desc: "Sudah aman TWK ≥ 65, TIU ≥ 80, TKP ≥ 166 — tinggal dorong total ke 400+",
      items: rows.filter((r) => r.passed && r.score < PASSING.competitive),
    },
    {
      id: "remedial",
      title: "Zona Perlu Perbaikan (Belum Memenuhi Minimal 1 Ambang)",
      badgeClass: "badge badge-amber",
      desc: "Prioritaskan menambal subtes di bawah passing grade terlebih dahulu",
      items: rows.filter((r) => !r.passed),
    },
  ];

  const myZone = zones.find((z) => z.items.some((i) => i.isCurrentUser));

  return (
    <div>
      <div className={styles.vHeader}>
        <div>
          <h3 className={styles.vTitle}>Pengelompokan 20 peserta berdasar zona kelulusan SKD</h3>
          <p className={styles.vSub}>
            Di CPNS bukan soal juara 1–2–3, melainkan lolos ketiga ambang batas dan masuk zona aman formasi
          </p>
        </div>
        {myZone && (
          <span className={`${styles.kpiChip} ${styles.kpiChipAccent}`}>
            Kamu di: {myZone.title.split(" (")[0]}
          </span>
        )}
      </div>

      <div className={styles.zonesGrid}>
        {zones.map((z) => (
          <section className={styles.zoneBox} key={z.id}>
            <div className={styles.zoneHead}>
              <div>
                <strong style={{ fontSize: 13.5 }}>{z.title}</strong>
                <div className={styles.vSub}>{z.desc}</div>
              </div>
              <span className={z.badgeClass}>{z.items.length} peserta</span>
            </div>
            <div className={styles.zoneChips}>
              {z.items.map((r) => (
                <span
                  key={r.rank}
                  className={`${styles.zonePill} ${r.isCurrentUser ? styles.zonePillMine : ""}`}
                >
                  <span>#{r.rank}</span>
                  <span>{r.isCurrentUser ? "Kamu" : r.name.replace("Peserta ", "")}</span>
                  <strong>{r.score}</strong>
                </span>
              ))}
            </div>
          </section>
        ))}
      </div>

      {!me.passed ? (
        <div className={styles.nudgeBar}>
          <span>
            Fokus dulu menambal{" "}
            <strong>
              {me.twk < PASSING.twk
                ? `TWK (+${PASSING.twk - me.twk} poin)`
                : me.tiu < PASSING.tiu
                  ? `TIU (+${PASSING.tiu - me.tiu} poin)`
                  : `TKP (+${PASSING.tkp - me.tkp} poin)`}
            </strong>{" "}
            agar langsung naik ke Zona Lulus PG.
          </span>
        </div>
      ) : me.score < PASSING.competitive ? (
        <div className={styles.nudgeBar}>
          <span>
            Tinggal <strong>+{PASSING.competitive - me.score} poin</strong> lagi untuk menembus{" "}
            <strong>Zona Kompetitif (≥ 400)</strong>.
          </span>
        </div>
      ) : null}
    </div>
  );
}
