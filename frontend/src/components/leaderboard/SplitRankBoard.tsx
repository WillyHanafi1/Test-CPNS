"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import styles from "./SplitRankBoard.module.css";

export interface RankBoardEntry {
  rank: number;
  name: string;
  score: number;
  twk: number;
  tiu: number;
  tkp: number;
  is_passed?: boolean;
}

interface SplitRankBoardProps {
  rows: RankBoardEntry[];
  currentUser: RankBoardEntry | null;
  totalParticipants: number;
  /** Optional score of the just-finished attempt (if different from first attempt). */
  attemptScore?: number;
  /** Optional Passing Grade status of the just-finished attempt. */
  attemptPassed?: boolean;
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

function entryPassed(entry: RankBoardEntry): boolean {
  if (typeof entry.is_passed === "boolean") return entry.is_passed;
  return entry.twk >= PG.twk && entry.tiu >= PG.tiu && entry.tkp >= PG.tkp;
}

export default function SplitRankBoard({
  rows,
  currentUser,
  totalParticipants,
  attemptScore,
  attemptPassed,
  initialVisibleCount = 10,
  fullLeaderboardHref,
  showProNudge = false,
  listHeading,
}: SplitRankBoardProps) {
  const [expanded, setExpanded] = useState(false);

  const canExpand = rows.length > initialVisibleCount;
  const visibleRows = expanded ? rows : rows.slice(0, initialVisibleCount);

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

  const isPassed = currentUser ? entryPassed(currentUser) : false;

  const myIndexInRows = currentUser
    ? rows.findIndex((r) => r.name === currentUser.name)
    : -1;
  const inTopVisible =
    currentUser !== null &&
    myIndexInRows >= 0 &&
    myIndexInRows < initialVisibleCount;

  // Find the closest participant strictly ahead in rank (skipping exact tie partners).
  const prevAhead =
    currentUser && myIndexInRows > 0
      ? [...rows.slice(0, myIndexInRows)]
          .reverse()
          .find((r) => r.rank < currentUser.rank) ?? null
      : null;
  const cutoffRow =
    rows.length >= initialVisibleCount
      ? rows[initialVisibleCount - 1]
      : rows[rows.length - 1] ?? null;

  const samePgAsCutoff =
    !!cutoffRow && isPassed === entryPassed(cutoffRow);
  const samePgAsPrev =
    !!prevAhead && isPassed === entryPassed(prevAhead);

  const gapToCutoff =
    currentUser &&
    cutoffRow &&
    samePgAsCutoff &&
    currentUser.rank > initialVisibleCount
      ? Math.max(1, cutoffRow.score - currentUser.score + 1)
      : null;
  const gapToPrev =
    currentUser && prevAhead && samePgAsPrev
      ? Math.max(1, prevAhead.score - currentUser.score + 1)
      : null;
  const showRepeatAttemptNote =
    currentUser !== null &&
    attemptScore !== undefined &&
    (attemptScore !== currentUser.score ||
      (attemptPassed !== undefined && attemptPassed !== isPassed));

  const resolvedTitle =
    listHeading ??
    (expanded
      ? `Semua ${rows.length} peserta teratas`
      : rows.length >= initialVisibleCount
        ? `${initialVisibleCount} besar peserta tryout`
        : "Peringkat peserta tryout");

  const resolvedSub = currentUser
    ? inTopVisible
      ? "Posisimu tersorot langsung di dalam daftar"
      : "Posisimu disematkan di panel kiri agar tetap mudah dibandingkan"
    : "Skor percobaan pertama per peserta pada versi tryout ini";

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
                  dari {totalParticipants.toLocaleString("id-ID")} peserta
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
            <div>
              <span className={styles.scoreLabel}>Skor percobaan ke-1</span>
              <span
                className={`${styles.pgPill} ${isPassed ? styles.pgPillOk : styles.pgPillFail}`}
              >
                {isPassed ? "Lulus PG" : "Belum Lulus PG"}
              </span>
            </div>
            <strong className={styles.scoreBig}>{currentUser.score}</strong>
          </div>
          {showRepeatAttemptNote && (
            <p className={styles.attemptNote}>
              Skor percobaan ini: {attemptScore} (latihan)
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
            {isAlone ? (
              <>
                Skormu menjadi patokan awal pada versi tryout ini. Peringkat
                akan langsung diperbarui saat peserta lain selesai.
              </>
            ) : currentUser.rank === 1 && !isPassed ? (
              <>
                Kamu di peringkat #1 sementara, tetapi belum memenuhi Passing
                Grade. Penuhi PG di semua subtes (TWK 65 · TIU 80 · TKP 166)
                pada paket berikutnya.
              </>
            ) : currentUser.rank === 1 ? (
              <>
                Kamu memimpin peringkat pada versi tryout ini. Pertahankan
                konsistensi di paket berikutnya.
              </>
            ) : !isPassed ? (
              <>
                Penuhi Passing Grade di semua subtes (TWK 65 · TIU 80 · TKP
                166) pada paket berikutnya agar naik ke kelompok lulus PG.
              </>
            ) : !inTopVisible && gapToCutoff !== null ? (
              <>
                Di luar {initialVisibleCount} besar — tinggal{" "}
                <strong>+{gapToCutoff} poin</strong> lagi untuk masuk{" "}
                {initialVisibleCount} besar.
              </>
            ) : gapToPrev !== null && prevAhead ? (
              <>
                Kamu sudah di {initialVisibleCount} besar! Tinggal{" "}
                <strong>+{gapToPrev} poin</strong> untuk menyalip #
                {prevAhead.rank}.
              </>
            ) : (
              <>
                Terus latih subtes terlemahmu untuk menaikkan posisi di paket
                berikutnya.
              </>
            )}
          </div>

          {(fullLeaderboardHref || (showProNudge && (!inTopVisible || !isPassed))) && (
            <div className={styles.railFooter}>
              {fullLeaderboardHref && (
                <Link className={styles.railLink} href={fullLeaderboardHref}>
                  Lihat Leaderboard Lengkap{" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
              {showProNudge && (!inTopVisible || !isPassed) && (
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

        {visibleRows.length === 0 ? (
          <p className={styles.emptyText}>
            Belum ada skor untuk versi tryout ini.
          </p>
        ) : (
          <ol className={styles.rowList}>
            {visibleRows.map((row, index) => {
              const isMine =
                currentUser !== null && row.name === currentUser.name;
              return (
                <li
                  key={`${index}-${row.name}`}
                  className={`${styles.row} ${isMine ? styles.rowMine : ""}`}
                  data-mine={isMine ? "true" : "false"}
                >
                  <span className={styles.rankNum}>#{row.rank}</span>
                  <div className={styles.rowMain}>
                    <div className={styles.rowTop}>
                      <span className={styles.rowNameWrap}>
                        <span className={styles.rowName}>{row.name}</span>
                        {entryPassed(row) && (
                          <span
                            className={styles.rowPgBadge}
                            title="Lulus Passing Grade"
                          >
                            PG
                          </span>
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
              );
            })}
          </ol>
        )}

        {(canExpand || (!currentUser && fullLeaderboardHref)) && (
          <div className={styles.listFooter}>
            {canExpand && (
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
                    Lihat #{initialVisibleCount + 1}–#{rows.length}{" "}
                    <ChevronDown size={14} aria-hidden="true" />
                  </>
                )}
              </button>
            )}
            {!currentUser && fullLeaderboardHref && (
              <Link className={styles.railLink} href={fullLeaderboardHref}>
                Lihat Leaderboard Lengkap{" "}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
