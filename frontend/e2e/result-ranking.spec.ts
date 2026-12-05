import { expect, test } from "@playwright/test";

test("result shows a free, expandable ranking from the same revision without blocking review", async ({ page }) => {
  const mine = { rank: 67, name: "Kamu", score: 405, twk: 85, tiu: 125, tkp: 195 };
  const leaders = [1, 2, 3].map((position) => ({
    ...mine, rank: position, name: `Peserta ${position}`, score: 445 - position,
  }));
  let state: "failed" | "ready" | "alone" | "preview" = "failed";
  let rankingRequests = 0;
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = {
      "access-control-allow-origin": req.headers().origin || url.origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    let data: unknown = {};
    if (url.pathname.endsWith("/auth/me"))
      data = { id: "free", role: "participant", is_pro: false };
    if (url.pathname.endsWith("/packages")) data = [{ id: "to1", title: "TO 1" }];
    if (url.pathname.endsWith("/exam/result/session")) {
      data = { status: "finished", package_id: "to1", package_title: "TO 1", revision_id: "v1",
        ranking_available: state !== "preview", total_score: 395, score_twk: 80, score_tiu: 125,
        score_tkp: 190, is_passed: true };
    }
    if (url.pathname.endsWith("/exam/ranking/to1")) {
      rankingRequests++;
      expect(url.searchParams.get("revision_id")).toBe("v1");
      if (state === "failed") return route.fulfill({ status: 503, json: {}, headers });
      const only = { ...mine, rank: 1, score: 395 };
      data = state === "alone" ? { rows: [only], current_user: only, total_participants: 1 }
        : { rows: leaders, current_user: mine, total_participants: 126 };
    }
    return route.fulfill({ json: data, headers });
  });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/session/session/result");
  await expect(page.getByRole("link", { name: "Buka pembahasan" })).toBeVisible();
  const retry = page.getByRole("button", { name: "Coba lagi" });
  await expect(retry).toBeVisible();
  state = "ready";
  await retry.click();
  const summary = page.locator("summary").filter({ hasText: "Peringkatmu" });
  await expect(summary).toContainText("#67 dari 126 peserta");
  await expect(summary).toContainText("Skor terbaikmu 405");
  const table = page.getByRole("table", { name: "Peringkat peserta" });
  await expect(table).toBeHidden();
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(table.getByRole("rowheader", { name: "Kamu" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("link", { name: "Lihat peringkat paket" }).click();
  await expect(page).toHaveURL(/\/leaderboard\?package_id=to1&revision_id=v1/);
  await expect(page.getByText("Peringkatmu #67")).toBeVisible();

  state = "alone";
  await page.goto("/session/session/result");
  await expect(summary).toContainText("Kamu peserta pertama yang selesai");
  await summary.click();
  await expect(table.getByRole("row")).toHaveCount(2);
  state = "preview";
  const count = rankingRequests;
  await page.reload();
  await expect(page.getByRole("link", { name: "Buka pembahasan" })).toBeVisible();
  await expect(summary).toHaveCount(0);
  expect(rankingRequests).toBe(count);
});
