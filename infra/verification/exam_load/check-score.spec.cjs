const {
  test,
  expect,
} = require("../../../frontend/node_modules/@playwright/test");
const fs = require("node:fs"),
  path = require("node:path");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
test("score independent of analytics", async ({ browser }) => {
  const rows = [];
  for (const slow of [
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    false,
  ]) {
    const page = await browser.newPage();
    let finalSent = false,
      reportSent = false;
    await page.addInitScript(() => {
      const fetch = window.fetch;
      window.fetch = async function (...args) {
        const r = await fetch.apply(this, args);
        if (r.url.includes("/result/ui-drill"))
          window.resultArrived = performance.now();
        if (r.url.includes("/finish/ui-drill"))
          window.submitted = performance.now();
        return r;
      };
      const watch = () => {
        if (
          document.querySelector('[aria-label="Ringkasan nilai"] strong')
            ?.innerText === "415"
        ) {
          requestAnimationFrame(() => {
            window.scorePaint = performance.now();
          });
        } else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    await page.route("**/api/v1/**", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      const headers = {
        "access-control-allow-origin": req.headers().origin || url.origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
      };
      if (req.method() === "OPTIONS")
        return route.fulfill({ status: 204, headers });
      let json = {};
      const now = Date.now();
      if (url.pathname.endsWith("/auth/me"))
        json = { id: "u", role: "participant", email: "fixture@example.test" };
      if (url.pathname.endsWith("/state"))
        json = {
          session_id: "ui-drill",
          activity_version: 2,
          package: {
            id: "p",
            title: "Latihan",
            questions: Array.from({ length: 110 }, (_, i) => ({
              number: i + 1,
              id: "q" + i,
              content: "Soal " + i,
              segment: i < 30 ? "TWK" : i < 65 ? "TIU" : "TKP",
              options: [..."ABCDE"].map((label) => ({
                label,
                id: label + i,
                content: "Jawaban " + label,
              })),
            })),
          },
          server_now: new Date(now).toISOString(),
          start_time: new Date(now - 500000).toISOString(),
          end_time: new Date(now + 5000000).toISOString(),
          writer_epoch: 1,
          writer_id: null,
          status: "ongoing",
          answers: {},
          revisions: {},
        };
      if (url.pathname.endsWith("/activity")) {
        await delay(slow ? 3000 : 30);
        finalSent = true;
        json = { offset: req.postDataJSON().events.length, complete: true };
      }
      if (url.pathname.includes("/finish/")) {
        await delay(80);
        json = { status: "processing" };
      }
      if (url.pathname.includes("/result/")) {
        await delay(80);
        json = {
          status: "finished",
          package_id: "p",
          is_passed: true,
          total_score: 415,
          score_twk: 100,
          score_tiu: 135,
          score_tkp: 180,
        };
      }
      if (url.pathname.endsWith("/analysis")) {
        await delay(slow ? 2000 : 40);
        reportSent = true;
        json = { analysis: null };
      }
      return route.fulfill({ headers, json }).catch(() => {});
    });
    await page.goto("/session/ui-drill");
    await page
      .locator("aside")
      .getByRole("button", { name: /Selesai Ujian/ })
      .click();
    await page.getByRole("button", { name: "Ya, kumpulkan ujian" }).click();
    await page.waitForFunction(() => !!window.scorePaint);
    const metrics = await page.evaluate(() => ({
      render: window.scorePaint - window.resultArrived,
      afterSubmit: window.scorePaint - window.submitted,
    }));
    rows.push({ slow, finalSent, reportSent, ...metrics });
    await page.close();
  }
  fs.writeFileSync(
    path.join(
      process.env.EXAM_LOAD_OUTPUT ||
        path.resolve(__dirname, "../../../tmp/exam-load"),
      "score-browser.json",
    ),
    JSON.stringify(rows),
  );
  console.log(
    rows.map((row) => [
      row.slow,
      row.finalSent,
      row.reportSent,
      row.render.toFixed(0),
      row.afterSubmit.toFixed(0),
    ]),
  );
  expect(rows.filter((r) => r.slow && r.finalSent)).toHaveLength(0);
});
