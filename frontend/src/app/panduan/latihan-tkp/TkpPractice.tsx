"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import sessions from "@/content/tkp-practice.json";
import styles from "../latihan-twk/practice.module.css";

type Topic = (typeof sessions)[number];
type Question = Topic["questions"][number];
type Item = { question: Question; order: number[] };
type Response = { choice: number; unsure: boolean };
type Attempt = {
  topic: Topic;
  items: Item[];
  index: number;
  responses: Response[];
};

function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function letter(item: Item, choice: number) {
  return "ABCDE"[item.order.indexOf(choice)];
}

function findByScore(question: Question, targetScore: number) {
  return question.options.findIndex((option) => option.score === targetScore);
}

function scoreLabel(score: number) {
  if (score === 5) return "Skor +5 · Paling tepat";
  if (score === 4) return "Skor +4 · Hampir maksimal";
  if (score === 3) return "Skor +3 · Cukup, perlu penguatan";
  if (score === 2) return "Skor +2 · Kurang tepat";
  return "Skor +1 · Jebakan TKP";
}

function Comparison({ item, response }: { item: Item; response: Response }) {
  const { options } = item.question;
  const { choice } = response;
  const bestId = findByScore(item.question, 5);
  const nearId = findByScore(item.question, 4);
  const chosenOption = options[choice];
  const remainingIds = item.order
    .filter((id) => ![bestId, nearId, choice].includes(id))
    .sort((a, b) => options[b].score - options[a].score);

  return (
    <div className={styles.comparison}>
      {[bestId, nearId].map((id) => (
        <div key={id} className={id === bestId ? styles.best : styles.near}>
          <strong>
            {id === bestId ? "Skor 5 · Paling tepat" : "Skor 4 · Hampir tepat"}{" "}
            · {letter(item, id)}
            {choice === id && " · Pilihanmu"}
          </strong>
          <p>{options[id].text}</p>
          <p className="muted">{options[id].why}</p>
        </div>
      ))}
      {choice !== bestId && choice !== nearId && (
        <div className={styles.missed}>
          <strong>
            Pilihanmu · Skor {chosenOption.score} · {letter(item, choice)}
          </strong>
          <p>{chosenOption.text}</p>
          <p className="muted">{chosenOption.why}</p>
        </div>
      )}
      <details>
        <summary>Alasan pilihan lainnya (Skor 1–3)</summary>
        {remainingIds.map((id) => (
          <p key={id}>
            <strong>
              {letter(item, id)} (Skor {options[id].score}). {options[id].text}
            </strong>{" "}
            {options[id].why}
          </p>
        ))}
      </details>
    </div>
  );
}

export default function TkpPractice() {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [unsure, setUnsure] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  function resetView(next: Attempt | null) {
    setAttempt(next);
    setChoice(null);
    setUnsure(false);
  }

  useEffect(() => {
    if (attempt) {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "start" });
    }
  }, [attempt]);

  function start(topic: Topic, questions = topic.questions) {
    const items = shuffle(questions).map((question) => ({
      question,
      order: shuffle(question.options.map((_, i) => i)),
    }));
    resetView({ topic, items, index: 0, responses: [] });
  }

  function renderSession({ topic, items, index, responses }: Attempt) {
    const item = items[index];
    const response = responses[index];
    if (!item) {
      const earnedScores = responses.map(
        (r, i) => items[i].question.options[r.choice].score,
      );
      const totalScore = earnedScores.reduce((sum, val) => sum + val, 0);
      const maxScore = items.length * 5;
      const count5 = earnedScores.filter((s) => s === 5).length;
      const count4 = earnedScores.filter((s) => s === 4).length;
      const countLow = earnedScores.filter((s) => s <= 3).length;
      const review = items.filter(
        ({ question }, i) =>
          responses[i].unsure || question.options[responses[i].choice].score <= 3,
      );

      return (
        <section className={`panel ${styles.card}`}>
          <span className="eyebrow">{topic.name} · Hasil sesi</span>
          <h2>
            {totalScore} dari {maxScore} poin latihan
          </h2>
          <p>
            Skor 5: {count5} · Skor 4: {count4} · Skor ≤ 3: {countLow} ·{" "}
            {responses.filter((r) => r.unsure).length} ditandai ragu
          </p>
          <p className="muted">
            {review.length
              ? "Ulangi soal dengan skor 3 ke bawah atau yang masih diragukan. Bandingkan aksi lapis kedua yang membedakan Skor 5 dari Skor 4."
              : "Distribusi skormu sudah kuat di domain ini. Uji ketahanan fokus pada simulasi penuh 45 soal TKP berbatas waktu."}{" "}
            Skor sesi pendek ini tidak menentukan kelulusan SKD.
          </p>
          <div className={styles.actions}>
            {review.length > 0 && (
              <button
                className="button"
                onClick={() =>
                  start(
                    topic,
                    review.map((i) => i.question),
                  )
                }
              >
                <RotateCcw size={16} aria-hidden="true" /> Ulangi skor ≤ 3 atau
                ragu ({review.length})
              </button>
            )}
            <button
              className="button button-secondary"
              onClick={() => start(topic)}
            >
              Ulangi {topic.questions.length} soal
            </button>
            <button
              className="button button-secondary"
              onClick={() => resetView(null)}
            >
              Pilih domain lain
            </button>
          </div>
          <div className={styles.actions}>
            <Link className="button" href="/simulasi-gratis">
              Coba simulasi CAT gratis{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Lihat katalog tryout SKD
            </Link>
          </div>
          <Link
            className="markdown-link"
            href={`/panduan/cara-cepat-tkp#bab-${topic.chapter}`}
          >
            Baca kembali materi {topic.name}
          </Link>
          <h3>Tinjau jawaban</h3>
          {items.map((entry, i) => {
            const score = entry.question.options[responses[i].choice].score;
            return (
              <details key={entry.question.prompt} className={styles.review}>
                <summary>
                  {i + 1}. Skor +{score}
                  {responses[i].unsure && " · Ragu"} — {entry.question.prompt}
                </summary>
                <Comparison item={entry} response={responses[i]} />
              </details>
            );
          })}
        </section>
      );
    }

    const { question } = item;
    const earned = response ? question.options[response.choice].score : null;
    return (
      <section className={`panel ${styles.card}`}>
        <div className={styles.row}>
          <span className="eyebrow">{topic.name}</span>
          <span>
            Soal {index + 1} dari {items.length}
          </span>
        </div>
        <progress
          aria-label="Soal diperiksa"
          value={responses.length}
          max={items.length}
        />
        <h2 className={styles.prompt}>{question.prompt}</h2>
        {response && earned !== null ? (
          <>
            <strong
              role="status"
              className={
                earned === 5
                  ? styles.correct
                  : earned === 4
                    ? undefined
                    : styles.wrong
              }
              style={earned === 4 ? { color: "var(--warning)" } : undefined}
            >
              {scoreLabel(earned)} · Kamu memilih{" "}
              {letter(item, response.choice)}
              {response.unsure && " · Ditandai ragu"}
            </strong>
            <Comparison item={item} response={response} />
            <button
              className="button"
              onClick={() =>
                resetView({ topic, items, responses, index: index + 1 })
              }
            >
              {index + 1 === items.length ? "Lihat hasil" : "Soal berikutnya"}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <div
              className={styles.answers}
              role="group"
              aria-label="Pilih satu jawaban"
            >
              {item.order.map((id, i) => (
                <button
                  className={styles.option}
                  key={id}
                  aria-pressed={choice === id}
                  onClick={() => setChoice(id)}
                >
                  <b>{"ABCDE"[i]}</b>
                  <span>{question.options[id].text}</span>
                  {choice === id && <Check size={18} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <div className={styles.row}>
              <label className={styles.unsure}>
                <input
                  type="checkbox"
                  checked={unsure}
                  onChange={(e) => setUnsure(e.target.checked)}
                />
                Masih ragu
              </label>
              <button
                className="button"
                disabled={choice === null}
                onClick={() => {
                  if (choice === null) return;
                  resetView({
                    topic,
                    items,
                    index,
                    responses: [...responses, { choice, unsure }],
                  });
                }}
              >
                Periksa skor
              </button>
            </div>
          </>
        )}
        <button className={styles.exit} onClick={() => resetView(null)}>
          Akhiri sesi dan pilih domain lain
        </button>
      </section>
    );
  }

  return (
    <div className={styles.root} ref={panel} tabIndex={-1}>
      {attempt ? (
        renderSession(attempt)
      ) : (
        <>
          <h2>Pilih domain TKP</h2>
          <p className="muted">
            Enam domain resmi TKP sesuai KepmenPANRB 674/2026 (30 skenario HOTS)
            dengan gradasi skor 1–5 tanpa perlu login. Urutan soal dan opsi
            diacak setiap sesi. Sesi tanpa batas waktu ini tidak masuk riwayat
            atau peringkat tryout.
          </p>
          <div className={styles.grid}>
            {sessions.map((topic, i) => (
              <button
                className={`panel ${styles.topic}`}
                key={topic.id}
                onClick={() => start(topic)}
              >
                <span className="eyebrow">
                  Domain 0{i + 1} · {topic.questions.length} soal
                </span>
                <strong>{topic.name}</strong>
                <span className="muted">{topic.description}</span>
                <span className={styles.start}>
                  Mulai latihan <ArrowRight size={16} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
          <section className={`panel ${styles.card}`}>
            <span className="eyebrow">Langkah berikutnya</span>
            <h3>Uji ritme 35 menit TKP di simulasi CAT penuh</h3>
            <p className="muted">
              Biasakan membedakan Skor 5 vs Skor 4 di bawah tekanan waktu ujian
              SKD 110 soal (100 menit).
            </p>
            <div className={styles.actions}>
              <Link className="button" href="/simulasi-gratis">
                Mulai simulasi CAT gratis{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="button button-secondary" href="/catalog">
                Buka katalog paket tryout
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
