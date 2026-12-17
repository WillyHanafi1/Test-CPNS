import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const storage = () => {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) || null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
    clear: () => entries.clear(),
  };
};
Object.defineProperty(globalThis, "localStorage", {
  value: storage(),
  configurable: true,
});
Object.defineProperty(globalThis, "sessionStorage", {
  value: storage(),
  configurable: true,
});
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: true },
  configurable: true,
});
if (!globalThis.crypto)
  Object.defineProperty(globalThis, "crypto", { value: { randomUUID } });
const {
  useExamStore,
  autosaveRetryDelay,
  deadlineSubmitDelay,
  flushAnswers,
  writerId,
} = await import("../src/store/useExamStore");
const attempt = (now = Date.now()) => ({
  session_id: "session",
  package: {
    id: "package",
    title: "Test",
    questions: [
      {
        id: "question",
        number: 1,
        content: "Test",
        segment: "TWK",
        options: [
          { id: "A", label: "A", content: "A" },
          { id: "B", label: "B", content: "B" },
        ],
      },
    ],
  },
  server_now: new Date(now).toISOString(),
  end_time: new Date(now + 20 * 60000).toISOString(),
  status: "ongoing",
  writer_epoch: 1,
  writer_id: writerId(),
  answers: {},
  revisions: {},
});
beforeEach(() => {
  useExamStore.getState().resetExam();
  useExamStore.getState().initialize("owner", attempt());
  Object.defineProperty(globalThis, "navigator", {
    value: { onLine: true },
    configurable: true,
  });
});

test("resume uses actual remaining time rather than the original full duration", () => {
  assert.equal(useExamStore.getState().timeLeft, 1200);
});
test("failed network keeps the local answer pending until an acknowledged retry", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  useExamStore.getState().selectOption("question", "A");
  await flushAnswers();
  assert.equal(Object.keys(useExamStore.getState().pending).length, 1);
  assert.ok(useExamStore.getState().saveError);
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ revision: 1 }), { status: 200 });
  await flushAnswers();
  assert.deepEqual(useExamStore.getState().pending, {});
  assert.equal(useExamStore.getState().answers.question, "A");
});
test("a newer choice survives an older request in flight and uses its next revision", async () => {
  let release!: (response: Response) => void;
  const first = new Promise<Response>((resolve) => {
    release = resolve;
  });
  const writes: Record<string, unknown>[] = [];
  globalThis.fetch = async (_url, options) => {
    writes.push(JSON.parse(options?.body as string));
    return writes.length === 1
      ? first
      : new Response(JSON.stringify({ revision: 2 }), { status: 200 });
  };
  useExamStore.getState().selectOption("question", "A");
  const flushing = flushAnswers();
  useExamStore.getState().selectOption("question", "B");
  release(new Response(JSON.stringify({ revision: 1 }), { status: 200 }));
  await flushing;
  assert.equal(writes.length, 2);
  assert.equal(writes[1].option_id, "B");
  assert.equal(writes[1].expected_revision, 1);
  assert.equal(useExamStore.getState().answers.question, "B");
  assert.deepEqual(useExamStore.getState().pending, {});
});
test("server reload preserves pending local choices for the same owner and session", () => {
  useExamStore.getState().selectOption("question", "B");
  useExamStore.getState().initialize("owner", {
    ...attempt(),
    answers: { question: "A" },
    revisions: { question: 1 },
  });
  assert.equal(useExamStore.getState().answers.question, "B");
  assert.equal(useExamStore.getState().revisions.question, 1);
});
test("changing accounts never restores the previous account answers", () => {
  useExamStore.getState().selectOption("question", "A");
  useExamStore.getState().initialize("other-owner", attempt());
  assert.deepEqual(useExamStore.getState().answers, {});
  assert.deepEqual(useExamStore.getState().pending, {});
});
test("HTTP failure is not an acknowledgement", async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: "Waktu habis." }), { status: 403 });
  useExamStore.getState().selectOption("question", "A");
  await flushAnswers();
  assert.equal(Object.keys(useExamStore.getState().pending).length, 1);
  assert.equal(useExamStore.getState().saveError, "Waktu habis.");
});

test("expired login pauses retries and keeps pending answers until reauthentication", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(JSON.stringify({ detail: "Masuk kembali." }), {
      status: 401,
    });
  };
  useExamStore.getState().selectOption("question", "A");
  await flushAnswers();
  await flushAnswers();
  assert.equal(calls, 1);
  assert.equal(useExamStore.getState().saveAuthRequired, true);
  assert.equal(Object.keys(useExamStore.getState().pending).length, 1);
  useExamStore.getState().initialize("owner", attempt());
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ revision: 1 }), { status: 200 });
  await flushAnswers();
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("delayed refresh cannot undo a confirmed revision", async () => {
  const old = attempt();
  globalThis.fetch = async () => Response.json({ revision: 1 });
  useExamStore.getState().selectOption("question", "A");
  await flushAnswers();
  useExamStore.getState().initialize("owner", old);
  assert.equal(useExamStore.getState().revisions.question, 1);
  assert.equal(useExamStore.getState().answers.question, "A");
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("an obsolete writer cannot overwrite a newer answer when reclaiming the exam", async () => {
  let respond!: (r: Response) => void;
  globalThis.fetch = async () =>
    new Promise<Response>((resolve) => {
      respond = resolve;
    });
  const stale = attempt();
  useExamStore.getState().selectOption("question", "A");
  const saving = flushAnswers();
  const authoritative = {
    ...attempt(),
    writer_epoch: 3,
    answers: { question: "B" },
    revisions: { question: 2 },
  };
  useExamStore.getState().initialize("owner", authoritative);
  useExamStore.getState().initialize("owner", stale);
  respond(Response.json({ revision: 1 }));
  await saving;
  const state = useExamStore.getState();
  assert.equal(state.writerEpoch, 3);
  assert.equal(state.revisions.question, 2);
  assert.equal(state.answers.question, "B");
  assert.deepEqual(state.pending, {});
});

test("a conflict refresh resolving after account switch cannot change the new session", async () => {
  let onRefresh!: () => void;
  const refreshing = new Promise<void>((resolve) => {
    onRefresh = resolve;
  });
  let respond!: (r: Response) => void;
  globalThis.fetch = async (path) => {
    if (String(path).endsWith("/state")) {
      onRefresh();
      return new Promise<Response>((resolve) => {
        respond = resolve;
      });
    }
    return Response.json(
      { detail: { code: "writer_conflict" } },
      { status: 409 },
    );
  };
  useExamStore.getState().selectOption("question", "A");
  const saving = flushAnswers();
  await refreshing;
  const next = { ...attempt(), session_id: "next" };
  useExamStore.getState().initialize("other", next);
  respond(
    Response.json({
      ...attempt(),
      writer_id: "older",
      writer_epoch: 9,
      revisions: { question: 10 },
    }),
  );
  await saving;
  const state = useExamStore.getState();
  assert.equal(state.writerId, next.writer_id);
  assert.equal(state.writerEpoch, 1);
  assert.deepEqual(state.revisions, {});
  assert.equal(state.saveError, "");
});

test("repeated refreshes while another tab is active preserve its later edits", () => {
  useExamStore.getState().selectOption("question", "B");
  const remote = { ...attempt(), writer_id: "other-tab", writer_epoch: 2 };
  useExamStore.getState().initialize("owner", remote);
  const changed = {
    ...remote,
    answers: { question: "A" },
    revisions: { question: 1 },
  };
  useExamStore.getState().initialize("owner", changed);
  useExamStore.getState().initialize("owner", {
    ...changed,
    writer_id: writerId(),
    writer_epoch: 3,
  });
  assert.equal(useExamStore.getState().answers.question, "A");
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("reclaiming an unchanged question preserves the unsent local choice", async () => {
  useExamStore.getState().selectOption("question", "B");
  useExamStore
    .getState()
    .initialize("owner", { ...attempt(), writer_epoch: 3 });
  const writes: { option_id: string; writer_epoch: number }[] = [];
  globalThis.fetch = async (_path, init) => {
    writes.push(JSON.parse(init?.body as string));
    return Response.json({ revision: 1 });
  };
  await flushAnswers();
  assert.equal(writes[0]?.option_id, "B");
  assert.equal(writes[0]?.writer_epoch, 3);
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("a legacy attempt can still save with its explicit saved status", async () => {
  useExamStore
    .getState()
    .initialize("owner", { ...attempt(), writer_id: null });
  useExamStore.getState().selectOption("question", "B");
  globalThis.fetch = async () => Response.json({ status: "saved" });
  await flushAnswers();
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("retries preserve the mutation across outage, rate limit and malformed ACKs", async () => {
  const writes: string[] = [];
  const replies = [
    Response.json({}, { status: 503 }),
    Response.json({}, { status: 429 }),
    new Response(null, { status: 204 }),
    Response.json({ revision: -1 }),
    Response.json({}),
    Response.json({ revision: 1 }),
  ];
  globalThis.fetch = async (_path, init) => {
    writes.push(init?.body as string);
    return replies.shift()!;
  };
  useExamStore.getState().selectOption("question", "B");
  while (replies.length) {
    await flushAnswers();
    assert.equal(
      Object.keys(useExamStore.getState().pending).length,
      replies.length ? 1 : 0,
    );
  }
  assert.equal(new Set(writes).size, 1);
  assert.equal(useExamStore.getState().revisions.question, 1);
  assert.equal(useExamStore.getState().saveError, "");
});

test("110 offline choices and revisions drain once on repeated reconnect events", async () => {
  const data = attempt();
  const questions = Array.from({ length: 110 }, (_, index) => ({
    ...data.package.questions[0],
    number: index + 1,
    id: `q${index + 1}`,
  }));
  useExamStore.getState().initialize("owner", {
    ...data,
    package: { ...data.package, questions },
  });
  const received: Record<string, string> = {};
  let requests = 0;
  globalThis.fetch = async (_path, init) => {
    const body = JSON.parse(init?.body as string);
    received[body.question_id] = body.option_id;
    requests++;
    return Response.json({ revision: 1 });
  };
  Object.defineProperty(navigator, "onLine", {
    value: false,
    configurable: true,
  });
  for (const q of questions) {
    useExamStore.getState().selectOption(q.id, "A");
    if (q.number % 2) useExamStore.getState().selectOption(q.id, "B");
  }
  await flushAnswers();
  assert.equal(requests, 0);
  assert.equal(Object.keys(useExamStore.getState().pending).length, 110);
  Object.defineProperty(navigator, "onLine", {
    value: true,
    configurable: true,
  });
  await Promise.all(Array.from({ length: 20 }, () => flushAnswers()));
  assert.equal(requests, 110);
  assert.deepEqual(received, useExamStore.getState().answers);
  assert.equal(received.q1, "B");
  assert.equal(received.q110, "A");
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("storage quota exhaustion still permits online saving", async (t) => {
  t.mock.method(localStorage, "setItem", () => {
    throw new DOMException("storage full", "QuotaExceededError");
  });
  globalThis.fetch = async () => Response.json({ revision: 1 });
  useExamStore.getState().selectOption("question", "B");
  await flushAnswers();
  assert.equal(useExamStore.getState().answers.question, "B");
  assert.equal(useExamStore.getState().revisions.question, 1);
  assert.deepEqual(useExamStore.getState().pending, {});
});

test("deadline submit and autosave backoff delays apply progressive jitter with caps", () => {
  assert.equal(deadlineSubmitDelay(0, () => 0), 200);
  assert.equal(deadlineSubmitDelay(0, () => 0.999), 2497);
  assert.equal(deadlineSubmitDelay(1, () => 0), 4000);
  assert.equal(deadlineSubmitDelay(1, () => 0.999), 4999);
  assert.equal(deadlineSubmitDelay(2, () => 0), 6000);
  assert.equal(deadlineSubmitDelay(2, () => 0.999), 7498);
  assert.equal(deadlineSubmitDelay(3, () => 0), 10000);
  assert.equal(deadlineSubmitDelay(5, () => 0.999), 11998);

  assert.equal(autosaveRetryDelay(0, () => 0.5), 3000);
  assert.equal(autosaveRetryDelay(1, () => 0), 3000);
  assert.equal(autosaveRetryDelay(1, () => 0.999), 3199);
  assert.equal(autosaveRetryDelay(2, () => 0), 6000);
  assert.equal(autosaveRetryDelay(2, () => 0.999), 6999);
  assert.equal(autosaveRetryDelay(3, () => 0), 10000);
  assert.equal(autosaveRetryDelay(3, () => 0.999), 11998);
  assert.equal(autosaveRetryDelay(4, () => 0), 13000);
  assert.equal(autosaveRetryDelay(8, () => 0.999), 14998);
});
