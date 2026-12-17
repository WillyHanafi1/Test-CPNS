const {
  test,
  expect,
} = require("../../../frontend/node_modules/@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("measure polling when the result takes longer than one refresh interval", async ({
  browser,
}) => {
  const observations = [];
  for (const latency of [800, 3500]) {
    const page = await browser.newPage();
    let calls = 0;
    await page.addInitScript(() => {
      const originalFetch = window.fetch;
      const events = (window.pollEvents = []);
      window.fetch = async function (...args) {
        const url = String(args[0]?.url || args[0]);
        if (!url.includes("/exam/result/ui-drill"))
          return originalFetch.apply(this, args);
        const event = { start: performance.now() };
        events.push(event);
        try {
          const response = await originalFetch.apply(this, args);
          event.status = response.status;
          return response;
        } catch (err) {
          event.status = args[1]?.signal?.aborted ? "aborted" : err.name;
          throw err;
        } finally {
          event.end = performance.now();
        }
      };
    });
    await page.route("**/api/v1/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const headers = {
        "access-control-allow-origin": req.headers().origin || url.origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
      };
      if (req.method() === "OPTIONS")
        return route.fulfill({ status: 204, headers });
      let json = {};
      if (url.pathname.endsWith("/auth/me"))
        json = { id: "u", role: "participant", email: "fixture@example.test" };
      if (url.pathname.endsWith("/result/ui-drill")) {
        const first = ++calls === 1;
        await wait(first ? 80 : latency);
        json = first
          ? { status: "processing" }
          : {
              status: "finished",
              package_id: "p",
              is_passed: true,
              total_score: 415,
              score_twk: 100,
              score_tiu: 135,
              score_tkp: 180,
            };
      }
      if (url.pathname.endsWith("/analysis")) json = { analysis: null };
      await route.fulfill({ headers, json }).catch(() => {});
    });
    await page.goto("/session/ui-drill/result");
    await expect(
      page.locator('[aria-label="Ringkasan nilai"] strong'),
    ).toHaveText("415", { timeout: 85000 });
    const sample = await page.evaluate(() => {
      const events = window.pollEvents;
      const zero = events[0].end;
      return {
        elapsedFromProcessingMs: Math.round(performance.now() - zero),
        aborted: events.filter((r) => r.status === "aborted").length,
        calls: events.map((r) => [
          Math.round(r.start - zero),
          Math.round(r.end - zero),
          r.status,
        ]),
      };
    });
    observations.push({ latency, ...sample });
    console.log(
      "poll",
      latency,
      calls,
      sample.aborted,
      sample.elapsedFromProcessingMs,
    );
    await page.close();
  }
  fs.writeFileSync(
    path.join(
      process.env.EXAM_LOAD_OUTPUT ||
        path.resolve(__dirname, "../../../tmp/exam-load"),
      "poll-browser.json",
    ),
    JSON.stringify(observations, null, 2) + "\n",
  );
});
