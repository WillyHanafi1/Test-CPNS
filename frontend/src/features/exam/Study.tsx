import { useState } from "react";
import { Bookmark, Check, NotebookPen, RotateCcw, ZoomIn } from "lucide-react";
import { useResource } from "@/lib/useResource";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import {
  ExamText,
  QuestionImage,
  ReviewChoices,
  type ExamImage,
  type ReviewQuestion,
} from "./ExamLayout";
import type { ExamScores, Subject } from "./evaluation";
import styles from "./study.module.css";

export const reasons = {
  concept: "Belum memahami konsep",
  reading: "Salah membaca",
  calculation: "Salah menghitung",
  rush: "Terburu-buru",
  doubt: "Ragu saat merevisi",
  time: "Kehabisan waktu",
  guess: "Menebak",
};
export type Cause = keyof typeof reasons;
export type Entry = {
  note: string;
  reason: Cause | null;
  saved: boolean;
  understood: boolean;
  reviewed: boolean;
};
export type Goal = { segment: Subject; target: number };
export type Previous = ExamScores & {
  id: string;
  date: string;
  same_package: boolean;
  same_revision: boolean;
  goal: Goal | null;
  reasons: Cause[];
  saved_count: number;
  blank: number | null;
  revision_net: number | null;
  median_ms: Record<string, number | null>;
  topics: {
    segment: string;
    topic: string | null;
    total: number;
    earned: number;
    maximum: number;
  }[];
};
type Data = {
  entries: Record<string, Entry>;
  goal: Goal | null;
  version: number;
  previous?: Previous[];
};
const empty: Entry = {
  note: "",
  reason: null,
  saved: false,
  understood: false,
  reviewed: false,
};

type Draft = { base: Entry; entry: Entry };
function sameEntry(a: Entry, b: Entry) {
  return (Object.keys(empty) as (keyof Entry)[]).every((k) => a[k] === b[k]);
}

export function useStudy(session: string, enabled: boolean, history = false) {
  const { user } = useAuth();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const prefix = JSON.stringify([user?.id, session]);
  function setDraft(id: string, draft?: Draft) {
    setDrafts((previous) => {
      const next = { ...previous };
      if (draft) next[prefix + id] = draft;
      else delete next[prefix + id];
      return next;
    });
  }
  const url = "/exam/session/" + session + "/study";
  const resource = useResource<Data>(
    url + (history ? "?history=true" : ""),
    enabled,
  );
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [conflict, setConflict] = useState(false);
  const data = resource.data;
  async function save(
    change:
      | { question_id: string; entry: Entry | null }
      | { goal: Goal | null },
  ) {
    if (busy || !data || conflict || resource.refreshing || resource.error)
      return false;
    setBusy(true);
    setFailure("");
    try {
      const saved = await api<Data>(url, {
        method: "POST",
        body: JSON.stringify({ version: data.version, ...change }),
      });
      if (!Number.isInteger(saved.version))
        throw new Error("Penyimpanan belum dikonfirmasi.");
      resource.setData({ ...saved, previous: data.previous });
      return true;
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Gagal menyimpan.");
      setConflict(e instanceof ApiError && e.status === 409);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    data: data?.entries ? data : null,
    draft: (id: string) => drafts[prefix + id],
    setDraft,
    loading: resource.loading || resource.refreshing,
    error: resource.error || failure,
    conflict: conflict || !!resource.error,
    busy,
    save,
    reload: () => {
      setConflict(false);
      setFailure("");
      resource.reload();
    },
  };
}
export type Study = ReturnType<typeof useStudy>;
export function StudyError({ study }: { study: Study }) {
  if (!study.error) return null;
  return (
    <div role="alert" className={styles.notice}>
      {study.error}{" "}
      {(study.conflict || !study.data) && (
        <button
          className="button button-secondary button-small"
          onClick={study.reload}
        >
          Muat ulang data belajar
        </button>
      )}
    </div>
  );
}

export function Reflection({
  study,
  q,
  optimal,
}: {
  study: Study;
  q: ReviewQuestion;
  optimal: boolean;
}) {
  const stored = study.data?.entries[q.id] ?? empty;
  const pending = study.draft(q.id);
  const draft = pending?.entry ?? stored;
  const [message, setMessage] = useState("");
  const dirty = !sameEntry(draft, stored);
  // Versioning covers the whole session. Ask only when this question changed.
  const diverged = dirty && !!pending && !sameEntry(pending.base, stored);
  function edit(value: Partial<Entry>) {
    setMessage("");
    const entry = { ...draft, ...value };
    study.setDraft(
      q.id,
      sameEntry(entry, stored) ? undefined : { entry, base: stored },
    );
  }
  async function submit(clear: boolean) {
    if (diverged) return;
    if (
      clear &&
      !window.confirm("Hapus catatan, penanda, dan progres soal ini?")
    )
      return;
    const entry = clear
      ? null
      : {
          ...draft,
          note: draft.note.trim(),
          reviewed: draft.reviewed || draft.understood,
        };
    if (await study.save({ question_id: q.id, entry })) {
      study.setDraft(q.id);
      setMessage(clear ? "Catatan dihapus." : "Tersimpan di akunmu.");
    }
  }
  return (
    <fieldset disabled={study.busy} className={styles.reflect}>
      <div className={styles.heading}>
        <h3>
          <NotebookPen size={17} aria-hidden="true" /> Catatan belajar
        </h3>
        {stored.reviewed && <span className={styles.tag}>Sudah ditinjau</span>}
      </div>
      {diverged && (
        <section className={styles.tile}>
          <strong role="alert">
            Catatan soal ini berubah di perangkat lain.
          </strong>
          <div>
            <b>Versi tersimpan</b>
            <p style={{ whiteSpace: "pre-wrap" }}>
              {stored.note || "Tidak ada catatan."}
            </p>
            <p>
              {[
                stored.saved && "Disimpan",
                stored.reviewed && "Sudah ditinjau",
                stored.understood && "Sudah paham",
                stored.reason && reasons[stored.reason],
              ]
                .filter(Boolean)
                .join(" · ") || "Tanpa penanda atau alasan."}
            </p>
          </div>
          <p>
            Formulir di bawah berisi drafmu. Jika kamu mempertahankannya, klik
            Simpan catatan untuk mengganti versi tersimpan.
          </p>
          <div className="inline">
            <button
              type="button"
              className="button button-small"
              onClick={() => study.setDraft(q.id)}
            >
              Gunakan versi tersimpan
            </button>
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={() =>
                study.setDraft(q.id, { base: stored, entry: draft })
              }
            >
              Pertahankan draf
            </button>
          </div>
        </section>
      )}
      <div className={styles.checks}>
        <label>
          <input
            type="checkbox"
            disabled={diverged}
            checked={draft.saved}
            onChange={(e) => edit({ saved: e.target.checked })}
          />{" "}
          Simpan soal
        </label>
        <label>
          <input
            type="checkbox"
            disabled={diverged}
            checked={draft.reviewed}
            onChange={(e) =>
              edit({
                reviewed: e.target.checked,
                understood: e.target.checked && draft.understood,
              })
            }
          />{" "}
          Sudah ditinjau
        </label>
        <label>
          <input
            type="checkbox"
            disabled={diverged}
            checked={draft.understood}
            onChange={(e) =>
              edit({
                understood: e.target.checked,
                reviewed: e.target.checked || draft.reviewed,
              })
            }
          />{" "}
          Sudah paham
        </label>
      </div>
      {!optimal && (
        <label>
          Alasan kesalahan
          <select
            disabled={diverged}
            value={draft.reason ?? ""}
            onChange={(e) =>
              edit({ reason: (e.target.value || null) as Cause | null })
            }
          >
            <option value="">Tidak diisi</option>
            {Object.entries(reasons).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Catatan pribadi <small>({draft.note.length}/1.000)</small>
        <textarea
          readOnly={diverged}
          rows={3}
          maxLength={1000}
          value={draft.note}
          placeholder="Apa yang ingin kamu ingat saat menemui soal serupa?"
          onChange={(e) => edit({ note: e.target.value })}
        />
      </label>
      <div className="inline">
        <button
          type="button"
          disabled={!dirty || diverged || study.busy || study.conflict}
          className="button button-small"
          onClick={() => submit(false)}
        >
          <Check size={15} /> {study.busy ? "Menyimpan…" : "Simpan catatan"}
        </button>
        {study.data?.entries[q.id] && (
          <button
            className="button button-small button-secondary"
            disabled={diverged || study.busy || study.conflict}
            onClick={() => submit(true)}
          >
            Hapus catatan
          </button>
        )}
        {dirty && !diverged && (
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => {
              study.setDraft(q.id);
              setMessage("");
            }}
          >
            Batalkan perubahan
          </button>
        )}
        <span aria-live="polite">
          {dirty ? "Perubahan belum disimpan" : message}
        </span>
      </div>
      <StudyError study={study} />
    </fieldset>
  );
}

export function StudyProgress({
  study,
  questions,
  practice,
}: {
  study: Study;
  questions: ReviewQuestion[];
  practice: () => void;
}) {
  const values = questions.map((q) => study.data?.entries[q.id]);
  const reviewed = values.filter((e) => e?.reviewed).length;
  return (
    <div className={styles.progress}>
      <div>
        <b>
          <Bookmark size={14} /> Progres pembahasan
        </b>
        <div className={styles.meter}>
          <i
            style={{
              width:
                (questions.length ? (100 * reviewed) / questions.length : 0) +
                "%",
            }}
          />
        </div>
        <small>
          {reviewed}/{questions.length} ditinjau ·{" "}
          {values.filter((e) => e?.understood).length} dipahami ·{" "}
          {values.filter((e) => e?.saved).length} disimpan
        </small>
      </div>
      <button
        className="button button-small button-secondary"
        onClick={practice}
        disabled={!questions.length}
      >
        <RotateCcw size={15} /> Latih ulang {questions.length} soal
      </button>
    </div>
  );
}

export function Practice({
  items,
  close,
  zoom,
}: {
  items: ReviewQuestion[];
  close: () => void;
  zoom: (v: ExamImage) => void;
}) {
  const [answers, setAnswers] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const q = items[index],
    answer = answers[index];
  const max = (item: ReviewQuestion) =>
    Math.max(...item.options.map((o) => o.score));
  const points = (item: ReviewQuestion, i: number) =>
    item.options.find((o) => o.id === answers[i])?.score ?? 0;
  return (
    <section className={"panel " + styles.summary} aria-label="Latihan ulang">
      <div className={styles.heading}>
        <h2>Latihan ulang</h2>
        <button
          className="button button-secondary button-small"
          onClick={close}
        >
          Kembali ke pembahasan
        </button>
      </div>
      <p>
        Latihan mandiri. Jawaban di sini hanya untuk sesi latihan ini dan tidak
        mengubah nilai atau jawaban resmi.
      </p>
      {q ? (
        <div key={q.id} className={styles.stack}>
          <b>
            {index + 1} dari {items.length} · Soal {q.number} · {q.segment}
          </b>
          <ExamText>{q.content}</ExamText>
          {q.image_url && (
            <QuestionImage
              image={{ src: q.image_url, label: "Gambar soal" }}
              onZoom={zoom}
            />
          )}
          {!answer ? (
            q.options.map((o) => {
              const image = o.image_url
                ? { src: o.image_url, label: "Gambar opsi " + o.label }
                : null;
              return (
                <div key={o.id} className={styles.practiceOption}>
                  <button
                    type="button"
                    className={styles.choice}
                    onClick={() => setAnswers([...answers, o.id])}
                  >
                    <b>{o.label}</b>
                    <span>
                      {o.content && <ExamText>{o.content}</ExamText>}
                      {image && <QuestionImage image={image} small />}
                    </span>
                  </button>
                  {image && (
                    <button
                      type="button"
                      className="button button-secondary button-icon"
                      aria-label={"Perbesar gambar opsi " + o.label}
                      onClick={() => zoom(image)}
                    >
                      <ZoomIn size={17} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <>
              <ReviewChoices
                question={{ ...q, selected_option_id: answer }}
                zoom={zoom}
              />
              <strong aria-live="polite">
                Latihan ini memperoleh {points(q, index)} dari {max(q)} poin
              </strong>
              <ExamText onImageClick={zoom}>
                {q.discussion || "Pembahasan belum tersedia."}
              </ExamText>
              <button className="button" onClick={() => setIndex(index + 1)}>
                {index + 1 < items.length
                  ? "Lanjutkan latihan"
                  : "Lihat hasil latihan"}
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          <h3>Latihan selesai</h3>
          <p>
            {items.filter((q, i) => points(q, i) === max(q)).length} dari{" "}
            {items.length} soal meraih poin maksimal ·{" "}
            {items.reduce((n, q, i) => n + points(q, i), 0)} dari{" "}
            {items.reduce((n, q) => n + max(q), 0)} poin.
          </p>
          <button
            className="button"
            onClick={() => {
              setIndex(0);
              setAnswers([]);
            }}
          >
            Coba lagi
          </button>
        </>
      )}
    </section>
  );
}
