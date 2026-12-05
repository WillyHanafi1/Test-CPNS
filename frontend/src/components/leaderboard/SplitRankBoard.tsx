"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import {
  BENCHMARK_GRADUATION_THRESHOLD,
  buildBenchmarkComparisonRows,
  findBenchmarkProgress,
  type BoardDisplayRow,
} from "./skd-benchmarks";
import styles from "./SplitRankBoard.module.css";

export interface RankBoardEntry {
  rank: number;
  name: string;
  score: number;
  twk: number;
  tiu: number;
  tkp: number;
}

interface SplitRankBoardProps {
  rows: RankBoardEntry[];
  currentUser: RankBoardEntry | null;
  totalParticipants: number;
  /** Optional score of the just-finished attempt (if different from best score). */
  attemptScore?: number;
  /** Default visible rows in the right column before expanding (default 10). */
  initialVisibleCount?: number;
  /** Optional link to the full leaderboard page (shown on Result page). */
  fullLeaderboardHref?: string;
  /** Show calm Pro upgrade nudge when user is non-Pro and outside Top 10 / below PG. */
  showProNudge?: boolean;
  /** Custom heading for the right list panel. */
  listHeading?: string;
}

const MAX_SCORE = 550;
const PG = { twk: 65, tiu: 80, tkp: 166 } as const;

function pct(value: number): string {
  const clamped = Math.max(0, Math.min(value, MAX_SCORE));
  return `${((clamped / MAX_SCORE) * 100).toFixed(2)}%`;
}

export default function SplitRankBoard({
  rows,
  currentUser,
  totalParticipants,
  attemptScore,
  initialVisibleCount = 10,
  fullLeaderboardHref,
  showProNudge = false,
  listHeading,
}: SplitRankBoardProps) {
  const isColdStart = totalParticipants < BENCHMARK_GRADUATION_THRESHOLD;
  const [modeOverride, setModeOverride] = useState<"peers" | "benchmark" | null>(
    null,
  );
  const [expanded, setExpanded] = useState(false);

  const activeMode: "peers" | "benchmark" =
    modeOverride ?? (isColdStart ? "benchmark" : "peers");
  const isBenchmarkMode = activeMode === "benchmark";

  const displayRows: BoardDisplayRow[] = useMemo(() => {
    if (isBenchmarkMode) {
      return buildBenchmarkComparisonRows(rows, currentUser);
    }
    return rows.map((r) => ({
      ...r,
      isBenchmark: false,
      isMine: currentUser !== null && r.name === currentUser.name,
    }));
  }, [isBenchmarkMode, rows, currentUser]);

  const canExpand = displayRows.length > initialVisibleCount;
  const visibleRows = expanded
    ? displayRows
    : displayRows.slice(0, initialVisibleCount);

  const isAlone = totalParticipants === 1;
  const percentile =
    currentUser && totalParticipants > 1
      ? Math.max(
          0,
          Math.min(
            99,
            Math.round(
              ((totalParticipants - currentUser.rank) / totalParticipants) * 100,
            ),
          ),
        )
      : null;

  const isPassed = currentUser
    ? currentUser.twk >= PG.twk &&
      currentUser.tiu >= PG.tiu &&
      currentUser.tkp >= PG.tkp
    : false;

  const myIndexInRealRows = currentUser
    ? rows.findIndex((r) => r.name === currentUser.name)
    : -1;
  const inTopVisibleReal =
    currentUser !== null &&
    myIndexInRealRows >= 0 &&
    myIndexInRealRows < initialVisibleCount;

  const myIndexInDisplay = currentUser
    ? displayRows.findIndex((r) => r.isMine)
    : -1;
  const inTopVisibleDisplay =
    myIndexInDisplay >= 0 && myIndexInDisplay < initialVisibleCount;

  const prevInRealRows =
    myIndexInRealRows > 0 ? rows[myIndexInRealRows - 1] : null;
  const cutoffRealRow =
    rows.length >= initialVisibleCount
      ? rows[initialVisibleCount - 1]
      : rows[rows.length - 1] ?? null;

  const gapToCutoff =
    currentUser && cutoffRealRow && currentUser.rank > initialVisibleCount
      ? Math.max(1, cutoffRealRow.score - currentUser.score + 1)
      : null;
  const gapToPrev =
    currentUser && prevInRealRows
      ? Math.max(1, prevInRealRows.score - currentUser.score + 1)
      : null;

  const benchmarkProgress = useMemo(
    () => (currentUser ? findBenchmarkProgress(currentUser.score) : null),
    [currentUser],
  );

  const resolvedTitle =
    listHeading ??
    (isBenchmarkMode
      ? "Perbandingan skor vs Acuan SKD BKN"
      : expanded
        ? `Semua ${rows.length} peserta teratas`
        : rows.length >= initialVisibleCount
          ? `${initialVisibleCount} besar peserta tryout`
          : "Peringkat peserta tryout");

  const resolvedSub = isBenchmarkMode
    ? isColdStart
      ? `Menampilkan 10 patokan acuan SKD BKN selama peserta nyata pada versi ini masih di bawah ${BENCHMARK_GRADUATION_THRESHOLD} orang.`
      : "Membandingkan skormu dengan 10 tangga acuan skor SKD BKN."
    : currentUser
      ? inTopVisibleReal
        ? "Posisimu tersorot langsung di dalam daftar peserta"
        : "Posisimu disematkan di panel kiri agar tetap mudah dibandingkan"
      : "Skor terbaik per peserta pada versi tryout ini";

  const showUpgradeLink =
    showProNudge &&
    (!isPassed ||
      (isColdStart
        ? (currentUser?.score ?? 0) < 422
        : !inTopVisibleReal));

  return (
    <div
      className={`${styles.board} ${!currentUser ? styles.boardSingle : ""}`}
    >
      {currentUser && (
        <aside className={styles.leftRail} aria-label="Ringkasan peringkatmu">
          <div>
            <p className={styles.railEyebrow}>Posisimu sekarang</p>
            {isAlone ? (
              <div className={styles.aloneRank}>
                Kamu peserta pertama yang selesai
              </div>
            ) : (
              <>
                <div className={styles.bigRank}>
                  #{currentUser.rank.toLocaleString("id-ID")}
                </div>
                <p className={styles.railMeta}>
                  dari {totalParticipants.toLocaleString("id-ID")} peserta nyata
                  {percentile !== null && percentile > 0 && (
                    <>
                      {" "}
                      · Lebih tinggi dari <strong>{percentile}%</strong> peserta
                    </>
                  )}
                </p>
              </>
            )}
          </div>

          <div className={styles.scoreRow}>
            <span className={styles.scoreLabel}>Skor terbaikmu</span>
            <strong className={styles.scoreBig}>{currentUser.score}</strong>
          </div>
          {attemptScore !== undefined && attemptScore !== currentUser.score && (
            <p className={styles.attemptNote}>
              Skor percobaan ini: {attemptScore}
            </p>
          )}

          <div className={styles.subGrid}>
            <div className={styles.subBox}>
              <span className={styles.subBoxLabel}>
                <span className={`${styles.dot} ${styles.dotTwk}`} /> TWK
              </span>
              <strong
                className={`${styles.subBoxValue} ${currentUser.twk >= PG.twk ? styles.pgOk : styles.pgFail}`}
              >
                {currentUser.twk}
              </strong>
            </div>
            <div className={styles.subBox}>
              <span className={styles.subBoxLabel}>
                <span className={`${styles.dot} ${styles.dotTiu}`} /> TIU
              </span>
              <strong
                className={`${styles.subBoxValue} ${currentUser.tiu >= PG.tiu ? styles.pgOk : styles.pgFail}`}
              >
                {currentUser.tiu}
              </strong>
            </div>
            <div className={styles.subBox}>
              <span className={styles.subBoxLabel}>
                <span className={`${styles.dot} ${styles.dotTkp}`} /> TKP
              </span>
              <strong
                className={`${styles.subBoxValue} ${currentUser.tkp >= PG.tkp ? styles.pgOk : styles.pgFail}`}
              >
                {currentUser.tkp}
              </strong>
            </div>
          </div>

          <div className={styles.callout}>
            {isBenchmarkMode && benchmarkProgress ? (
              benchmarkProgress.nextTarget ? (
                <>
                  {benchmarkProgress.clearedHighest ? (
                    <>
                      Melewati{" "}
                      <strong>{benchmarkProgress.clearedHighest.name}</strong> ·{" "}
                    </>
                  ) : null}
                  Tinggal{" "}
                  <strong>
                    +{benchmarkProgress.nextTarget.score - currentUser.score}{" "}
                    poin
                  </strong>{" "}
                  untuk mencapai{" "}
                  <strong>
                    {benchmarkProgress.nextTarget.name} (
                    {benchmarkProgress.nextTarget.score})
                  </strong>
                  .
                </>
              ) : (
                <>
                  Skormu sudah melampaui seluruh patokan acuan SKD (Top 1%
                  Instansi Pusat: 468). Pertahankan di paket berikutnya!
                </>
              )
            ) : isAlone ? (
              <>
                Skormu menjadi patokan awal pada versi tryout ini. Peringkat
                akan langsung diperbarui saat peserta lain selesai.
              </>
            ) : currentUser.rank === 1 ? (
              <>
                Kamu memimpin peringkat pada versi tryout ini. Pertahankan
                konsistensi di paket berikutnya.
              </>
            ) : !inTopVisibleReal && gapToCutoff !== null ? (
              <>
                Di luar {initialVisibleCount} besar — tinggal{" "}
                <strong>+{gapToCutoff} poin</strong> lagi untuk masuk{" "}
                {initialVisibleCount} besar.
              </>
            ) : gapToPrev !== null && prevInRealRows ? (
              <>
                Kamu sudah di {initialVisibleCount} besar! Tinggal{" "}
                <strong>+{gapToPrev} poin</strong> untuk menyalip #
                {prevInRealRows.rank}.
              </>
            ) : (
              <>
                Terus latih subtes terlemahmu untuk menaikkan posisi di paket
                berikutnya.
              </>
            )}
          </div>

          {(fullLeaderboardHref || showUpgradeLink) && (
            <div className={styles.railFooter}>
              {fullLeaderboardHref && (
                <Link className={styles.railLink} href={fullLeaderboardHref}>
                  Lihat peringkat paket{" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
              {showUpgradeLink && (
                <Link className={styles.railLink} href="/catalog/upgrade">
                  Latih 20+ paket Pro untuk kejar skor{" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </aside>
      )}

      <section className={styles.listPanel} aria-label="Peringkat peserta">
        <div className={styles.listHeader}>
          <div>
            <h3 className={styles.listTitle}>{resolvedTitle}</h3>
            <p className={styles.listSub}>{resolvedSub}</p>
          </div>
          <div className={styles.listHeaderRight}>
            <div
              className={styles.modeTabs}
              role="group"
              aria-label="Mode tampilan peringkat"
            >
              <button
                type="button"
                className={`${styles.modeTab} ${activeMode === "peers" ? styles.modeTabActive : ""}`}
                aria-pressed={activeMode === "peers"}
                onClick={() => {
                  setModeOverride("peers");
                  setExpanded(false);
                }}
              >
                Peserta ({totalParticipants.toLocaleString("id-ID")})
              </button>
              <button
                type="button"
                className={`${styles.modeTab} ${activeMode === "benchmark" ? styles.modeTabActive : ""}`}
                aria-pressed={activeMode === "benchmark"}
                onClick={() => {
                  setModeOverride("benchmark");
                  setExpanded(false);
                }}
              >
                Acuan SKD
              </button>
            </div>
            <div className={styles.legendRow} aria-label="Keterangan warna subtes">
              <span className={styles.legendItem}>
                <span className={`${styles.dot} ${styles.dotTwk}`} /> TWK
              </span>
              <span className={styles.legendItem}>
                <span className={`${styles.dot} ${styles.dotTiu}`} /> TIU
              </span>
              <span className={styles.legendItem}>
                <span className={`${styles.dot} ${styles.dotTkp}`} /> TKP
              </span>
            </div>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <p className={styles.emptyText}>
            Belum ada skor untuk versi tryout ini.
          </p>
        ) : (
          <ol className={styles.rowList}>
            {visibleRows.map((row, index) => (
              <li
                key={`${index}-${row.isBenchmark ? "bench" : "real"}-${row.name}`}
                className={`${styles.row} ${row.isMine ? styles.rowMine : ""} ${row.isBenchmark ? styles.rowBenchmark : ""}`}
                data-mine={row.isMine ? "true" : "false"}
                data-benchmark={row.isBenchmark ? "true" : "false"}
              >
                <span className={styles.rankNum}>#{row.rank}</span>
                <div className={styles.rowMain}>
                  <div className={styles.rowTop}>
                    <span className={styles.rowName}>
                      {row.name}
                      {row.isBenchmark && (
                        <span className={styles.benchmarkTag}>Acuan</span>
                      )}
                    </span>
                    <span className={styles.rowParts}>
                      {row.twk} · {row.tiu} · {row.tkp}
                    </span>
                  </div>
                  <div
                    className={styles.stackedTrack}
                    role="img"
                    aria-label={`Komposisi skor TWK ${row.twk}, TIU ${row.tiu}, TKP ${row.tkp} dari 550`}
                  >
                    <span
                      className={styles.segTwk}
                      style={{ width: pct(row.twk) }}
                    />
                    <span
                      className={styles.segTiu}
                      style={{ width: pct(row.tiu) }}
                    />
                    <span
                      className={styles.segTkp}
                      style={{ width: pct(row.tkp) }}
                    />
                  </div>
                </div>
                <span className={styles.rowScore}>{row.score}</span>
              </li>
            ))}
          </ol>
        )}

        {canExpand && (
          <div className={styles.listFooter}>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? (
                <>
                  Ringkas {initialVisibleCount} besar{" "}
                  <ChevronUp size={14} aria-hidden="true" />
                </>
              ) : (
                <>
                  Lihat{" "}
                  {initialVisibleCount + 1 === displayRows.length
                    ? `#${displayRows.length}`
                    : `#${initialVisibleCount + 1}–#${displayRows.length}`}
                  {!inTopVisibleDisplay && currentUser && isBenchmarkMode
                    ? " (termasuk posisimu)"
                    : ""}{" "}
                  <ChevronDown size={14} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
