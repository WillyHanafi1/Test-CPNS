import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const GUIDES = [
  {
    id: "twk",
    linkName: "Buka panduan TWK",
    title: "Cara Cepat TWK CPNS",
    featuredHeading: "Contoh cara cepat membedakan dimensi soal TWK HOTS",
    pdfFilename: "cara-cepat-twk-cpns.pdf",
  },
  {
    id: "tiu",
    linkName: "Buka panduan TIU",
    title: "Cara Cepat TIU CPNS",
    featuredHeading: "Contoh cara cepat menghitung hari kerja",
    pdfFilename: "cara-cepat-tiu-cpns.pdf",
  },
  {
    id: "tkp",
    linkName: "Buka panduan TKP",
    title: "Cara Cepat TKP CPNS",
    featuredHeading: "Contoh bedah selisih Skor 5 vs Skor 4 TKP",
    pdfFilename: "cara-cepat-tkp-cpns.pdf",
  },
];

for (const guide of GUIDES) {
  test(`visitors can find and download the ${guide.id.toUpperCase()} guide on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/tips");
    await page.getByRole("link", { name: guide.linkName }).click();
    await expect(page.getByRole("heading", { name: guide.title, level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: guide.featuredHeading })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Unduh PDF gratis" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(guide.pdfFilename);
    const pdf = await readFile(await download.path());
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
}
