import test from "node:test";
import assert from "node:assert/strict";
const {
  activityKey,
  ActivityRecorder,
  clearActivity,
  maySync,
  openActivity,
  persistActivity,
  syncActivity,
} = await import("../src/features/exam/activity");
const { useExamStore } = await import("../src/store/useExamStore");

function state() {
  return {
    ...useExamStore.getState(),
    questions: [1, 2].map((number) => ({
      id: "q" + number,
      number,
      segment: "TWK",
      content: "Test",
      options: [{ id: "a", label: "A", content: "choice" }],
    })),
    ownerId: "participant",
    sessionId: "session",
    writerId: "writer",
    isStarted: true,
    durationMs: 60000,
    clockDeadline: 60000,
  };
}

test("hidden time, overlay time and time after deadline are excluded", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const s = state();
  const buffer = openActivity(
    activityKey("participant", "timing"),
    "writer",
    1,
  );
  const recorder = new ActivityRecorder(buffer, () => {});
  recorder.resume(s);
  now = 3000;
  recorder.pause(s);
  now = 9000;
  recorder.resume(s);
  now = 11000;
  const selection = {
    ...s,
    answers: { q1: "a" },
    pending: { q1: { optionId: "a", mutationId: "m" } },
  };
  recorder.observe(selection, s);
  assert.equal(maySync(selection), false);
  now = 13000;
  recorder.observe({ ...selection, currentIndex: 1 }, selection);
  now = 61000;
  recorder.observe({ ...s, isFinished: true }, s);
  assert.deepEqual(buffer.events, [
    [0, 3000, 1, "view"],
    [9000, 11000, 1, "A"],
    [11000, 13000, 1, "view"],
    [13000, 60000, 2, "view"],
  ]);
  assert.equal(maySync(s), true);
  assert.equal(maySync({ ...s, saveError: "offline" }), false);
});

test("reload preserves the cursor and unsent tail, logout drops only this account", async (t) => {
  const storage: Record<string, string> = {};
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
  t.after(() => {
    Reflect.deleteProperty(navigator, "onLine");
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage[key],
      setItem: (key: string, value: string) => {
        storage[key] = value;
      },
      removeItem: (key: string) => {
        delete storage[key];
      },
    },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "sessionStorage");
  });
  const key = activityKey("participant", "reload");
  const initial = openActivity(key, "writer", 1);
  initial.events.push([0, 1000, 1, "A"]);
  initial.lastMs = 1000;
  persistActivity(key, initial);
  const history = storage[key];
  clearActivity("participant");
  storage[key] = history;
  const buffer = openActivity(key, "writer", 1);
  assert.deepEqual(buffer, initial);
  const seen: number[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      const { offset, events, final } = JSON.parse(String(init.body));
      seen.push(offset);
      if (!final) buffer.events.push([1000, 2000, 1, "B"]);
      assert.equal(init.priority, "low");
      return Response.json({ offset: offset + events.length, complete: final });
    },
  );
  await syncActivity(key, "session", false);
  assert.deepEqual(buffer.events, [[1000, 2000, 1, "B"]]);
  assert.equal(JSON.parse(storage[key]).offset, 1);
  await syncActivity(key, "session", true);
  assert.deepEqual(seen, [0, 1]);
  assert.equal(storage[key], undefined);
  const other = openActivity(activityKey("other", "test"), "writer", 1);
  clearActivity("participant");
  assert.equal(openActivity(activityKey("other", "test"), "writer", 1), other);
});

test("rapid navigation is bounded with zero requests or storage writes on each move", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw new Error("unexpected fetch");
  });
  const buffer = openActivity(
    activityKey("participant", "stress"),
    "writer",
    1,
  );
  const recorder = new ActivityRecorder(buffer, () => {});
  const a = state();
  const b = { ...a, currentIndex: 1 };
  const calls = t.mock.method(JSON, "stringify");
  recorder.resume(a);
  const before = process.hrtime.bigint();
  for (now = 1; now <= 5000; now++)
    recorder.observe(now % 2 ? b : a, now % 2 ? a : b);
  const ms = Number(process.hrtime.bigint() - before) / 1e6;
  const count = calls.mock.callCount();
  calls.mock.restore();
  t.diagnostic("5000 transitions, recorder only: " + ms.toFixed(2) + " ms");
  assert.equal(buffer.events.length, 4096);
  assert.equal(buffer.truncated, true);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(count, 0);
});
