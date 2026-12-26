import { test, expect, type Page } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.route("**/auth/me**", (route) => route.fulfill({ json: null }));
  await page.clock.install({ time: new Date("2026-12-01T08:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-01T08:00:10Z"));
});
async function start(page: Page, route: string) {
  await page.goto("/latihan/" + route);
  await page.getByRole("button", { name: /^Ringkas/ }).click();
  await page.getByRole("checkbox").check();
}
async function respondSum(page: Page) {
  const pair = page.locator('strong[aria-label^="Pasangan"]');
  await expect(pair).toBeVisible();
  const [a, b] = (await pair.innerText()).split("+").map(Number);
  await page.clock.fastForward(500);
  await page.keyboard.press(String((a + b) % 10));
  await expect(page.getByText("Pasangan 2", { exact: true })).toBeVisible();
  expect((await pair.innerText()).split("+").map(Number)[0]).toBe(b);
  await page.clock.fastForward(400);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Pasangan 3", { exact: true })).toBeVisible();
  await page.clock.fastForward(60000);
}
async function recall(page: Page, n: number, backward = false) {
  await expect(page.getByText("Bersiap…")).toBeVisible();
  const cells = page.locator('[data-lit="true"]');
  const path: string[] = [];
  for (let i = 0; i < n; i++) {
    await page.clock.fastForward(600);
    await expect(cells).toHaveCount(1);
    path.push(await cells.innerText());
    await page.clock.fastForward(900);
    await expect(cells).toHaveCount(0);
  }
  await page.clock.fastForward(500);
  await expect(
    page.getByText(backward ? "Ulangi dari akhir" : "Ulangi dari awal"),
  ).toBeVisible();
  if (backward) path.reverse();
  for (const key of path) await page.keyboard.press(key);
}
test("penjumlahan bergeser, waktu habis dan riwayat lokal", async ({
  page,
}) => {
  await start(page, "penjumlahan");
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  await respondSum(page);
  await expect(page.getByText(/1 benar · 0 salah · 1 dilewati/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Riwayat di perangkat ini")).toBeVisible();
});
test("latihan memori terbalik memberi umpan balik tanpa menyimpan", async ({
  page,
}) => {
  await start(page, "memori");
  await page.getByRole("button", { name: "Terbalik" }).click();
  await page.getByRole("button", { name: "Coba tanpa nilai" }).click();
  await recall(page, 3, true);
  await expect(page.getByText(/Urutan tepat\./)).toBeVisible();
  await page.getByRole("button", { name: "Lanjutkan contoh" }).click();
  await expect(page.getByText("Riwayat di perangkat ini")).toHaveCount(0);
});
test("simulasi ringkas empat subtes sampai laporan di layar kecil", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await start(page, "simulasi");
  await page.getByRole("button", { name: "Mulai simulasi" }).click();
  const begin = page.getByRole("button", { name: "Mulai subtes" });
  await begin.click();
  await expect(page.getByText(/Butir 1 ·/)).toBeVisible();
  await page.clock.fastForward(500);
  await page.keyboard.press("ArrowLeft");
  await page.clock.fastForward(61000);
  await expect(page.getByText("Subtes 2 / 4")).toBeVisible();
  await page.clock.fastForward(15100);
  await respondSum(page);
  await expect(page.getByText("Subtes 3 / 4")).toBeVisible();
  await begin.click();
  for (const n of [3, 3, 4, 4]) await recall(page, n);
  await expect(page.getByText("Subtes 4 / 4")).toBeVisible();
  await begin.click();
  for (let i = 1; i <= 17; i++) {
    await expect(
      page.getByText("Butir " + i + " / 17", { exact: true }),
    ).toBeVisible();
    if (i === 17) {
      await page.clock.fastForward(3100);
      break;
    }
    const rule = page.locator("[data-rule]");
    const digit = Number(await rule.locator("strong").innerText());
    const left =
      (await rule.getAttribute("data-rule")) === "size"
        ? digit < 5
        : digit % 2 === 1;
    await page.clock.fastForward(500);
    await page.keyboard.press(left ? "ArrowLeft" : "ArrowRight");
  }
  await expect(page.getByText("Ringkasan empat subtes")).toBeVisible();
  await expect(page.getByText("16 / 17", { exact: true })).toBeVisible();
  await expect(page.getByText("4 / 4", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 benar · 0 salah · 1 dilewati/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
test("perpindahan tab mengulang subtes dan menandai sesi", async ({ page }) => {
  await start(page, "penjumlahan");
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "hidden");
  });
  await expect(page.getByText(/Tab sempat ditinggalkan/)).toBeVisible();
  await page.getByRole("button", { name: "Mulai subtes" }).click();
  await respondSum(page);
  await expect(page.getByText(/Sesi sempat terganggu/)).toBeVisible();
});
