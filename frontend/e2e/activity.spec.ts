import { expect, test } from "@playwright/test";

test("statistics distinguishes partial attempts and recovers from a behavior service error", async ({
  page,
}) => {
  let ready = false;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = {
      "access-control-allow-origin": request.headers().origin || url.origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const path = url.pathname;
    let json: unknown = {};
    if (path.endsWith("/auth/me"))
      json = { id: "u", role: "participant", email: "qa@example.test" };
    if (path.endsWith("/sessions/me"))
      json = [
        {
          id: "test",
          package_title: "Latihan TIU",
          status: "finished",
          total_score: 5,
          score_tiu: 5,
          score_twk: 0,
          score_tkp: 0,
          start_time: "2026-12-01T00:00:00Z",
        },
      ];
    if (path.endsWith("/mastery") || path.endsWith("/weak-points")) json = [];
    if (path.endsWith("/behavior-analytics")) {
      if (!ready) return route.fulfill({ status: 503, headers, json: {} });
      json = {
        sessions_analyzed: 3,
        complete_sessions: 1,
        confidence: "initial",
        recommendations: [],
        profiles: [],
        session_trend: [],
        skip_summary: { skipped_count: 0 },
        revision_summary: { by_segment: {} },
        quadrant_topics: [
          {
            segment: "TIU",
            topic: "Numerik",
            timed_count: 4,
            median_ms: 50000,
            mastery_percentage: 75,
            quadrant: "mastered",
          },
        ],
      };
    }
    return route.fulfill({ headers, json });
  });
  await page.goto("/analytics");
  await expect(
    page.getByText("Analisis pola pengerjaan belum bisa dimuat."),
  ).toBeVisible();
  ready = true;
  await page.getByRole("button", { name: /coba lagi/i }).click();
  await expect(page.getByText(/1 dari 3 sesi memiliki/)).toBeVisible();
  await expect(page.getByText("Indikasi awal")).toBeVisible();
  await expect(page.getByText("Numerik", { exact: true })).toBeVisible();
  await expect(page.getByText("4 soal", { exact: true })).toBeVisible();
});

test("a failed activity checkpoint never blocks autosave, finish or review", async ({
  page,
}) => {
  const start = new Date("2026-12-01T04:00:00Z");
  const questions = [1, 2].map((number) => ({
    number,
    id: "q" + number,
    segment: "TWK",
    content: "Soal latihan " + number,
    options: ["A", "B"].map((label) => ({
      label,
      id: label + number,
      content: "Pilihan " + label,
    })),
  }));
  const answers: Record<string, string> = {};
  const choices: string[] = [];
  const calls: string[] = [];
  const analysisQueries: string[] = [];
  let finalEvents: [number, number, number, string][] = [];
  let finalNavigation:
    | { map_ms: number; same: number; samples: [string, number | null][] }
    | undefined;
  let stream = "";
  let finish = false;
  let releaseSave!: () => void;
  const pendingSave = new Promise<void>((resolve) => {
    releaseSave = resolve;
  });
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 2000));
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = {
      "access-control-allow-origin": request.headers().origin || url.origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const path = url.pathname;
    let json: unknown = {};
    if (path.endsWith("/auth/me"))
      json = { id: "u", email: "preview@example.test", role: "participant" };
    if (path.endsWith("/state"))
      json = {
        session_id: "activity-test",
        activity_version: 2,
        package: { id: "p", title: "Latihan", questions },
        server_now: start.toISOString(),
        start_time: start.toISOString(),
        end_time: new Date(start.getTime() + 6000000).toISOString(),
        status: "ongoing",
        writer_epoch: 1,
        writer_id: null,
        answers,
        revisions: {},
      };
    if (path.endsWith("/autosave/activity-test")) {
      const body = request.postDataJSON();
      choices.push(body.option_id);
      if (choices.length === 1) await pendingSave;
      answers[body.question_id] = body.option_id;
      json = { revision: choices.length };
    }
    if (path.endsWith("/activity")) {
      const body = request.postDataJSON();
      calls.push(body.final ? "final" : "checkpoint");
      if (!body.final) {
        expect(body.version).toBe(1);
        expect(body.navigation).toBeUndefined();
        stream = body.stream;
        return route.fulfill({ status: 503, headers, json: {} });
      }
      if (finish && body.stream === stream && body.offset === 0) {
        finalEvents = body.events;
        if (body.version === 2) finalNavigation = body.navigation;
      }
      json = { offset: body.events.length, complete: true };
    }
    if (path.endsWith("/finish/activity-test")) {
      finish = true;
      calls.push("finish");
      json = { status: "processing" };
    }
    if (path.endsWith("/result/activity-test"))
      json = {
        status: "finished",
        package_id: "p",
        is_passed: false,
        total_score: 5,
        score_twk: 5,
        score_tiu: 0,
        score_tkp: 0,
      };
    if (path.endsWith("/analysis")) {
      analysisQueries.push(url.search);
      json = {
        analysis: {
          version: 1,
          complete: true,
          active_ms: 180000,
          elapsed_ms: 200000,
          segments: { TWK: 180000, TIU: 0, TKP: 0 },
          gains: 5,
          losses: 0,
          unchanged: 0,
          insights: {
            revisions: {
              by_segment: { TWK: { changed: 1, net: 5 } },
              on_revisit: { count: 1, net: 5 },
            },
            highlights: ["Revisimu menambah 5 poin."],
          },
          benchmarks: url.searchParams.has("include_peers")
            ? undefined
            : {
                q1: {
                  sample_size: 21,
                  attempts: 23,
                  median_ms: 60000,
                  correct_rate: 0.75,
                },
              },
          buckets: [
            { start_ms: 0, end_ms: 200000, moves: 2, first_answers: 1 },
          ],
          visits: [
            [1, 0, 170000],
            [2, 170000, 5000],
            [1, 175000, 5000],
          ],
          questions: {
            q1: {
              number: 1,
              segment: "TWK",
              active_ms: 175000,
              first_visit_ms: 170000,
              first_answer_ms: 5000,
              changes: 1,
              history: ["A", "B"],
              final: "B",
              points: 5,
              max_points: 5,
              delta: 5,
              visits: 2,
              doubted: true,
              skipped: false,
            },
            q2: {
              number: 2,
              segment: "TWK",
              active_ms: 5000,
              first_visit_ms: 5000,
              first_answer_ms: null,
              changes: 0,
              history: [],
              final: null,
              points: 0,
              max_points: 5,
              delta: null,
              visits: 1,
              doubted: false,
              skipped: true,
            },
          },
        },
      };
    }
    if (path.endsWith("/review"))
      json = {
        package_title: "Latihan",
        questions: questions.map((q) => ({
          ...q,
          selected_option_id: answers[q.id] || null,
          discussion: "Pembahasan contoh",
          options: q.options.map((o) => ({
            ...o,
            score: o.label === "B" ? 5 : 0,
          })),
        })),
      };
    return route.fulfill({ headers, json });
  });
  await page.goto("/session/activity-test");
  await expect(page.getByRole("timer")).toHaveText("100:00");
  await page.clock.fastForward(5000);
  await page.keyboard.press("a");
  await expect.poll(() => choices).toEqual(["A1"]);
  // Move a checkpoint into a pending save without triggering the HTTP timeout.
  await page.clock.fastForward(90000);
  expect(calls).toEqual([]);
  releaseSave();
  await page.clock.runFor(3200);
  await expect(page.getByText(/1 dari 2 tersimpan/).first()).toBeVisible();
  await page.clock.fastForward(90000);
  await expect.poll(() => calls).toEqual(["checkpoint"]);
  await page.keyboard.press("r");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Daftar soal" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.clock.fastForward(8000);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.getByRole("button", { name: "Berikutnya" }).click();
  await page.clock.runFor(5000);
  await page.getByRole("button", { name: "Sebelumnya" }).click();
  await page.keyboard.press("b");
  await expect.poll(() => choices.at(-1)).toBe("B1");
  await expect(page.getByText(/1 dari 2 tersimpan/).first()).toBeVisible();
  await page
    .locator("aside")
    .getByRole("button", { name: /Selesai Ujian/ })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.clock.fastForward(30000);
  await page.getByRole("button", { name: "Ya, kumpulkan ujian" }).click();
  await expect(
    page.getByRole("heading", { name: "Pola pengerjaan" }),
  ).toBeVisible({ timeout: 15000 });
  expect(calls).toEqual(["checkpoint", "finish", "final"]);
  expect(finalNavigation).toMatchObject({ map_ms: 8000, same: 1 });
  expect(finalNavigation?.samples[0]).toEqual(["button", expect.any(Number)]);
  expect(analysisQueries).toEqual(["?include_peers=false"]);
  await expect(page.getByText("Revisimu menambah 5 poin.")).toBeVisible();
  await expect(
    page.getByText(/Revisi terakhir saat kunjungan ulang/),
  ).toBeVisible();
  expect(finalEvents.filter((e) => e[3] !== "view").map((e) => e[3])).toEqual([
    "A",
    "flag",
    "B",
  ]);
  expect(
    finalEvents
      .filter((e) => e[2] === 2)
      .reduce((sum, e) => sum + e[1] - e[0], 0),
  ).toBe(5000);
  expect(finalEvents.reduce((sum, e) => sum + e[1] - e[0], 0)).toBeLessThan(
    200000,
  );
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByText(/Urutan pengerjaan/).click();
  await expect(page.locator('details[data-section="visits"] li')).toHaveCount(
    3,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.getByRole("link", { name: "1 soal direvisi" }).click();
  await expect(page.getByLabel("Aktivitas soal")).toContainText("A → B");
  await expect(page.getByLabel("Aktivitas soal")).toContainText(
    "Median peserta lain",
  );
  await expect(page.getByLabel("Aktivitas soal")).toContainText(
    "75% peserta lain",
  );
  expect(analysisQueries.at(-1)).toBe("");
  await expect(page.getByLabel("Aktivitas soal")).toContainText("+5 poin");
  await page.getByRole("button", { name: /Sempat dilewati/ }).click();
  await expect(page.getByLabel("Aktivitas soal")).toContainText(
    "Sempat dilewati",
  );
  await page.getByRole("button", { name: /Paling lama/ }).click();
  await expect(
    page.getByRole("button", { name: /Paling lama/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Aktivitas soal")).toContainText("2 kunjungan");
});
