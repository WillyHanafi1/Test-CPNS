"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import sessions from "@/content/tiu-practice.json";
import styles from "../latihan-twk/practice.module.css";

type Topic = (typeof sessions)[number];
type Question = Topic["questions"][number];
type Item = { question: Question; order: number[] };
type Response = { choice: number; unsure: boolean; seconds: number };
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

function Comparison({ item, response }: { item: Item; response: Response }) {
  const { answer, near, options, trick } = item.question;
  const { choice } = response;

  return (
    <div className={styles.comparison}>
      {[answer, near].map((id) => (
        <div key={id} className={id === answer ? styles.best : styles.near}>
          <strong>
            {id === answer ? "Paling tepat" : "Hampir tepat"} ·{" "}
            {letter(item, id)}
            {choice === id && " · Pilihanmu"}
          </strong>
          <p>{options[id].text}</p>
          <p className="muted">{options[id].why}</p>
        </div>
      ))}
      {choice !== answer && choice !== near && (
        <div className={styles.missed}>
          <strong>Pilihanmu · {letter(item, choice)}</strong>
          <p>{options[choice].text}</p>
          <p className="muted">{options[choice].why}</p>
        </div>
      )}
      <div
        style={{
          background: "var(--surface-subtle)",
          border: "1px solid var(--line)",
        }}
      >
        <strong>Rumus &amp; trik cepat</strong>
        <p className="muted">{trick}</p>
      </div>
      <details>
        <summary>Alasan pilihan lainnya</summary>
        {item.order
          .filter((id) => ![answer, near, choice].includes(id))
          .map((id) => (
            <p key={id}>
              <strong>
                {letter(item, id)}. {options[id].text}
              </strong>{" "}
              {options[id].why}
            </p>
          ))}
      </details>
    </div>
  );
}

export default function TiuPractice() {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [unsure, setUnsure] = useState(false);
  const started = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const panel = useRef<HTMLDivElement>(null);

  function resetView(next: Attempt | null) {
    setElapsed(0);
    setAttempt(next);
    setChoice(null);
    setUnsure(false);
  }

  useEffect(() => {
    if (!attempt || attempt.responses[attempt.index] || attempt.index >= attempt.items.length) return;
    started.current = performance.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((performance.now() - started.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [attempt]);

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
      const correct = responses.filter(
        (r, i) => r.choice === items[i].question.answer,
      ).length;
      const review = items.filter(
        ({ question }, i) =>
          responses[i].unsure || responses[i].choice !== question.answer,
      );
      return (
        <section className={`panel ${styles.card}`}>
          <span className="eyebrow">{topic.name} · Hasil sesi</span>
          <h2>
            {correct} dari {items.length} benar
          </h2>
          <p>
            {correct * 5} dari {items.length * 5} poin latihan ·{" "}
            {responses.filter((r) => r.unsure).length} ditandai ragu
            {" · "}{responses.reduce((sum, r) => sum + r.seconds, 0)} detik menjawab
          </p>
          <p className="muted">
            {review.length
              ? "Ulangi soal yang salah atau masih diragukan. Tulis pola cepatnya dulu sebelum membuka pembahasan."
              : "Lanjutkan ke simulasi CAT berbatas waktu untuk menguji kecepatan hitung di kondisi ujian sebenarnya."}{" "}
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
                <RotateCcw size={16} aria-hidden="true" /> Ulangi salah atau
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
              Pilih submateri lain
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
            href={`/panduan/cara-cepat-tiu#bab-${topic.chapter}`}
          >
            Baca materi terkait di panduan TIU
          </Link>
          <h3>Tinjau jawaban</h3>
          {items.map((entry, i) => (
            <details key={entry.question.prompt} className={styles.review}>
              <summary>
                {i + 1}.{" "}
                {responses[i].choice === entry.question.answer
                  ? "Benar"
                  : "Salah"}
                {responses[i].unsure && " · Ragu"} · {responses[i].seconds} dtk — {entry.question.prompt}
              </summary>
              <Comparison item={entry} response={responses[i]} />
            </details>
          ))}
        </section>
      );
    }

    const { question } = item;
    return (
      <section className={`panel ${styles.card}`}>
        <div className={styles.row}>
          <span className="eyebrow">{topic.name}</span>
          <span>
            Soal {index + 1} dari {items.length} · {response?.seconds ?? elapsed} dtk
          </span>
        </div>
        <progress
          aria-label="Soal diperiksa"
          value={responses.length}
          max={items.length}
        />
        <h2 className={styles.prompt} style={{ whiteSpace: "pre-line" }}>{question.prompt}</h2>
        {response ? (
          <>
            <strong
              role="status"
              className={
                response.choice === question.answer
                  ? styles.correct
                  : styles.wrong
              }
            >
              {response.choice === question.answer ? "Benar (+5)" : "Belum tepat (0)"}{" "}
              · Kamu memilih {letter(item, response.choice)}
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
                    responses: [
                      ...responses,
                      { choice, unsure, seconds: Math.round((performance.now() - started.current) / 1000) },
                    ],
                  });
                }}
              >
                Periksa jawaban
              </button>
            </div>
          </>
        )}
        <button className={styles.exit} onClick={() => resetView(null)}>
          Akhiri sesi dan pilih submateri lain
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
          <h2>Pilih submateri TIU</h2>
          <p className="muted">
            Pilih dari 70 soal tanpa login. Waktu menjawab dicatat per soal
            tanpa batas waktu atau peringkat. Soal dan opsi diacak setiap sesi.
            Kecukupan data dan optimasi adalah latihan pengayaan. Bentuk soal
            tersebut belum dipastikan muncul di SKD.
          </p>
          <div className={styles.grid}>
            {sessions.map((topic, i) => (
              <button
                className={`panel ${styles.topic}`}
                key={topic.id}
                onClick={() => start(topic)}
              >
                <span className="eyebrow">
                  Sesi {String(i + 1).padStart(2, "0")} · {topic.questions.length} soal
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
            <h3>Siap uji ritme 110 soal CAT BKN?</h3>
            <p className="muted">
              Setelah menguasai pola cepat per submateri, latih manajemen waktu
              100 menit pada simulasi penuh TWK, TIU, dan TKP.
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
