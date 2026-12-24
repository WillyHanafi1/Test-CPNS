"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Info,
  Play,
  RotateCcw,
  Send,
} from "lucide-react";
import rawDataset from "@/content/mini-tryout.json";
import {
  CATEGORY_LABELS,
  FULL_SKD_TOTAL_MAX,
  KEPMENPANRB_674_2026_THRESHOLDS,
  MINI_TRYOUT_DURATION_SECONDS,
  PROJECTION_MULTIPLIERS,
  formatTimer,
  scoreMiniTryout,
  type MiniTryoutAnswers,
  type MiniTryoutCategory,
  type MiniTryoutDataset,
  type OptionLabel,
} from "@/lib/mini-tryout";
import styles from "./mini-tryout.module.css";

const DATASET = rawDataset as MiniTryoutDataset;
const QUESTIONS = DATASET.questions;

type ExamPhase = "intro" | "exam" | "result";
type ReviewFilter = "ALL" | "NEEDS_REVIEW" | MiniTryoutCategory;

function formatMarginText(margin: number): string {
  if (margin > 0) return `+${margin} di atas ambang`;
  if (margin === 0) return "Tepat di ambang batas";
  return `${margin} di bawah ambang`;
}

export default function MiniTryoutClient() {
  const [phase, setPhase] = useState<ExamPhase>("intro");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<MiniTryoutAnswers>({});
  const [doubts, setDoubts] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(MINI_TRYOUT_DURATION_SECONDS);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("ALL");

  const deadlineRef = useRef<number | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const scrollToTop = useCallback(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const finishExam = useCallback(
    (isAuto: boolean) => {
      const now = Date.now();
      const spent = startedAtRef.current
        ? Math.min(
            MINI_TRYOUT_DURATION_SECONDS,
            Math.max(1, Math.round((now - startedAtRef.current) / 1000)),
          )
        : MINI_TRYOUT_DURATION_SECONDS - secondsLeft;

      deadlineRef.current = null;
      setElapsedSeconds(isAuto ? MINI_TRYOUT_DURATION_SECONDS : spent);
      setAutoSubmitted(isAuto);
      setConfirmFinish(false);
      setReviewFilter("ALL");
      setPhase("result");
      scrollToTop();
    },
    [scrollToTop, secondsLeft],
  );

  useEffect(() => {
    if (phase !== "exam") return;
    const interval = window.setInterval(() => {
      if (!deadlineRef.current) return;
      const remaining = Math.ceil((deadlineRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        setSecondsLeft(0);
        window.clearInterval(interval);
        finishExam(true);
      } else {
        setSecondsLeft(remaining);
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [phase, finishExam]);

  function startExam() {
    const now = Date.now();
    startedAtRef.current = now;
    deadlineRef.current = now + MINI_TRYOUT_DURATION_SECONDS * 1000;
    setAnswers({});
    setDoubts({});
    setCurrentIndex(0);
    setSecondsLeft(MINI_TRYOUT_DURATION_SECONDS);
    setElapsedSeconds(0);
    setAutoSubmitted(false);
    setConfirmFinish(false);
    setReviewFilter("ALL");
    setPhase("exam");
    scrollToTop();
  }

  function selectOption(questionId: number, label: OptionLabel) {
    setAnswers((prev) => ({ ...prev, [questionId]: label }));
  }

  function toggleDoubt(questionId: number) {
    setDoubts((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  }

  function goToQuestion(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= QUESTIONS.length) return;
    setCurrentIndex(nextIndex);
    setConfirmFinish(false);
  }

  const answeredCount = useMemo(
    () => QUESTIONS.filter((q) => Boolean(answers[q.id])).length,
    [answers],
  );
  const doubtCount = useMemo(
    () => QUESTIONS.filter((q) => Boolean(doubts[q.id])).length,
    [doubts],
  );
  const unansweredCount = QUESTIONS.length - answeredCount;

  const result = useMemo(
    () => (phase === "result" ? scoreMiniTryout(QUESTIONS, answers) : null),
    [phase, answers],
  );

  const filteredReviews = useMemo(() => {
    if (!result) return [];
    if (reviewFilter === "ALL") return result.reviews;
    if (reviewFilter === "NEEDS_REVIEW") {
      return result.reviews.filter((item) => !item.isBest);
    }
    return result.reviews.filter(
      (item) => item.question.category === reviewFilter,
    );
  }, [result, reviewFilter]);

  const needsReviewCount = useMemo(
    () => (result ? result.reviews.filter((item) => !item.isBest).length : 0),
    [result],
  );

  if (phase === "intro") {
    return (
      <div className={styles.root} ref={rootRef} tabIndex={-1}>
        <section className={`panel ${styles.introCard}`}>
          <div className="stack" style={{ gap: 10 }}>
            <span className="eyebrow">
              SIMULASI CAT BKN · GRATIS TANPA LOGIN
            </span>
            <h2>Uji Kesiapan SKD CPNS 2026 dalam 15 Menit</h2>
            <p className="muted">
              Kerjakan 15 soal HOTS pilihan yang mewakili tiga subtes resmi SKD
              CPNS (5 TWK, 5 TIU, 5 TKP) menggunakan antarmuka CAT berbatas
              waktu. Selesai ujian, Anda langsung melihat nilai aktual, proyeksi
              proporsional ke 110 soal terhadap ambang batas KepmenPANRB
              674/2026, serta pembahasan seluruh 5 opsi.
            </p>
          </div>

          <div className={styles.introStats}>
            <div className={styles.statBox}>
              <strong>15 Soal</strong>
              <span>5 TWK · 5 TIU · 5 TKP</span>
            </div>
            <div className={styles.statBox}>
              <strong>15 Menit</strong>
              <span>Timer hitung mundur CAT</span>
            </div>
            <div className={styles.statBox}>
              <strong>Tanpa Login</strong>
              <span>Langsung mulai di browser</span>
            </div>
            <div className={styles.statBox}>
              <strong>Proyeksi 110</strong>
              <span>Skala KepmenPANRB 674/2026</span>
            </div>
          </div>

          <div className={styles.segmentPreviewGrid}>
            <div className={styles.segmentPreviewCard}>
              <span className="badge">Soal 1–5 · TWK</span>
              <strong>{CATEGORY_LABELS.TWK}</strong>
              <p>
                5 soal HOTS (Benar +5, Salah/Kosong 0). Proyeksi 110 soal: skor
                TWK × {PROJECTION_MULTIPLIERS.TWK} (ambang batas ≥{" "}
                {KEPMENPANRB_674_2026_THRESHOLDS.TWK}).
              </p>
            </div>
            <div className={styles.segmentPreviewCard}>
              <span className="badge">Soal 6–10 · TIU</span>
              <strong>{CATEGORY_LABELS.TIU}</strong>
              <p>
                5 soal verbal, numerik, dan figural/analitis (Benar +5,
                Salah/Kosong 0). Proyeksi 110 soal: skor TIU ×{" "}
                {PROJECTION_MULTIPLIERS.TIU} (ambang batas ≥{" "}
                {KEPMENPANRB_674_2026_THRESHOLDS.TIU}).
              </p>
            </div>
            <div className={styles.segmentPreviewCard}>
              <span className="badge">Soal 11–15 · TKP</span>
              <strong>{CATEGORY_LABELS.TKP}</strong>
              <p>
                5 studi kasus perilaku ASN (bobot opsi 1–5 poin, kosong 0).
                Proyeksi 110 soal: skor TKP × {PROJECTION_MULTIPLIERS.TKP}{" "}
                (ambang batas ≥ {KEPMENPANRB_674_2026_THRESHOLDS.TKP}).
              </p>
            </div>
          </div>

          <ul className={styles.rulesList}>
            <li>
              Navigasi bebas antar 15 soal dengan indikator warna CAT: hijau
              (sudah dijawab), kuning (ragu-ragu), dan merah (belum dijawab).
            </li>
            <li>
              Jika waktu 15 menit habis, jawaban yang sudah dipilih akan otomatis
              dikumpulkan dan langsung dinilai.
            </li>
            <li>
              Mini tryout ini dijalankan lokal di browser tanpa menyimpan data
              pribadi. Untuk simulasi penuh 110 soal 100 menit, lanjutkan ke TO
              1 Gratis di Katalog Paket.
            </li>
          </ul>

          <div className={styles.actionsRow}>
            <button type="button" className="button" onClick={startExam}>
              <Play size={17} aria-hidden="true" />
              Mulai Mini Tryout Sekarang
            </button>
            <Link href="/catalog" className="button button-secondary">
              Lihat Paket Penuh 110 Soal
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (phase === "exam") {
    const question = QUESTIONS[currentIndex];
    const selectedLabel = answers[question.id];
    const isDoubt = Boolean(doubts[question.id]);
    const isLowTime = secondsLeft <= 120;

    return (
      <div className={styles.root} ref={rootRef} tabIndex={-1}>
        <div className={styles.examTopBar}>
          <div className={styles.examMetaGroup}>
            <span className="badge">{question.category}</span>
            <strong>
              Soal {currentIndex + 1} dari {QUESTIONS.length}
            </strong>
            <span className="muted" style={{ fontSize: 13.5 }}>
              Terjawab {answeredCount}/{QUESTIONS.length}
              {doubtCount > 0 ? ` · Ragu ${doubtCount}` : ""}
            </span>
          </div>

          <div className={styles.examMetaGroup}>
            <div
              role="timer"
              aria-label={`Sisa waktu ${formatTimer(secondsLeft)}`}
              className={`${styles.timerPill} ${
                isLowTime ? styles.timerPillWarning : ""
              }`}
            >
              <Clock size={16} aria-hidden="true" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>
            <button
              type="button"
              className="button button-small"
              onClick={() => {
                if (unansweredCount > 0 || doubtCount > 0) {
                  setConfirmFinish(true);
                } else {
                  finishExam(false);
                }
              }}
            >
              <Send size={15} aria-hidden="true" />
              Selesai &amp; Lihat Nilai
            </button>
          </div>
        </div>

        {confirmFinish && (
          <div className={styles.confirmBanner} role="alert">
            <div>
              <strong>Konfirmasi kumpulkan jawaban:</strong>{" "}
              {unansweredCount > 0
                ? `masih ada ${unansweredCount} soal belum dijawab`
                : "seluruh soal sudah terjawab"}
              {doubtCount > 0
                ? ` dan ${doubtCount} soal ditandai ragu-ragu`
                : ""}
              . Tetap akhiri mini tryout sekarang?
            </div>
            <div className={styles.actionsRow}>
              <button
                type="button"
                className="button button-small"
                onClick={() => finishExam(false)}
              >
                Ya, Kumpulkan Sekarang
              </button>
              <button
                type="button"
                className="button button-small button-secondary"
                onClick={() => setConfirmFinish(false)}
              >
                Lanjut Mengerjakan
              </button>
            </div>
          </div>
        )}

        <div className={styles.examGrid}>
          <section
            className={`panel ${styles.questionCard}`}
            aria-label={`Soal nomor ${question.id}`}
          >
            <div className={styles.questionHeader}>
              <div className={styles.examMetaGroup}>
                <span className="badge">{question.category}</span>
                <span className="muted" style={{ fontSize: 13.5 }}>
                  {CATEGORY_LABELS[question.category]}
                </span>
              </div>
              <span className="badge badge-neutral">
                {question.category === "TKP"
                  ? "Bobot 1–5 poin"
                  : "Benar +5 · Salah 0"}
              </span>
            </div>

            <div className={styles.questionPrompt}>{question.prompt}</div>

            <div
              className={styles.optionsList}
              role="group"
              aria-label={`Pilihan jawaban soal ${question.id}`}
            >
              {question.options.map((opt) => {
                const isSelected = selectedLabel === opt.label;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    className={styles.optionButton}
                    aria-pressed={isSelected}
                    onClick={() => selectOption(question.id, opt.label)}
                  >
                    <span className={styles.optionLetter}>{opt.label}</span>
                    <span>{opt.text}</span>
                    {isSelected && (
                      <Check
                        size={18}
                        className={styles.optionCheck}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className={styles.questionFooter}>
              <button
                type="button"
                className={styles.doubtButton}
                aria-pressed={isDoubt}
                onClick={() => toggleDoubt(question.id)}
              >
                <Flag size={15} aria-hidden="true" />
                {isDoubt ? "Ditandai Ragu-Ragu" : "Tandai Ragu-Ragu"}
              </button>

              <div className={styles.navControls}>
                <button
                  type="button"
                  className="button button-secondary button-small"
                  disabled={currentIndex === 0}
                  onClick={() => goToQuestion(currentIndex - 1)}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  Sebelumnya
                </button>
                {currentIndex < QUESTIONS.length - 1 ? (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => goToQuestion(currentIndex + 1)}
                  >
                    Berikutnya
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => {
                      if (unansweredCount > 0 || doubtCount > 0) {
                        setConfirmFinish(true);
                      } else {
                        finishExam(false);
                      }
                    }}
                  >
                    Selesai &amp; Lihat Nilai
                    <CheckCircle2 size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </section>

          <aside
            className={`panel ${styles.navSidebar}`}
            aria-label="Navigasi nomor soal"
          >
            <div className="between">
              <h3>Navigasi Soal</h3>
              <span className="muted" style={{ fontSize: 13 }}>
                {answeredCount}/{QUESTIONS.length}
              </span>
            </div>

            <div className={styles.navGrid}>
              {QUESTIONS.map((item, idx) => {
                const isAnswered = Boolean(answers[item.id]);
                const isItemDoubt = Boolean(doubts[item.id]);
                const isCurrent = idx === currentIndex;
                const statusLabel = isItemDoubt
                  ? "Ragu-ragu"
                  : isAnswered
                    ? "Sudah dijawab"
                    : "Belum dijawab";
                const cellClasses = [
                  styles.navCell,
                  isItemDoubt
                    ? styles.navCellDoubt
                    : isAnswered
                      ? styles.navCellAnswered
                      : "",
                  isCurrent ? styles.navCellCurrent : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cellClasses}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={`Soal ${item.id} (${item.category}) — ${statusLabel}`}
                    onClick={() => goToQuestion(idx)}
                  >
                    {item.id}
                  </button>
                );
              })}
            </div>

            <div className={styles.navLegend}>
              <div className={styles.legendItem}>
                <span
                  className={`${styles.legendSwatch} ${styles.swatchAnswered}`}
                />
                <span>Dijawab ({answeredCount})</span>
              </div>
              <div className={styles.legendItem}>
                <span
                  className={`${styles.legendSwatch} ${styles.swatchDoubt}`}
                />
                <span>Ragu ({doubtCount})</span>
              </div>
              <div className={styles.legendItem}>
                <span
                  className={`${styles.legendSwatch} ${styles.swatchUnanswered}`}
                />
                <span>Belum ({unansweredCount})</span>
              </div>
              <div className={styles.legendItem}>
                <span
                  className={`${styles.legendSwatch} ${styles.swatchCurrent}`}
                />
                <span>Aktif (#{question.id})</span>
              </div>
            </div>

            <div className={styles.navSegmentHint}>
              <span>No. 1–5: TWK</span>
              <span>No. 6–10: TIU</span>
              <span>No. 11–15: TKP</span>
            </div>

            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => {
                if (unansweredCount > 0 || doubtCount > 0) {
                  setConfirmFinish(true);
                } else {
                  finishExam(false);
                }
              }}
            >
              <Send size={15} aria-hidden="true" />
              Selesai &amp; Lihat Nilai
            </button>
          </aside>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className={styles.root} ref={rootRef} tabIndex={-1}>
      <section className={`panel ${styles.resultHero}`}>
        <div className="between" style={{ flexWrap: "wrap", gap: 10 }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="eyebrow">HASIL MINI TRYOUT · 15 SOAL</span>
            <h2>
              {result.allThresholdsPassed
                ? "Proyeksi Memenuhi Nilai Ambang Batas 2026"
                : `Proyeksi Belum Memenuhi Ambang Batas (${result.failedSegments.join(", ")})`}
            </h2>
          </div>
          <span
            className={
              result.allThresholdsPassed
                ? "badge badge-green"
                : "badge badge-danger"
            }
          >
            {result.allThresholdsPassed ? (
              <>
                <CheckCircle2 size={14} aria-hidden="true" />
                Proyeksi Lolos Ambang Batas
              </>
            ) : (
              <>
                <AlertTriangle size={14} aria-hidden="true" />
                Perlu Ditingkatkan ({result.failedSegments.join(", ")})
              </>
            )}
          </span>
        </div>

        <p className="muted" style={{ fontSize: 14 }}>
          {autoSubmitted
            ? "Waktu 15 menit berakhir — jawaban dikumpulkan otomatis."
            : `Selesai dalam ${formatTimer(elapsedSeconds)} dari 15:00.`}{" "}
          Terjawab {result.answeredCount} dari {result.totalQuestionCount} soal
          · {result.bestCount} jawaban meraih skor penuh (5 poin).
        </p>

        <div className={styles.disclaimerBox} role="note">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Catatan Proyeksi 15 Soal:</strong> Angka skala 110 soal di
            bawah ini adalah <strong>proyeksi proporsional</strong> (TWK ×{" "}
            {PROJECTION_MULTIPLIERS.TWK}, TIU × {PROJECTION_MULTIPLIERS.TIU},
            TKP × {PROJECTION_MULTIPLIERS.TKP}) untuk memetakan posisi awal
            terhadap ambang batas jalur umum KepmenPANRB 674/2026 (TWK ≥ 65, TIU
            ≥ 80, TKP ≥ 166). Karena jumlah soal hanya 15 butir, proyeksi ini
            bersifat indikatif—uji daya tahan dan akurasi penuh pada simulasi
            110 soal dalam 100 menit.
          </div>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <h3>Skor Aktual Mini Tryout (Maksimal 75)</h3>
          <div className={styles.actualScoreGrid}>
            {result.segmentList.map((seg) => (
              <div key={seg.category} className={styles.scoreCard}>
                <span className={styles.scoreCardLabel}>{seg.category}</span>
                <span className={styles.scoreCardValue}>
                  {seg.actualScore}
                  <span className="muted" style={{ fontSize: 15 }}>
                    /{seg.actualMax}
                  </span>
                </span>
                <span className={styles.scoreCardMeta}>
                  {seg.bestCount}/{seg.questionCount} skor penuh
                </span>
              </div>
            ))}
            <div className={`${styles.scoreCard} ${styles.scoreCardHighlight}`}>
              <span className={styles.scoreCardLabel}>Total Mini</span>
              <span className={styles.scoreCardValue}>
                {result.totalActual}
                <span className="muted" style={{ fontSize: 15 }}>
                  /{result.totalActualMax}
                </span>
              </span>
              <span className={styles.scoreCardMeta}>
                Terjawab {result.answeredCount}/{result.totalQuestionCount}
              </span>
            </div>
          </div>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <h3>Proyeksi SKD 110 Soal vs Ambang Batas KepmenPANRB 674/2026</h3>
            <span className="badge">
              Total Proyeksi: {result.totalProjected} / {FULL_SKD_TOTAL_MAX}
            </span>
          </div>
          <div className={styles.projectionGrid}>
            {result.segmentList.map((seg) => {
              const fillPercent = Math.min(
                100,
                Math.round((seg.projectedScore / seg.projectedMax) * 100),
              );
              const thresholdPercent = Math.round(
                (seg.threshold / seg.projectedMax) * 100,
              );
              return (
                <div key={seg.category} className={styles.projectionCard}>
                  <div className={styles.projectionHead}>
                    <strong>
                      {seg.category} (×{seg.multiplier})
                    </strong>
                    <span
                      className={
                        seg.passedThreshold
                          ? "badge badge-green"
                          : "badge badge-danger"
                      }
                    >
                      {seg.passedThreshold ? "Lolos" : "Di bawah ambang"}
                    </span>
                  </div>
                  <div className={styles.projectionNumbers}>
                    <strong>{seg.projectedScore}</strong>
                    <span className="muted">/ {seg.projectedMax}</span>
                  </div>
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={`Proyeksi ${seg.category} ${seg.projectedScore} dari ${seg.projectedMax}`}
                    aria-valuenow={seg.projectedScore}
                    aria-valuemin={0}
                    aria-valuemax={seg.projectedMax}
                  >
                    <div
                      className={
                        seg.passedThreshold
                          ? styles.progressFillPass
                          : styles.progressFillFail
                      }
                      style={{ width: `${fillPercent}%` }}
                    />
                    <div
                      className={styles.thresholdMarker}
                      style={{ left: `${thresholdPercent}%` }}
                      title={`Ambang batas ${seg.threshold}`}
                    />
                  </div>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Ambang batas umum: <strong>≥ {seg.threshold}</strong> ·{" "}
                    {formatMarginText(seg.margin)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles.ctaBanner} aria-labelledby="cta-lanjut-skd">
        <div className="stack" style={{ gap: 6 }}>
          <span className="eyebrow">LANGKAH BERIKUTNYA</span>
          <h3 id="cta-lanjut-skd">
            Siap Menguji Stamina Penuh 110 Soal dalam 100 Menit?
          </h3>
          <p className="muted" style={{ fontSize: 14 }}>
            Lanjutkan ke paket TO 1 Gratis berstandar CAT BKN untuk melihat
            analitik waktu pengerjaan, peta kelemahan per submateri, dan posisi
            di leaderboard nasional, atau simulasikan skenario skor Anda dengan
            Kalkulator Passing Grade 2026.
          </p>
        </div>
        <div className={styles.actionsRow}>
          <Link href="/catalog" className="button">
            Kerjakan TO 1 Gratis — 110 Soal, 100 Menit
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/alat/kalkulator-passing-grade-cpns"
            className="button button-secondary"
          >
            <Calculator size={16} aria-hidden="true" />
            Kalkulator Passing Grade 2026
          </Link>
          <button
            type="button"
            className="button button-secondary"
            onClick={startExam}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Ulangi Mini Tryout
          </button>
        </div>
      </section>

      <section
        className={styles.reviewSection}
        aria-labelledby="pembahasan-mini-tryout"
      >
        <div className="between" style={{ flexWrap: "wrap", gap: 10 }}>
          <div className="stack" style={{ gap: 4 }}>
            <h2 id="pembahasan-mini-tryout">Pembahasan Lengkap per Soal</h2>
            <p className="muted" style={{ fontSize: 14 }}>
              Klik setiap soal untuk membandingkan pilihan Anda, opsi terbaik
              (Skor 5), langkah penyelesaian, dan alasan seluruh 5 opsi.
            </p>
          </div>
        </div>

        <div
          className={styles.reviewFilters}
          role="group"
          aria-label="Filter pembahasan soal"
        >
          {(
            [
              ["ALL", `Semua (${result.reviews.length})`],
              ["NEEDS_REVIEW", `Perlu Ditinjau (${needsReviewCount})`],
              ["TWK", "TWK (5)"],
              ["TIU", "TIU (5)"],
              ["TKP", "TKP (5)"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="filter"
              aria-pressed={reviewFilter === key}
              onClick={() => setReviewFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredReviews.length === 0 ? (
          <div className="panel muted">
            Semua soal pada filter ini sudah meraih skor penuh (5 poin).
          </div>
        ) : (
          filteredReviews.map((item) => {
            const { question, selectedLabel, bestOption, earnedScore, isBest } =
              item;
            const statusClass = !item.isAnswered
              ? "badge badge-neutral"
              : isBest
                ? "badge badge-green"
                : earnedScore > 0
                  ? "badge badge-amber"
                  : "badge badge-danger";
            const statusText = !item.isAnswered
              ? "Tidak dijawab (0)"
              : isBest
                ? `Skor ${earnedScore} · Tepat`
                : question.category === "TKP"
                  ? `Skor ${earnedScore}/5`
                  : "Skor 0 · Belum tepat";

            return (
              <details
                key={question.id}
                className={styles.reviewCard}
                open={!isBest && reviewFilter === "NEEDS_REVIEW"}
              >
                <summary className={styles.reviewSummary}>
                  <span className={styles.reviewSummaryLeft}>
                    <span className="badge">{question.category}</span>
                    <span>
                      Soal {question.id} · {question.subtopic}
                    </span>
                  </span>
                  <span className={styles.reviewOptionBadges}>
                    <span className="muted" style={{ fontSize: 13 }}>
                      Pilihan: <strong>{selectedLabel ?? "—"}</strong> · Kunci:{" "}
                      <strong>{bestOption.label}</strong>
                    </span>
                    <span className={statusClass}>{statusText}</span>
                  </span>
                </summary>

                <div className={styles.reviewBody}>
                  <div className={styles.reviewPrompt}>{question.prompt}</div>

                  <div className={styles.explanationBox}>
                    <strong>Pembahasan &amp; Kunci Penalaran</strong>
                    <span>{question.explanation}</span>
                  </div>

                  <div className={styles.reviewOptionsList}>
                    {question.options.map((opt) => {
                      const isBestOpt = opt.label === bestOption.label;
                      const isUserChoice = opt.label === selectedLabel;
                      const optionClass = [
                        styles.reviewOptionItem,
                        isBestOpt
                          ? styles.reviewOptionBest
                          : isUserChoice
                            ? opt.score > 0
                              ? styles.reviewOptionChosenPartial
                              : styles.reviewOptionChosenWrong
                            : "",
                      ]
                        .filter(Boolean)
                        .join(" ");

                      return (
                        <div key={opt.label} className={optionClass}>
                          <div className={styles.reviewOptionHeader}>
                            <strong>
                              {opt.label}. {opt.text}
                            </strong>
                            <div className={styles.reviewOptionBadges}>
                              {isUserChoice && (
                                <span className="badge">Pilihanmu</span>
                              )}
                              {isBestOpt && (
                                <span className="badge badge-green">
                                  Skor 5 · Terbaik
                                </span>
                              )}
                              {!isBestOpt && (
                                <span className="badge badge-neutral">
                                  Skor {opt.score}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="muted">{opt.why}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </details>
            );
          })
        )}
      </section>
    </div>
  );
}
