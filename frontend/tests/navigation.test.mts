import test from "node:test";
import assert from "node:assert/strict";
const { NavigationRecorder, navigationTotals } = await import(
  "../src/features/exam/navigation"
);
const { activityKey, openActivity, syncActivity } = await import(
  "../src/features/exam/activity"
);

test("menu excludes time hidden and distinguishes staying from changing questions", () => {
  const totals = navigationTotals();
  const recorder = new NavigationRecorder(totals, () => {});
  recorder.menu(true, 1, true, 1000);
  recorder.menu(true, 1, false, 3000);
  recorder.menu(true, 1, true, 13000);
  recorder.menu(false, 1, true, 15000);
  recorder.menu(true, 1, true, 17000);
  recorder.menu(false, 5, true, 22000);
  assert.deepEqual(totals, { map_ms: 9000, same: 1, changed: 1, samples: [] });
});

test("two rendered destination frames are required, while canceled moves stay separate", (t) => {
  let now = 0;
  let next: () => void = () => {};
  let complete = false;
  let questionId = "q1";
  t.mock.method(performance, "now", () => now);
  Object.assign(globalThis, {
    document: {
      hidden: false,
      querySelector: () => ({
        dataset: { questionId },
        querySelectorAll: () => [{ complete, naturalWidth: 100 }],
      }),
    },
    requestAnimationFrame: (callback: () => void) => {
      next = callback;
      return 1;
    },
    cancelAnimationFrame: () => {},
  });
  t.after(() => {
    for (const key of [
      "document",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ])
      Reflect.deleteProperty(globalThis, key);
  });
  const totals = navigationTotals();
  const recorder = new NavigationRecorder(totals, () => {});
  recorder.start("button", "q2");
  next();
  recorder.start("keyboard", "q3");
  questionId = "q3";
  now = 90;
  next();
  next();
  complete = true;
  next();
  assert.deepEqual(totals.samples, [["button", null]]);
  now = 120;
  next();
  assert.deepEqual(totals.samples, [
    ["button", null],
    ["keyboard", 120],
  ]);
});

test("only final batch adds v2 navigation, with a v1 fallback after a rollback", async (t) => {
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
  const key = activityKey("u", "compat");
  const data = openActivity(key, "writer", 1);
  data.events.push([0, 5000, 1, "view"]);
  data.navigation = navigationTotals();
  const versions: number[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_input: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      versions.push(body.version);
      if (body.version === 2)
        return Response.json({ detail: "unsupported" }, { status: 422 });
      assert.equal(body.navigation, undefined);
      return Response.json({ offset: 1, complete: body.final });
    },
  );
  await syncActivity(key, "compat", false);
  await syncActivity(key, "compat", true);
  assert.deepEqual(versions, [1, 2, 1]);
});
