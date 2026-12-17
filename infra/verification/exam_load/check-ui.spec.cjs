const {
  test,
  expect,
} = require("../../../frontend/node_modules/@playwright/test");
const fs = require("node:fs"),
  path = require("node:path");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
test("visible question after input, alternating treatments", async ({
  browser,
}) => {
  const run = process.env.DRILL_RUN || "probe";
  const steps = +process.env.STEPS || 70;
  if (!Number.isInteger(steps) || steps < 1 || steps > 109)
    throw new Error("STEPS must be an integer between 1 and 109");
  if (!/^[a-z0-9_-]+$/i.test(run)) throw new Error("Invalid DRILL_RUN");
  const results = [];

  for (const small of [false, true]) {
    for (const ver of run === "offload" ? [0, 2, 2, 0] : [1, 2, 2, 1]) {
      const page = await browser.newPage({
        viewport: small
          ? { width: 390, height: 844 }
          : { width: 1280, height: 800 },
      });
      let saves = 0,
        other = 0,
        act = 0,
        outstanding = 0;
      const questions = Array.from({ length: 110 }, (_, i) => {
        const n = i + 1;
        return {
          id: "q" + n,
          number: n,
          segment: n <= 30 ? "TWK" : n <= 65 ? "TIU" : "TKP",
          content:
            n % 4 === 0
              ? "Hitung nilai $a^2+b^2$ untuk $a=3$ dan $b=4$."
              : "Pilih jawaban yang paling tepat untuk pernyataan pada soal nomor " +
                n +
                ".",
          image_url: n % 5 === 0 ? "/sim-" + n + ".svg" : null,
          options: [..."ABCDE"].map((label) => ({
            label,
            id: label + n,
            content: "Jawaban " + label + " untuk soal nomor " + n,
          })),
        };
      });
      await page.route("**/sim-*.svg", async (route) => {
        await delay(100);
        await route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><circle cx="40" cy="40" r="30" fill="blue"/></svg>',
        });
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
          json = {
            id: "u",
            role: "participant",
            email: "fixture@example.test",
          };
        else if (url.pathname.endsWith("/state"))
          json = {
            session_id: "ui-drill",
            activity_version: ver,
            package: { id: "p", title: "Latihan", questions },
            server_now: new Date(now).toISOString(),
            start_time: ver ? new Date(now).toISOString() : null,
            end_time: new Date(now + 6000000).toISOString(),
            writer_epoch: 1,
            writer_id: null,
            status: "ongoing",
            answers: {},
            revisions: {},
          };
        else if (url.pathname.includes("/autosave/")) {
          outstanding++;
          saves++;
          await delay(small ? 1000 : 150);
          outstanding--;
          json = { revision: 1 };
        } else if (url.pathname.endsWith("/activity")) act++;
        else other++;
        await route.fulfill({ headers, json }).catch(() => {});
      });
      await page.goto("/session/ui-drill");
      await page.locator('article[data-question-id="q1"]').waitFor();
      const samples = await page.evaluate(async (steps) => {
        const sleep = (t) => new Promise((r) => setTimeout(r, t)),
          key = (k) =>
            window.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: k,
                bubbles: true,
                cancelable: true,
              }),
            );
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        const data = [];
        await sleep(220);
        for (let n = 2; n <= steps + 1; n++) {
          key("a");
          await sleep(30);
          const action = n % 2 ? "button" : "keyboard";
          const next = [...document.querySelectorAll("button")].find(
            (el) =>
              el.textContent.trim() === "Berikutnya" &&
              el.getClientRects().length,
          );
          const s = performance.now();
          if (action === "button") next.click();
          else key("ArrowRight");
          const dispatch = performance.now() - s;
          let ready = 0,
            seen = 0,
            isImage = false;
          while (ready < 2) {
            await frame();
            if (performance.now() - s > 4500)
              throw Error("Navigation timeout " + n);
            const node = document.querySelector(
              'article[data-question-id="q' + n + '"]',
            );
            if (!node) continue;
            seen = seen || performance.now() - s;
            const images = Array.from(node.querySelectorAll("img"));
            isImage = !!images.length;
            if (images.every((i) => i.complete && i.naturalWidth > 0)) ready++;
            else ready = 0;
          }
          data.push([
            n,
            action,
            isImage,
            performance.now() - s,
            dispatch,
            seen,
          ]);
          await sleep(25);
        }
        return data;
      }, steps);
      results.push({ small, ver, samples, saves, other, act, outstanding });
      console.log("ui", small, ver, samples.length, saves, act);
      fs.writeFileSync(
        path.join(
          process.env.EXAM_LOAD_OUTPUT ||
            path.resolve(__dirname, "../../../tmp/exam-load"),
          run + "-browser.json",
        ),
        JSON.stringify(results),
      );
      expect(samples.filter((row) => row[2]).length).toBe(
        Math.floor((steps + 1) / 5),
      );
      await page.close();
    }
  }
});
