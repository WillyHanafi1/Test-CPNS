import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.route("**/auth/me**", (route) => route.fulfill({ json: null }));
  await page.clock.install();
});
test("kecermatan dengan tombol, interval dan ringkasan", async ({ page }) => {
  await page.goto("/latihan");
  await page.getByRole("button", { name: "Simbol hilang" }).click();
  await page.getByRole("button", { name: /^1 menit/ }).click();
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  await expect(page.getByText(/Butir 1 ·/)).toBeVisible();
  await page.clock.fastForward(500);
  await page.keyboard.press("3");
  await expect(page.getByText(/Butir 2 ·/)).toBeVisible();
  await page.clock.fastForward(60000);
  await expect(page.getByText("Hasil kecermatan")).toBeVisible();
});
test("refleksi melewati butir kedaluwarsa", async ({ page }) => {
  await page.goto("/latihan/refleksi");
  await page.getByRole("button", { name: "Likert" }).click();
  await page.getByRole("button", { name: "4 dtk" }).click();
  await page.getByRole("button", { name: "Mulai refleksi" }).click();
  await expect(page.getByText("Likert · 1/10")).toBeVisible();
  await page.clock.fastForward(4500);
  await expect(page.getByText("Likert · 2/10")).toBeVisible();
});
test("CAT pulih setelah reload, menyimpan tanda ragu dan menutup sesi pada tenggat", async ({
  page,
}) => {
  await page.goto("/latihan/skb-ptk");
  await page.getByRole("button", { name: "Mulai sesi" }).click();
  await expect(page.getByText("Soal 1 dari 12")).toBeVisible();
  await page.keyboard.press("a");
  await page.getByRole("button", { name: "Ragu", exact: true }).click();
  await page.getByRole("button", { name: "Berikutnya" }).click();
  await page.reload();
  await expect(page.getByText("Soal 2 dari 12")).toBeVisible();
  await expect(page.getByText("1 terisi · 11 kosong · 1 ragu")).toBeVisible();
  await page.clock.fastForward(650000);
  await expect(page.getByText("Hasil latihan PTK")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pembahasan" })).toBeVisible();
});

test("impor lokal mempertahankan kunci acak dan memisahkan riwayat contoh", async ({
  page,
}) => {
  await page.goto("/latihan/skb-ptk");
  async function finish() {
    await page.getByRole("button", { name: "Kumpulkan", exact: true }).click();
    await page.getByRole("button", { name: "Ya, kumpulkan" }).click();
    await page.getByRole("button", { name: "Latihan lagi" }).click();
  }
  const start = page.getByRole("button", { name: "Mulai sesi" });
  await start.click();
  await finish();
  const sample = page.getByText("0/60", { exact: true });
  await expect(sample).toBeVisible();
  await page.getByText(/Kelola JSON/).click();
  const item = {
    topic: "Contoh",
    prompt: "Berapa dua kali dua?",
    options: ["satu", "dua", "tiga", "empat", "lima"],
    answer: "D",
    why: "Dua ditambah dua sama dengan empat.",
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "contoh.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify([item])),
  });
  await expect(page.getByText(/Bank impor lokal/)).toBeVisible();
  await page.getByRole("button", { name: /Simulasi penuh/ }).click();
  await expect(start).toBeDisabled();
  await page.getByRole("button", { name: /Diagnosis/ }).click();
  await start.click();
  await page.getByRole("button", { name: /empat/ }).click();
  await finish();
  await page.reload();
  const imported = page.getByText("5/5", { exact: true });
  await expect(imported).toBeVisible();
  await expect(sample).toHaveCount(0);
  await page.getByText(/Kelola JSON/).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Kembali ke contoh" }).click();
  await expect(sample).toBeVisible();
  await expect(imported).toHaveCount(0);
});
