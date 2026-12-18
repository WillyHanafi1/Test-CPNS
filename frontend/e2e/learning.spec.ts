import { test, expect } from "@playwright/test";

for (const width of [390, 1280]) {
  test(
    "adaptive practice is resumable and keeps scored exams separate at " +
      width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 860 });
      let version = 0;
      let deferred = false;
      let started = false;
      const answers: number[] = [];
      const writes: string[] = [];
      let clash = true;
      const preview = [0, 1, 2].map((i) => ({
        segment: "TIU",
        topic: "Deret angka",
        kind: i === 0 ? "due" : "new",
      }));
      const status = () => ({
        version,
        deferred,
        due: answers.length === 0 ? 1 : 0,
        next_due: answers.length ? "2026-12-20" : null,
        daily: {
          date: "2026-12-18",
          answered: answers.length,
          points: answers.length * 5,
        },
        target: 3,
        focus: {
          source: "demo",
          goal: { segment: "TIU", target: 90 },
          pending: 3,
          segment: "TIU",
          topic: "Deret angka",
          deficit: 5,
        },
        preview,
        run: !started
          ? null
          : {
              completed: answers.length === 3,
              size: 3,
              questions: preview.slice(0, answers.length + 1).map((q, i) => ({
                ...q,
                id: "daily-" + i,
                prompt: "Selesaikan deret " + (i + 1) + ".",
                choice: answers[i] ?? null,
                principle:
                  answers[i] == null
                    ? null
                    : "Periksa pola selisih sebelum menjawab.",
                options: [0, 1, 2, 3, 4].map((v) => ({
                  text: "Nilai " + v,
                  ...(answers[i] == null
                    ? {}
                    : { score: v === 2 ? 5 : 0, why: "Alasan pilihan " + v }),
                })),
              })),
            },
      });
      await page.route("**/api/v1/**", async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        const headers = {
          "access-control-allow-origin": req.headers().origin || "*",
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        };
        if (req.method() === "OPTIONS")
          return route.fulfill({ status: 204, headers });
        let json: unknown = {};
        if (url.pathname.endsWith("/auth/me"))
          json = {
            id: "u",
            email: "u@example.test",
            role: "participant",
            full_name: "Ayu",
            is_pro: false,
          };
        if (url.pathname.endsWith("/sessions/me")) json = [];
        if (url.pathname.startsWith("/api/v1/exam/") && req.method() !== "GET")
          writes.push(url.pathname);
        if (url.pathname.endsWith("/learning/plan")) {
          if (req.method() === "POST") {
            const body = req.postDataJSON();
            expect(body.version).toBe(version);
            version++;
            if (body.action === "answer" && clash) {
              clash = false;
              return route.fulfill({
                headers,
                status: 409,
                json: { detail: "Progres sudah berubah." },
              });
            }
            if (body.action === "start") started = true;
            if (body.action === "defer") deferred = true;
            if (body.action === "resume") deferred = false;
            if (body.action === "answer") {
              expect(body.question).toBe("daily-" + answers.length);
              answers.push(body.choice);
            }
          }
          json = status();
        }
        await route.fulfill({ headers, json });
      });
      async function fits() {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
        ).toBeLessThanOrEqual(1);
      }
      await page.goto("/dashboard");
      const card = page.getByRole("region", { name: "Rencana belajar harian" });
      await expect(card.getByText(/Target TIU 90/)).toBeVisible();
      await card.getByRole("button", { name: "Tunda sampai besok" }).click();
      await expect(
        card.getByText("Latihan ditunda sampai besok"),
      ).toBeVisible();
      await page.reload();
      await card.getByRole("button", { name: "Belajar sekarang" }).click();
      await card.getByRole("link", { name: "Buka latihan adaptif" }).click();
      await expect(page.getByText(/3 soal untuk set berikutnya/)).toBeVisible();
      await expect(page.getByText("2×")).toBeVisible();
      await fits();
      await page.getByRole("button", { name: "Mulai set latihan" }).click();
      await expect(page.getByText(/Alasan pilihan/)).toHaveCount(0);
      const choose = page.getByRole("button", { name: /Nilai 2/ });
      await choose.click();
      await expect(page.getByText(/Progres sudah berubah/)).toBeVisible();
      await expect(choose).toBeDisabled();
      await page.getByRole("button", { name: "Muat ulang progres" }).click();
      for (let i = 1; i <= 3; i++) {
        await expect(
          page.getByText("Selesaikan deret " + i + "."),
        ).toBeVisible();
        await choose.click();
        await expect(page.getByText("Alasan pilihan 2")).toBeVisible();
        await expect(page.getByText(/Poin maksimal · 5/)).toBeVisible();
        await expect(page.getByText("Alasan pilihan 1")).toBeHidden();
        await page.getByText("Alasan 4 opsi lainnya").click();
        await expect(page.getByText("Alasan pilihan 1")).toBeVisible();
        await fits();
        if (i === 1) await page.reload();
        else
          await page
            .getByRole("button", {
              name: i === 3 ? "Lihat hasil latihan" : "Soal berikutnya",
            })
            .click();
      }
      await expect(page.getByText("15 dari 15 poin latihan")).toBeVisible();
      await expect(page.getByText("Target harian tercapai")).toBeVisible();
      await expect(
        page.getByText(/Ulasan berikutnya 20 Desember/),
      ).toBeVisible();
      await fits();
      expect(answers).toEqual([2, 2, 2]);
      expect(new Set(writes)).toEqual(new Set(["/api/v1/exam/learning/plan"]));
    },
  );
}
