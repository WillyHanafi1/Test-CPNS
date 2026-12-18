import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(
    "study report, private notes and unscored practice " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 860 });
      const items = [
        ["TWK", "Pancasila", 5],
        ["TIU", "Deret & pola", 0],
        ["TKP", "Pelayanan", 4],
      ].map(([segment, topic, points], i) => ({
        id: "q" + i,
        number: i + 1,
        segment,
        topic,
        points,
        max_points: 5,
      }));
      const grades = { TWK: 5, TIU: 5, TKP: 4 };
      const questions = items.map((q) => ({
        ...q,
        sub_category: q.topic,
        content: "Soal contoh " + q.number,
        discussion: "Penjelasan rahasia " + q.number,
        selected_option_id: q.points === 5 ? "a" : "b",
        options: [
          {
            id: "a",
            label: "A",
            content: "Opsi pertama",
            score: 5,
            image_url:
              "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Ccircle cx='20' cy='20' r='12' /%3E%3C/svg%3E",
          },
          {
            id: "b",
            label: "B",
            content: "Opsi kedua",
            score: q.points === 4 ? 4 : 0,
          },
        ],
      }));
      let version = 0;
      const entries: Record<string, unknown> = {};
      let goal = null as unknown;
      const writes: string[] = [];
      await page.route("**/api/v1/**", async (route) => {
        const req = route.request(),
          path = new URL(req.url()).pathname;
        const headers = {
          "access-control-allow-origin": req.headers().origin || "*",
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        };
        if (req.method() === "OPTIONS")
          return route.fulfill({ status: 204, headers });
        let json: unknown = {};
        if (path.endsWith("/auth/me"))
          json = {
            id: "user",
            role: "participant",
            email: "user@example.test",
          };
        if (path.endsWith("/result/demo"))
          json = {
            status: "finished",
            total_score: 9,
            score_twk: 5,
            score_tiu: 0,
            score_tkp: 4,
            passing_grades: grades,
          };
        if (path.endsWith("/evaluation"))
          json = { questions: items, legacy: false };
        if (path.endsWith("/review"))
          json = { questions, package_title: "Simulasi" };
        if (path.endsWith("/analysis")) json = { analysis: null };
        if (
          req.method() === "POST" &&
          path.startsWith("/api/v1/exam/") &&
          !path.endsWith("/report-usage")
        )
          writes.push(path);
        if (path.endsWith("/study")) {
          if (req.method() === "POST") {
            const body = req.postDataJSON();
            if (body.version !== version)
              return route.fulfill({
                status: 409,
                headers,
                json: { detail: "Data belajar berubah di perangkat lain." },
              });
            expect(body.version).toBe(version++);
            if (body.question_id) entries[body.question_id] = body.entry;
            else goal = body.goal;
          }
          json = {
            entries,
            version,
            goal,
            previous: [
              {
                id: "before",
                date: "2026-12-17",
                total_score: 5,
                score_twk: 5,
                score_tiu: 0,
                score_tkp: 0,
                blank: 1,
                goal: { segment: "TKP", target: 4 },
                reasons: [],
                passing_grades: grades,
                topics: [
                  {
                    segment: "TKP",
                    topic: "Pelayanan",
                    earned: 0,
                    maximum: 5,
                    total: 1,
                  },
                ],
                median_ms: {},
              },
            ],
          };
        }
        await route.fulfill({ json, headers });
      });
      const fits = async () =>
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
        ).toBeLessThanOrEqual(1);
      await page.goto("/session/demo/result");
      await expect(
        page.getByText("TIU kurang 5 poin dari ambang kelulusan"),
      ).toBeVisible();
      await page.getByText("Rincian jawaban dan poin TKP").click();
      await expect(
        page.getByRole("link", { name: "Tinjau 2 soal" }),
      ).toHaveAttribute("href", "/session/demo/review?filter=needs-review");
      await page.getByText("Perolehan poin di 3 subtopik").click();
      await expect(
        page.getByRole("link", {
          name: /TKP · Pelayanan 4\/5 poin dari 1 soal/,
        }),
      ).toContainText("80%");
      await fits();
      await page.getByText("Perolehan poin di 3 subtopik").click();
      await page
        .getByText("Bandingkan sesi dan atur target berikutnya")
        .click();
      await expect(page.getByText(/Tercapai · Nilai sekarang/)).toBeVisible();
      await expect(page.getByLabel("Segmen target")).toHaveValue("TIU");
      await expect(
        page.getByText(/Fokus sesi lalu · TKP · Pelayanan/),
      ).toBeVisible();
      await expect(
        page.getByText(/Perubahan \+80 poin persentase/),
      ).toBeVisible();
      await page.getByRole("button", { name: "Simpan target" }).click();
      await expect(page.getByText(/Target disimpan/)).toBeVisible();
      await fits();
      if (width === 1280) {
        await page.evaluate(() => {
          window.print = () => window.dispatchEvent(new Event("beforeprint"));
        });
        const opened = page.locator("#analysis details[data-print][open]");
        await expect(opened).toHaveCount(1);
        await page.getByRole("button", { name: /Simpan PDF/ }).click();
        await expect(opened).toHaveCount(2);
        await page.emulateMedia({ media: "print" });
        await expect(
          page.getByRole("button", { name: "Simpan target" }),
        ).toBeHidden();
        const pdf = await page.pdf({ format: "A4" });
        expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
        await page.emulateMedia({ media: "screen" });
        await page.evaluate(() =>
          window.dispatchEvent(new Event("afterprint")),
        );
        await expect(opened).toHaveCount(1);
      }
      await page.getByText(/Bahas 1 soal subtopik/).click();
      await expect(page.locator("#review-question")).toContainText("TIU");
      await expect(page.getByLabel("Subtopik", { exact: false })).toHaveValue(
        "Deret & pola",
      );
      await page.getByLabel("Simpan soal", { exact: true }).check();
      await page.getByLabel("Sudah paham").check();
      await expect(page.getByLabel("Sudah ditinjau")).toBeChecked();
      await page.getByLabel("Alasan kesalahan").selectOption("concept");
      await page.getByLabel(/Catatan pribadi/).fill("Ingat beda sukunya");
      await page.getByRole("button", { name: "Simpan catatan" }).click();
      await expect(page.getByText("Tersimpan di akunmu.")).toBeVisible();
      await page.reload();
      await expect(page.getByLabel(/Catatan pribadi/)).toHaveValue(
        "Ingat beda sukunya",
      );
      await expect(page.getByLabel("Sudah paham")).toBeChecked();
      await page.getByRole("button", { name: /^Disimpan/ }).click();
      await expect(page.locator("#review-question")).toContainText("TIU");
      await fits();
      await page.getByRole("button", { name: /Latih ulang 1 soal/ }).click();
      await expect(page.getByText("Penjelasan rahasia 2")).toHaveCount(0);
      await page
        .getByRole("button", { name: "Perbesar gambar opsi A" })
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByText("Penjelasan rahasia 2")).toHaveCount(0);
      await page.getByRole("button", { name: /Opsi pertama/ }).click();
      await expect(page.getByText("Penjelasan rahasia 2")).toBeVisible();
      await page.getByRole("button", { name: "Lihat hasil latihan" }).click();
      await expect(page.getByText("Latihan selesai")).toBeVisible();
      expect(writes).toEqual([
        "/api/v1/exam/session/demo/study",
        "/api/v1/exam/session/demo/study",
      ]);
      await page.getByRole("button", { name: "Kembali ke pembahasan" }).click();
      await page
        .getByLabel(/Catatan pribadi/)
        .fill("Draf di perangkat pertama");
      version++;
      entries.q1 = {
        ...(entries.q1 as object),
        note: "Perubahan dari perangkat kedua",
      };
      const save = page.getByRole("button", { name: "Simpan catatan" });
      await save.click();
      await page
        .getByRole("button", { name: "Muat ulang data belajar" })
        .click();
      await expect(
        page.getByText(/Catatan soal ini berubah di perangkat lain/),
      ).toBeVisible();
      await expect(save).toBeDisabled();
      if (width === 390) {
        await page
          .getByRole("button", { name: "Gunakan versi tersimpan" })
          .click();
        await expect(page.getByLabel(/Catatan pribadi/)).toHaveValue(
          "Perubahan dari perangkat kedua",
        );
      } else {
        await page.getByRole("button", { name: "Pertahankan draf" }).click();
        await expect(page.getByLabel(/Catatan pribadi/)).toHaveValue(
          "Draf di perangkat pertama",
        );
        await save.click();
        await expect(page.getByText("Tersimpan di akunmu.")).toBeVisible();
      }
      await fits();
    },
  );
}
