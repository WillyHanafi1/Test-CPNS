import { test, expect } from "@playwright/test";

test("personal CPNS benchmark persists across reports without rewriting the original grading rule", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let saved = "package";
  let failOnce = true;
  const latest = {
    id: "second",
    package_id: "p",
    package_title: "Simulasi terbaru",
    status: "finished",
    score_twk: 60,
    score_tiu: 85,
    score_tkp: 166,
    total_score: 311,
    is_passed: false,
    passing_grades: { TWK: 65, TIU: 80, TKP: 166 },
    start_time: "2026-12-02T02:00:00Z",
    repeat: true,
  };
  const first = {
    ...latest,
    id: "first",
    package_title: "Simulasi awal",
    start_time: "2026-12-01T02:00:00Z",
    repeat: false,
    passing_grades: { TWK: 70, TIU: 90, TKP: 165 },
  };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {
      "access-control-allow-origin": request.headers().origin || "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ headers, status: 204 });
    let json: unknown = {};
    if (path.endsWith("/auth/me"))
      json = { id: "u", role: "participant", email: "qa@example.test" };
    if (path.endsWith("/sessions/me")) json = [latest, first];
    if (path.endsWith("/mastery") || path.endsWith("/weak-points")) json = [];
    if (path.endsWith("/behavior-analytics")) json = { sessions_analyzed: 0 };
    if (path.endsWith("/result/second")) json = latest;
    if (path.endsWith("/analysis")) json = { analysis: null };
    if (path.endsWith("/evaluation"))
      json = {
        questions: [
          { id: "q1", number: 1, segment: "TWK", topic: "Integritas", points: 0, max_points: 5 },
        ],
        legacy: false,
      };
    if (path.endsWith("/learning/benchmark")) {
      if (request.method() === "PUT") {
        if (failOnce) {
          failOnce = false;
          return route.fulfill({
            headers,
            status: 503,
            json: { detail: "Coba lagi" },
          });
        }
        saved = request.postDataJSON().profile;
      }
      json = { profile: saved };
    }
    return route.fulfill({ headers, json });
  });
  await page.goto("/analytics");
  const area = page.getByRole("region", { name: "Tren jarak terhadap ambang" });
  const acuan = page.getByRole("combobox", { name: "Acuan perbandingan" });
  const chart = area.getByRole("table");
  await expect(chart.getByRole("row").nth(1)).toContainText("-10");
  await expect(chart.getByRole("row").nth(2)).toContainText("Ujian ulang");
  await expect(chart.getByRole("row").nth(2)).toContainText("-5");
  await area.getByRole("button", { name: "TIU" }).click();
  await expect(chart.getByRole("row").nth(2)).toContainText("+5");
  await acuan.selectOption("relative-2026");
  await expect(area.getByText(/nilai terendah pelamar/)).toBeVisible();
  await expect(chart).toHaveCount(0);
  await acuan.selectOption("311-85-2026");
  await expect(chart.getByRole("row").nth(1)).toContainText("311 / 311");
  const save = area.getByRole("button", { name: "Simpan acuan" });
  await save.click();
  await expect(area.getByText(/belum tersimpan/)).toBeVisible();
  expect(saved).toBe("package");
  await save.click();
  await expect(area.getByText("Acuan disimpan di akunmu.")).toBeVisible();
  expect(
    await area.evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBeLessThanOrEqual(1);
  await chart.getByRole("link", { name: "Simulasi terbaru" }).click();
  await expect(
    page.getByText("Belum Lulus Passing Grade", { exact: true }),
  ).toBeVisible();
  await page.getByText("Bandingkan ambang sesuai kebutuhan CPNS 2026").click();
  await expect(acuan).toHaveValue("311-85-2026");
  await expect(page.getByText("Semua ambang tercapai")).toBeVisible();
  await expect(
    page.getByText("Belum Lulus Passing Grade", { exact: true }),
  ).toBeVisible();
});
