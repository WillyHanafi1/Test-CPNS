import { expect, test } from "@playwright/test";
import sessions from "../src/content/twk-practice.json";

test("TWK lessons include worked examples, hidden answers and a practice link on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/panduan/cara-cepat-twk");
  const lesson = page.locator("#bab-bi-argumen");
  await lesson.getByText("Baca materi dan latihan").click();
  await expect(
    lesson.getByText(/Perubahan waktu tunggu di loket/),
  ).toBeVisible();
  await expect(lesson.getByText(/Ukur waktu tiap tahap/)).not.toBeVisible();
  await lesson.getByText("Lihat jawaban dan alasan").click();
  await expect(lesson.getByText(/Ukur waktu tiap tahap/)).toBeVisible();
  await page.locator("li[id^=bab-] details").evaluateAll((nodes) => {
    for (const node of nodes) node.setAttribute("open", "");
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Latihan TWK per submateri" }).click();
  await expect(
    page.getByRole("heading", { name: "Pilih submateri" }),
  ).toBeVisible();
});

for (const topic of sessions) {
  test(`TWK session · ${topic.name}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/panduan/latihan-twk");
    await page
      .getByRole("button")
      .filter({ hasText: topic.name })
      .filter({ hasText: topic.description })
      .click();
    const position = page.getByText("Soal 1 dari 10", { exact: true });
    await expect(position).toBeVisible();
    await expect
      .poll(async () =>
        position.evaluate(
          (el) =>
            el.getBoundingClientRect().top -
            document.querySelector("header")!.getBoundingClientRect().bottom,
        ),
      )
      .toBeGreaterThanOrEqual(0);
    const seen = new Set<string>();
    const retry = new Set<string>();
    for (let i = 0; i < topic.questions.length; i++) {
      await expect(
        page.getByText(`Soal ${i + 1} dari 10`, { exact: true }),
      ).toBeVisible();
      const prompt = await page.locator("section h2").first().innerText();
      const q = topic.questions.find((entry) => entry.prompt === prompt)!;
      expect(q).toBeDefined();
      expect(seen.has(prompt)).toBe(false);
      seen.add(prompt);
      const check = page.getByRole("button", { name: "Periksa jawaban" });
      await expect(check).toBeDisabled();
      await expect(
        page.getByText("Hampir tepat", { exact: false }),
      ).toHaveCount(0);
      const options = page
        .getByRole("group", { name: "Pilih satu jawaban" })
        .getByRole("button");
      await expect(options).toHaveCount(5);
      const choice = i === 0 ? q.near : q.answer;
      await options
        .filter({
          has: page.getByText(q.options[choice].text, { exact: true }),
        })
        .click();
      if (i === 1)
        await page.getByRole("checkbox", { name: "Masih ragu" }).check();
      if (i < 2) retry.add(prompt);
      await check.click();
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: i === 0 ? "Belum tepat" : "Benar" }),
      ).toBeVisible();
      await expect(
        page.getByText(q.options[q.answer].why, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(q.options[q.near].why, { exact: true }),
      ).toBeVisible();
      await page.getByText("Alasan pilihan lainnya").click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(360);
      await page
        .getByRole("button", {
          name: i === 9 ? "Lihat hasil" : "Soal berikutnya",
        })
        .click();
    }
    await expect(
      page.getByRole("heading", { name: "9 dari 10 benar" }),
    ).toBeVisible();
    await expect(page.getByText(/45 dari 50 poin/)).toBeVisible();
    await page
      .getByRole("button", { name: "Ulangi salah atau ragu (2)" })
      .click();
    for (let i = 0; i < 2; i++) {
      await expect(
        page.getByText(`Soal ${i + 1} dari 2`, { exact: true }),
      ).toBeVisible();
      expect(
        retry.delete(await page.locator("section h2").first().innerText()),
      ).toBe(true);
      await page
        .getByRole("group", { name: "Pilih satu jawaban" })
        .getByRole("button")
        .first()
        .click();
      await page.getByRole("button", { name: "Periksa jawaban" }).click();
      await page
        .getByRole("button", {
          name: i === 1 ? "Lihat hasil" : "Soal berikutnya",
        })
        .click();
    }
    await expect(page.getByText(/dari 10 poin latihan/)).toBeVisible();
    await page.getByRole("button", { name: "Pilih submateri lain" }).click();
    await expect(
      page.getByRole("heading", { name: "Pilih submateri" }),
    ).toBeVisible();
  });
}
