import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("visitors can find and download the TIU guide on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/tips");
  await page.getByRole("link", { name: "Buka panduan TIU" }).click();
  await expect(page.getByRole("heading", { name: "Cara Cepat TIU CPNS", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Contoh cara cepat menghitung hari kerja" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Unduh PDF gratis" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("cara-cepat-tiu-cpns.pdf");
  const pdf = await readFile(await download.path());
  expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
});
