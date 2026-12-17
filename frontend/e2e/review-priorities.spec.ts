import { expect, test, type Page } from "@playwright/test";

const questions = Array.from({ length: 110 }, (_, index) => {
  const number = index + 1;
  return {
    id: "q" + number,
    number,
    content: "Isi soal " + number,
    discussion: "Cara menyelesaikan soal.",
    segment: number <= 30 ? "TWK" : number <= 65 ? "TIU" : "TKP",
    options: [
      { id: "a", label: "A", content: "Pilihan A", score: 5 },
      { id: "b", label: "B", content: "Pilihan B", score: 0 },
    ],
    selected_option_id: "b",
  };
});
const ids = [32, 35, 31, 33, 34].map((n) => "q" + n);
const durations = [157000, 155000, 152000, 152000, 152000];
let elapsed = 0;
const visits = questions.map((q) => {
  const ms = durations[ids.indexOf(q.id)] ?? 40000;
  elapsed += ms;
  return [q.number, elapsed - ms, ms];
});
const report = {
  version: 1,
  complete: true,
  active_ms: elapsed,
  elapsed_ms: elapsed + 3000,
  menu: { map_ms: 3000, same: 0, changed: 1 },
  segments: { TWK: 1200000, TIU: 1968000, TKP: 1800000 },
  gains: 0,
  losses: 0,
  unchanged: 0,
  buckets: [{ start_ms: 0, end_ms: 1000, moves: 1, first_answers: 1 }],
  quality: {
    usable: true,
    observed: 110,
    total: 110,
    matched: 110,
    answered: 110,
    synced: true,
    reasons: [],
  },
  insights: {
    version: 2,
    review_groups: [
      {
        segment: "TIU",
        code: "slow-low",
        active_ms: 768000,
        question_ids: ids,
        threshold_ms: 110000,
      },
    ],
  },
  visits,
  questions: Object.fromEntries(
    questions.map((q, i) => [
      q.id,
      {
        segment: q.segment,
        number: q.number,
        active_ms: visits[i][2],
        first_visit_ms: visits[i][2],
        visits: 1,
        first_answer_ms: 20000,
        changes: 0,
        skipped: false,
        doubted: false,
        history: ["B"],
        final: "B",
        points: 0,
        max_points: 5,
        delta: null,
        visit_details: [
          {
            start_ms: visits[i][1],
            end_ms: visits[i][1] + visits[i][2],
            active_ms: visits[i][2],
            after_last_choice_ms: visits[i][2] - 20000,
            next: q.number + 1,
            actions: [[20000, "B"]],
          },
        ],
      },
    ]),
  ),
};

async function mock(
  page: Page,
  analysis: () => Promise<"ok" | "error" | "empty">,
) {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const headers = {
      "access-control-allow-origin": request.headers().origin || "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    let json: unknown = {};
    if (path.endsWith("/auth/me"))
      json = { id: "u", email: "qa@example.test", role: "participant" };
    if (path.endsWith("/result/demo"))
      json = {
        package_id: "p",
        package_title: "Latihan SKD",
        status: "finished",
        total_score: 0,
        score_twk: 0,
        score_tiu: 0,
        score_tkp: 0,
        is_passed: false,
      };
    if (path.endsWith("/review"))
      json = { package_title: "Latihan SKD", questions };
    if (path.endsWith("/analysis")) {
      const mode = await analysis();
      if (mode === "error")
        return route.fulfill({ status: 503, json: {}, headers });
      json = { analysis: mode === "empty" ? null : report };
    }
    return route.fulfill({ headers, json });
  });
}

test("110 questions: targeted review preserves order, evidence, return page and segment filters", async ({
  page,
}) => {
  await mock(page, async () => "ok");
  const exits: unknown[] = [];
  page.on("request", (request) => {
    if (
      request.url().endsWith("/exam/report-usage") &&
      request.method() === "POST"
    )
      exits.push(request.postDataJSON());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/session/demo/result");
  await expect(page.getByText(/memakan 12 mnt 48 dtk/)).toBeVisible({
    timeout: 15000,
  });
  await expect(
    page.getByRole("link", { name: /Pola pengerjaan/ }),
  ).toBeInViewport();
  await page.getByText(/Urutan pengerjaan/).click();
  await expect(page.getByText(/Daftar soal terbuka 3 dtk/)).toBeVisible();
  await page.getByRole("button", { name: "Berikutnya" }).click();
  await page.getByText("Ritme dan soal terlama").click();
  await expect(
    page.getByRole("cell", { name: "—", exact: true }),
  ).toBeVisible();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("link", { name: /Tinjau 5 soal TIU/ }).click();
  await expect(page.getByText(/1 dari 5 soal prioritas/)).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator("#review-question")).toContainText("Soal 32");
  await expect
    .poll(() => exits)
    .toEqual([
      {
        priority_visible: true,
        destination: "priority",
        score_ms: expect.any(Number),
      },
    ]);
  await page.getByText(/Riwayat pengerjaan/).click();
  await expect(
    page.getByText(/Setelah pilihan terakhir di kunjungan ini · 2 mnt 17 dtk/),
  ).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/group=slow-low.*question=q35/);
  await page.reload();
  await expect(page.getByText(/2 dari 5 soal prioritas/)).toBeVisible();
  await page.getByRole("button", { name: "Semua soal", exact: true }).click();
  await page.getByRole("button", { name: /Paling lama/ }).click();
  await page.getByRole("button", { name: "TWK", exact: true }).click();
  await expect(page.getByRole("button", { name: /Paling lama/ })).toContainText(
    "5",
  );
  await expect(page.locator("#review-question")).toContainText("Soal 1 dari");
  await page.getByRole("link", { name: /Kembali ke Hasil/ }).click();
  await expect(page.getByText("16–30")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Tinjau 5 soal TIU/ }),
  ).toBeInViewport();
  const row = page.locator('details[data-section="visits"] li a').nth(4);
  await row.click();
  await page.getByRole("link", { name: /Kembali ke Hasil/ }).click();
  await expect(row).toBeInViewport();
  await expect(row).toBeFocused();
});

test("a slow, failed or missing report preserves the official question and original deep link", async ({
  page,
}) => {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  let mode: "error" | "empty" | "ok" = "error";
  await mock(page, async () => {
    await wait;
    return mode;
  });
  const url = "/session/demo/review?segment=TIU&group=slow-low&question=q35";
  await page.goto(url);
  await expect(page.locator("#review-question")).toContainText("Soal 35", {
    timeout: 15000,
  });
  await expect(page.getByText("Tak ada soal yang cocok")).toHaveCount(0);
  await expect(page).toHaveURL(url);
  release();
  await expect(page.getByText(/Analisis belum bisa dimuat/)).toBeVisible();
  await expect(page).toHaveURL(url);
  mode = "ok";
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByText(/2 dari 5 soal prioritas/)).toBeVisible();
  mode = "empty";
  await page.goto("/session/demo/review?filter=changed&question=q35");
  await expect(page.getByText(/Tidak ada catatan waktu/)).toBeVisible();
  await expect(page.locator("#review-question")).toContainText("Soal 35");
  await expect(page).toHaveURL(/filter=changed&question=q35/);
});
