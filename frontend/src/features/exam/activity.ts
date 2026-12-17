import { api, ApiError } from "@/lib/api";
import type { ExamState } from "@/store/useExamStore";
import type { Navigation } from "./navigation";

type Event = [start: number, end: number, question: number, action: string];
type Buffer = {
  navigation?: Navigation;
  version: 1;
  writer_id: string;
  writer_epoch: number;
  stream: string;
  offset: number;
  events: Event[];
  lastMs: number;
  truncated: boolean;
};
const limit = 4096;
const memory = new Map<string, Buffer>();
const inflight = new Map<string, { finish: boolean; promise: Promise<void> }>();
export const activityKey = (user: string, session: string) =>
  "exam-activity:v1:" + user + ":" + session;

export function clearActivity(user: string) {
  const prefix = activityKey(user, "");
  for (const key of memory.keys()) {
    if (key.startsWith(prefix)) memory.delete(key);
  }
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    /* Storage disabled. */
  }
}

function read(key: string): Buffer | undefined {
  if (memory.has(key)) return memory.get(key);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (
      saved?.version === 1 &&
      Array.isArray(saved.events) &&
      saved.events.length <= limit &&
      Number.isSafeInteger(saved.offset) &&
      Number.isFinite(saved.lastMs)
    ) {
      if (
        saved.navigation &&
        (!Array.isArray(saved.navigation.samples) ||
          saved.navigation.samples.length > 512 ||
          ![
            saved.navigation.map_ms,
            saved.navigation.same,
            saved.navigation.changed,
          ].every(Number.isSafeInteger))
      )
        delete saved.navigation;
      memory.set(key, saved);
      return saved;
    }
  } catch {
    /* Optional storage. */
  }
}

export function openActivity(
  key: string,
  writer: string,
  epoch: number,
): Buffer {
  const previous = read(key);
  if (previous?.writer_id === writer && previous.writer_epoch === epoch)
    return previous;
  const buffer: Buffer = {
    version: 1,
    writer_id: writer,
    writer_epoch: epoch,
    stream: crypto.randomUUID(),
    offset: 0,
    events: [],
    lastMs: 0,
    truncated: false,
  };
  memory.set(key, buffer);
  return buffer;
}

export function persistActivity(key: string, buffer: Buffer) {
  if (memory.get(key) !== buffer) return;
  try {
    sessionStorage.setItem(key, JSON.stringify(buffer));
  } catch {
    /* Keep the in-memory queue even if the browser blocks storage. */
  }
}

function discard(key: string, buffer: Buffer) {
  if (memory.get(key) !== buffer) return;
  memory.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Storage disabled. */
  }
}

// The cursor makes a retry after an interrupted request or a reload idempotent.
async function runSync(key: string, session: string, finish: boolean) {
  const buffer = read(key);
  if (!buffer || !navigator.onLine) return;
  const { stream, writer_id, writer_epoch, version } = buffer;
  for (let part = 0; part < (finish ? 8 : 1); part++) {
    const offset = buffer.offset;
    const events = buffer.events.slice(0, 512);
    if (!events.length && (!finish || !offset)) return;
    const last = finish && events.length === buffer.events.length;
    const navigation =
      last && !buffer.truncated ? buffer.navigation : undefined;
    let response: { offset: number; complete: boolean };
    try {
      response = await api<{ offset: number; complete: boolean }>(
        "/exam/session/" + session + "/activity",
        {
          method: "POST",
          priority: "low",
          signal: AbortSignal.timeout(finish ? 12000 : 8000),
          body: JSON.stringify({
            version: navigation ? 2 : version,
            navigation,
            writer_id,
            writer_epoch,
            stream,
            offset,
            events,
            final: last && !buffer.truncated,
          }),
        },
      );
    } catch (error) {
      // A server rollback or invalid diagnostic data must not lose v1 history.
      if (
        navigation &&
        error instanceof ApiError &&
        error.status === 422 &&
        !error.code
      ) {
        delete buffer.navigation;
        part--;
        continue;
      }
      // A revoked writer or a divergent replay cannot be repaired by
      // resending the same data. A pending submission can still succeed.
      if (
        error instanceof ApiError &&
        (error.status === 410 ||
          error.status === 413 ||
          (error.status === 409 && error.code === "writer_conflict") ||
          error.code === "activity_conflict")
      ) {
        discard(key, buffer);
        return;
      }
      throw error;
    }
    if (memory.get(key) !== buffer) return;
    if (response.complete) return discard(key, buffer);
    if (
      !Number.isInteger(response.offset) ||
      response.offset < offset + events.length ||
      response.offset > buffer.offset + buffer.events.length
    )
      return;
    if (response.offset > buffer.offset) {
      buffer.events.splice(0, response.offset - buffer.offset);
      buffer.offset = response.offset;
      persistActivity(key, buffer);
    }
    if (last) return discard(key, buffer);
  }
}

export function syncActivity(
  key: string,
  session: string,
  finish: boolean,
): Promise<void> {
  const track = (entry: { finish: boolean; promise: Promise<void> }) => {
    const cleanup = () => {
      if (inflight.get(key) === entry) inflight.delete(key);
    };
    inflight.set(key, entry);
    // Attach both fulfillment and rejection handlers so cleanup never triggers unhandledRejection.
    entry.promise.then(cleanup, cleanup);
    return entry.promise;
  };
  const active = inflight.get(key);
  if (active) {
    if (!finish || active.finish) return active.promise;
    const chained = active.promise
      .catch(() => {})
      .then(() => runSync(key, session, true));
    return track({ finish: true, promise: chained });
  }
  return track({ finish, promise: runSync(key, session, finish) });
}

// This observer has no React state, storage writes or I/O on the answer path.
export class ActivityRecorder {
  private since: number | null = null;
  private number = 0;
  constructor(
    private buffer: Buffer,
    private dirty: () => void,
  ) {}

  private elapsed(state: ExamState) {
    const elapsed =
      state.durationMs + performance.now() - (state.clockDeadline ?? Infinity);
    return Math.max(
      this.buffer.lastMs,
      0,
      Math.min(state.durationMs, Math.floor(elapsed)),
    );
  }

  resume(state: ExamState) {
    if (this.since !== null || state.isFinished || !state.isStarted) return;
    const q = state.questions[state.currentIndex];
    if (!q) return;
    this.number = q.number;
    this.since = this.elapsed(state);
  }

  sample(state: ExamState, action = "view") {
    if (this.since === null) return;
    const end = this.elapsed(state);
    if (end === this.since && action === "view") return;
    if (this.buffer.events.length + this.buffer.offset < limit) {
      this.buffer.events.push([this.since, end, this.number, action]);
      this.buffer.lastMs = end;
    } else this.buffer.truncated = true;
    this.since = end;
    this.dirty();
  }

  pause(state: ExamState) {
    this.sample(state);
    this.since = null;
  }

  observe(state: ExamState, previous: ExamState) {
    if (this.since === null) return;
    if (
      !state.isStarted ||
      state.isFinished ||
      state.sessionId !== previous.sessionId ||
      state.writerEpoch !== this.buffer.writer_epoch ||
      (state.writerId && state.writerId !== this.buffer.writer_id)
    ) {
      this.pause(previous);
      return;
    }
    const question = state.questions[state.currentIndex];
    if (!question) return;
    if (this.number !== question.number) {
      this.sample(state);
      this.number = question.number;
    }
    const id = question.id;
    if (
      state.pending[id] &&
      state.pending[id] !== previous.pending[id] &&
      state.answers[id] !== previous.answers[id]
    ) {
      const answer = question.options.find(
        (option) => option.id === state.answers[id],
      );
      if (answer) this.sample(state, answer.label);
    }
    if (!!state.doubtStatus[id] !== !!previous.doubtStatus[id])
      this.sample(state, state.doubtStatus[id] ? "flag" : "clear");
  }
}

export function activityRetryDelay(
  attempt: number,
  random = Math.random,
): number {
  if (attempt <= 1) return 1500 + Math.floor(random() * 500);
  return 3500 + Math.floor(random() * 1000);
}

export function processingActivityDelay(random = Math.random): number {
  return 4000 + Math.floor(random() * 4000);
}

export function maySync(state: ExamState) {
  return (
    state.isStarted &&
    !state.isFinished &&
    !state.saveAuthRequired &&
    !state.saveError &&
    Object.keys(state.pending).length === 0
  );
}
