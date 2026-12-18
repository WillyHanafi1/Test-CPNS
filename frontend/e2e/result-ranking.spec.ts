import { expect, test } from "@playwright/test";

test("result shows split left-rail rank board with 3-color subtest bars without blocking review", async ({ page }) => {
  const mine = { rank: 67, name: "Kamu", score: 405, twk: 85, tiu: 125, tkp: 195 };
  const leaders = Array.from({ length: 10 }, (_, idx) => ({
    rank: idx + 1,
    name: `Peserta ${idx + 1}`,
    twk: 110 - idx * 2,
    tiu: 145 - idx * 2,
    tkp: 195 - idx,
    score: 450 - idx * 5,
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
      data = {
        status: "finished",
        package_id: "to1",
        package_title: "TO 1",
        revision_id: "v1",
        ranking_available: state !== "preview",
        total_score: 395,
        score_twk: 80,
        score_tiu: 125,
        score_tkp: 190,
        is_passed: true,
      };
    }
    if (url.pathname.endsWith("/exam/ranking/to1")) {
      rankingRequests++;
      expect(url.searchParams.get("revision_id")).toBe("v1");
      if (state === "failed") return route.fulfill({ status: 503, json: {}, headers });
      const only = { ...mine, rank: 1, score: 395 };
      data =
        state === "alone"
          ? { rows: [only], current_user: only, total_participants: 1 }
          : { rows: leaders, current_user: mine, total_participants: 126 };
    }
    return route.fulfill({ json: data, headers });
  });

  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/session/session/result");
  await expect(page.getByRole("link", { name: "Lihat Pembahasan" })).toBeVisible();
  const retry = page.getByRole("button", { name: "Coba lagi" });
  await expect(retry).toBeVisible();

  state = "ready";
  await retry.click();

  const myRail = page.getByLabel("Ringkasan peringkatmu");
  await expect(myRail).toBeVisible();
  await expect(myRail).toContainText("#67");
  await expect(myRail).toContainText("dari 126 peserta");
  await expect(myRail).toContainText("405");
  await expect(myRail).toContainText("Skor percobaan ini: 395");

  const board = page.getByLabel("Peringkat peserta");
  await expect(board.getByRole("listitem")).toHaveCount(10);
  await expect(board.getByText("Peserta 1", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.getByRole("link", { name: "Lihat Leaderboard Lengkap" }).click();
  await expect(page).toHaveURL(/\/leaderboard\?package_id=to1&revision_id=v1/);
  await expect(page.getByLabel("Ringkasan peringkatmu")).toContainText("#67");

  state = "alone";
  await page.goto("/session/session/result");
  await expect(page.getByLabel("Ringkasan peringkatmu")).toContainText(
    "Kamu peserta pertama yang selesai",
  );
  await expect(page.getByLabel("Peringkat peserta").getByRole("listitem")).toHaveCount(1);
  await expect(
    page
      .getByRole("heading", {
        name: /^(TKP · Karakteristik Pribadi|Leaderboard Paket Ini)$/,
      })
      .or(
        page.getByText("Bandingkan ambang sesuai kebutuhan CPNS 2026", {
          exact: true,
        }),
      ),
  ).toHaveText([
    "TKP · Karakteristik Pribadi",
    "Leaderboard Paket Ini",
    "Bandingkan ambang sesuai kebutuhan CPNS 2026",
  ]);
  await page.getByRole("link", { name: "Pola pengerjaan ↓" }).click();
  await expect(page).toHaveURL(/#analysis$/);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#result-leaderboard")).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  state = "preview";
  const count = rankingRequests;
  await page.reload();
  await expect(page.getByRole("link", { name: "Lihat Pembahasan" })).toBeVisible();
  await expect(page.getByLabel("Ringkasan peringkatmu")).toHaveCount(0);
  expect(rankingRequests).toBe(count);
});
