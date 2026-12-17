import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { api, ApiError } from "@/lib/api";

export type Option = {
  id: string;
  label: string;
  content: string;
  image_url?: string;
};
export type Question = {
  id: string;
  content: string;
  image_url?: string;
  segment: string;
  sub_category?: string | null;
  number: number;
  options: Option[];
};
type Pending = { optionId: string; mutationId: string };
export interface Attempt {
  activity_version?: number;
  session_id: string;
  package: { id: string; title: string; questions: Question[] };
  server_now: string;
  start_time?: string | null;
  end_time: string;
  status: string;
  writer_epoch: number;
  writer_id: string | null;
  answers: Record<string, string>;
  revisions: Record<string, number>;
}
export type ExamState = {
  activityVersion: number;
  ownerId: string | null;
  packageId: string | null;
  sessionId: string | null;
  title: string;
  questions: Question[];
  answers: Record<string, string>;
  pending: Record<string, Pending>;
  revisions: Record<string, number>;
  doubtStatus: Record<string, boolean>;
  currentIndex: number;
  timeLeft: number;
  clockDeadline: number | null;
  durationMs: number;
  isStarted: boolean;
  isFinished: boolean;
  writerEpoch: number;
  writerId: string | null;
  saveError: string;
  saveAuthRequired: boolean;
  unsubmittedCount: number;
  initialize: (ownerId: string, data: Attempt) => void;
  recordSubmission: (
    ownerId: string,
    sessionId: string,
    answers: Attempt["answers"],
  ) => void;
  startExam: (
    packageId: string,
    sessionId: string,
    questions: Question[],
    duration: number,
    end?: string,
  ) => void;
  selectOption: (questionId: string, optionId: string) => void;
  toggleDoubt: (id: string) => void;
  setCurrentIndex: (index: number) => void;
  tick: () => void;
  finishExam: () => void;
  resetExam: () => void;
};
const initial = {
  activityVersion: 1,
  ownerId: null,
  packageId: null,
  sessionId: null,
  title: "",
  questions: [],
  answers: {},
  pending: {},
  revisions: {},
  doubtStatus: {},
  currentIndex: 0,
  timeLeft: 0,
  clockDeadline: null,
  durationMs: 0,
  isStarted: false,
  isFinished: false,
  writerEpoch: 1,
  writerId: null,
  saveError: "",
  saveAuthRequired: false,
  unsubmittedCount: 0,
};
// A visibility refresh may arrive after an autosave or a writer takeover.
// Keep newer ACKs and never replay a stale choice over another tab's edit.
function mergeAnswers(previous: ExamState | null, data: Attempt) {
  const answers = { ...data.answers };
  const revisions = { ...data.revisions };
  const pending = { ...previous?.pending };
  if (previous) {
    const anotherWriter =
      data.writer_epoch > previous.writerEpoch ||
      (data.writer_id && data.writer_id !== writerId());
    for (const [id, revision] of Object.entries(previous.revisions)) {
      if (revision > (revisions[id] ?? 0)) {
        revisions[id] = revision;
        answers[id] = previous.answers[id];
      }
    }
    for (const [id, mutation] of Object.entries(pending)) {
      if (
        anotherWriter &&
        (revisions[id] ?? 0) > (previous.revisions[id] ?? 0)
      ) {
        delete pending[id];
      } else {
        answers[id] = mutation.optionId;
      }
    }
  }
  return { answers, revisions, pending };
}

export const useExamStore = create<ExamState>()(
  persist(
    (set, get) => ({
      ...initial,
      initialize: (ownerId, data) => {
        const previous = get();
        const same =
          previous.ownerId === ownerId &&
          previous.sessionId === data.session_id;
        if (same && data.writer_epoch < previous.writerEpoch) return;
        const remainingMs =
          Date.parse(data.end_time) - Date.parse(data.server_now);
        const remaining = Math.max(0, Math.ceil(remainingMs / 1000));
        set({
          ...initial,
          activityVersion: data.activity_version ?? 1,
          ownerId,
          packageId: data.package.id,
          sessionId: data.session_id,
          title: data.package.title,
          questions: [...data.package.questions].sort(
            (a, b) => a.number - b.number,
          ),
          ...mergeAnswers(same ? previous : null, data),
          doubtStatus: same ? previous.doubtStatus : {},
          currentIndex: same
            ? Math.min(previous.currentIndex, data.package.questions.length - 1)
            : 0,
          clockDeadline: performance.now() + remainingMs,
          durationMs: data.start_time
            ? Date.parse(data.end_time) - Date.parse(data.start_time)
            : 0,
          timeLeft: remaining,
          isStarted: data.status === "ongoing",
          isFinished: data.status !== "ongoing" || remaining === 0,
          writerEpoch: data.writer_epoch,
          writerId: data.writer_id,
        });
      },
      recordSubmission: (ownerId, sessionId, answers) => {
        const state = get();
        if (state.ownerId !== ownerId || state.sessionId !== sessionId) return;
        const pending = Object.entries(state.pending);
        if (!pending.length) return;
        set({
          pending: {},
          answers,
          unsubmittedCount: pending.filter(
            ([id, choice]) => answers[id] !== choice.optionId,
          ).length,
          saveError: "",
          isStarted: false,
          isFinished: true,
        });
      },
      startExam: (packageId, sessionId, questions, duration, end) =>
        set({
          packageId,
          sessionId,
          questions,
          isStarted: true,
          clockDeadline:
            performance.now() +
            (end ? Date.parse(end) - Date.now() : duration * 60000),
          isFinished: false,
        }),
      selectOption: (id, optionId) =>
        set((state) => ({
          answers: { ...state.answers, [id]: optionId },
          pending: {
            ...state.pending,
            [id]: { optionId, mutationId: crypto.randomUUID() },
          },
          saveError: "",
        })),
      toggleDoubt: (id) =>
        set((s) => ({
          doubtStatus: { ...s.doubtStatus, [id]: !s.doubtStatus[id] },
        })),
      setCurrentIndex: (index) => set({ currentIndex: index }),
      tick: () =>
        set((s) => {
          const remaining =
            s.clockDeadline === null
              ? 0
              : Math.max(
                  0,
                  Math.ceil((s.clockDeadline - performance.now()) / 1000),
                );
          return { timeLeft: remaining, isFinished: remaining <= 0 };
        }),
      finishExam: () => set({ isFinished: true }),
      resetExam: () => set({ ...initial }),
    }),
    {
      name: "tocpns-exam-v2",
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          try {
            return localStorage.getItem(`${name}:${writerId()}`);
          } catch {
            return null;
          }
        },
        setItem: (name, value) => {
          try {
            const key = `${name}:${writerId()}`;
            if (localStorage.getItem(key) !== value)
              localStorage.setItem(key, value);
          } catch {
            if (typeof window !== "undefined")
              window.dispatchEvent(new Event("exam-storage-unavailable"));
          }
        },
        removeItem: (name) => {
          try {
            localStorage.removeItem(`${name}:${writerId()}`);
          } catch {
            /* Online saving remains available. */
          }
        },
      })),
      partialize: (s) => ({
        ownerId: s.ownerId,
        packageId: s.packageId,
        sessionId: s.sessionId,
        writerEpoch: s.writerEpoch,
        answers: s.answers,
        pending: s.pending,
        revisions: s.revisions,
        doubtStatus: s.doubtStatus,
        currentIndex: s.currentIndex,
        unsubmittedCount: s.unsubmittedCount,
      }),
    },
  ),
);

let flushing: Promise<void> | null = null;
let memoryWriter: string | undefined;
export function writerId() {
  try {
    let id = sessionStorage.getItem("exam_writer");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("exam_writer", id);
    }
    return id;
  } catch {
    memoryWriter ||= crypto.randomUUID();
    return memoryWriter;
  }
}
export function flushAnswers(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    const original = useExamStore.getState();
    const session = original.sessionId;
    if (!session || !navigator.onLine) return;
    const sameWriter = (s: ExamState) =>
      s.ownerId === original.ownerId &&
      s.sessionId === session &&
      s.writerEpoch === original.writerEpoch &&
      s.writerId === original.writerId;
    // One request in flight; newer selections remain pending until the preceding ACK.
    let iterations = 0;
    while (iterations++ < 250) {
      const state = useExamStore.getState();
      if (!sameWriter(state)) return;
      if (
        !state.isStarted ||
        state.isFinished ||
        state.saveAuthRequired ||
        (state.writerId && state.writerId !== writerId())
      )
        return;
      const next = Object.entries(state.pending)[0];
      if (!next) return;
      const [questionId, mutation] = next;
      try {
        const result = await api<{ revision?: number; status?: string }>(
          `/exam/autosave/${session}`,
          {
            method: "POST",
            body: JSON.stringify({
              question_id: questionId,
              option_id: mutation.optionId,
              mutation_id: mutation.mutationId,
              expected_revision: state.revisions[questionId] || 0,
              writer_epoch: state.writerEpoch,
              writer_id: writerId(),
            }),
          },
        );
        const revision = result?.revision;
        const legacyAck =
          !state.writerId &&
          !state.durationMs &&
          result?.status === "saved" &&
          revision === undefined;
        if (
          !legacyAck &&
          (!Number.isSafeInteger(revision) || (revision ?? 0) < 1)
        )
          throw new Error("Server belum mengonfirmasi penyimpanan jawaban.");
        useExamStore.setState((current) => {
          if (!sameWriter(current)) return {};
          const pending = { ...current.pending };
          if (pending[questionId]?.mutationId === mutation.mutationId)
            delete pending[questionId];
          return {
            pending,
            revisions: {
              ...current.revisions,
              [questionId]: Math.max(
                current.revisions[questionId] ?? 0,
                revision ?? (state.revisions[questionId] ?? 0) + 1,
              ),
            },
            saveError: "",
            saveAuthRequired: false,
          };
        });
      } catch (error) {
        if (!sameWriter(useExamStore.getState())) return;
        if (
          error instanceof ApiError &&
          ["revision_conflict", "writer_conflict"].includes(error.code)
        ) {
          try {
            const data = await api<Attempt>(`/exam/session/${session}/state`);
            const current = useExamStore.getState();
            if (!sameWriter(current) || data.session_id !== session) return;
            if (data.writer_epoch >= current.writerEpoch)
              useExamStore.setState({
                ...mergeAnswers(current, data),
                writerId: data.writer_id,
                writerEpoch: data.writer_epoch,
              });
          } catch {
            /* Keep local pending answers. */
          }
        }
        if (!sameWriter(useExamStore.getState())) return;
        useExamStore.setState({
          saveAuthRequired: error instanceof ApiError && error.status === 401,
          saveError:
            error instanceof Error
              ? error.message
              : "Koneksi terputus. Jawaban belum terkirim.",
        });
        return;
      }
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

export function deadlineSubmitDelay(
  attempt: number,
  random = Math.random,
): number {
  if (attempt <= 0) return 200 + Math.floor(random() * 2300);
  if (attempt === 1) return 4000 + Math.floor(random() * 1000);
  if (attempt === 2) return 6000 + Math.floor(random() * 1500);
  return 10000 + Math.floor(random() * 2000);
}

export function autosaveRetryDelay(
  failures: number,
  random = Math.random,
): number {
  if (failures <= 0) return 3000;
  if (failures === 1) return 3000 + Math.floor(random() * 200);
  if (failures === 2) return 6000 + Math.floor(random() * 1000);
  if (failures === 3) return 10000 + Math.floor(random() * 2000);
  return 13000 + Math.floor(random() * 2000);
}
