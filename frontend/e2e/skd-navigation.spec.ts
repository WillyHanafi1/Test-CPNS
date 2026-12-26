import { test, expect } from "@playwright/test";

for (const participant of [false, true]) {
  test(
    "beranda mengutamakan latihan SKD untuk " +
      (participant ? "peserta ponsel" : "tamu desktop"),
    async ({ page }) => {
      const width = participant ? 360 : 1280;
      await page.setViewportSize({ width, height: 830 });
      await page.route("**/auth/me**", (r) =>
        r.fulfill({
          json: participant ? { id: "test", role: "participant" } : null,
        }),
      );
      await page.goto("/");
      const nav = page.getByRole("navigation", {
        name: participant ? "Navigasi singkat" : "Navigasi utama",
      });
      const entry = nav.getByRole("link", { name: "Latihan SKD", exact: true });
      if (participant) await expect(nav.getByText("Statistik")).toBeVisible();
      await expect(entry).toHaveAttribute("href", "/latihan/skd");
      await expect(
        page
          .getByRole("main")
          .getByRole("link", { name: /Latihan TWK, TIU & TKP per Topik/ }),
      ).toHaveAttribute("href", "/latihan/skd");
      await entry.click();
      await expect(
        page.getByRole("heading", { name: "Latihan SKD", exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      const content = page.getByRole("main");
      for (const href of [
        "/panduan/latihan-twk",
        "/panduan/latihan-tiu",
        "/panduan/latihan-tkp",
        "/panduan/bank-soal-pdf",
        "/simulasi-gratis",
        "/latihan",
        "/latihan/simulasi",
        "/latihan/skb-ptk",
      ]) {
        await expect(content.locator('a[href="' + href + '"]')).toBeVisible();
      }
      await content.getByRole("link", { name: /Bank soal PDF/ }).click();
      await expect(page).toHaveURL(/panduan\/bank-soal-pdf/);
      await expect(entry).toHaveAttribute("aria-current", "page");
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    },
  );
}
