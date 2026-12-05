import { expect, test, type Page } from "@playwright/test";

const code = "K7M9P2XR";
const first = "10000000-0000-4000-8000-000000000001";
const second = "10000000-0000-4000-8000-000000000002";
const third = "10000000-0000-4000-8000-000000000003";
const fourth = "10000000-0000-4000-8000-000000000004";
const session = "20000000-0000-4000-8000-000000000001";

async function setup(page: Page, initialAccount: boolean, isPro = false, enabled = true) {
  let signedIn = initialAccount;
  const registration: { referral_code?: string; device_id?: string } = {};
  const shares: string[] = [];
  const account = { id: "participant", role: "participant", is_pro: isPro, profile: { full_name: "Nina" } };
  const packages = [first, second, third, fourth].map((id, index) => ({
    id, title: `Tryout SKD CPNS 2026 #${index + 1}`, description: "", category: "Mix", is_ready: true,
    is_premium: index > 0, referral_tier: index < 3 ? index + 1 : null, referral_unlockable: [1, 2].includes(index),
    question_count: 110, duration_minutes: 100, access_reason: index <= 1 || isPro ? "included" : "pro_required",
    access_source: index === 0 ? "free" : isPro ? "pro" : index === 1 ? "referral_unlock" : "locked",
  }));
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, "");
    let data: unknown = {};
    if (path === "/auth/me") data = signedIn ? account : null;
    if (path === "/auth/register") { Object.assign(registration, request.postDataJSON()); signedIn = true; data = account; }
    if (path === "/referrals/validate") data = { valid: true, first_name: "Rina" };
    if (path === "/referrals/me") data = {
      enabled, code, share_url: `https://tocpns.my.id/?ref=${code}`, qualified_count: 1, pending_count: 1, is_pro: isPro,
      friends: [{ name: "Peserta 1", status: "qualified", created_at: "2026-12-04T05:00:00Z" }], thresholds: [1, 2], qualified_pro_count_this_year: 3,
      pro_bonus_days_this_year: 30, unlocked_package_ids: [second], base_package_id: first, bonus_package_id: second,
      qualification_session_id: session, third_package_id: third, qualified_pro_count_total: 5,
    };
    if (path === "/membership/offer") data = { price: 50000, normal_price: 50000, duration_days: 365, target_packages: 60, checkout_available: true };
    if (path === "/referrals/share") { shares.push(request.postDataJSON().channel); }
    if (path === "/packages") data = packages;
    if (path.startsWith("/packages/")) data = packages.find((p) => p.id === path.split("/").at(-1));
    if (path === "/exam/sessions/me") data = [];
    if (path === "/exam/sessions/me/stats") data = { total_sessions: 0, total_passed: 0 };
    if (path === `/exam/result/${session}`) data = { package_id: first, package_title: "TO 1", status: "finished", total_score: 380, score_tkp: 170, score_twk: 80, score_tiu: 130, is_passed: true };
    await route.fulfill({ json: data });
  });
  return { registration, shares };
}

test("visitors can understand the free packages and Pro bonus before signing up", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await setup(page, false);
  await page.goto("/referral");
  await expect(page.getByRole("heading", { level: 1, name: "Referral" })).toBeVisible();
  await expect(page.getByText("Gratis untuk semua peserta.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Daftar lewat undangan dan selesaikan TO 1.*1 teman aktif/)).toBeVisible();
  await expect(page.getByText("Perlu total 2 teman aktif.")).toBeVisible();
  await expect(page.getByText(/55 soal terjawab dan 10 menit/)).toBeVisible();
  await expect(page.getByText(/30 hari tambahan untuk setiap 3 teman aktif.*90 hari per tahun kalender/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Daftar gratis" }).click();
  await expect(page).toHaveURL(/\/register\?next=\/referral$/);
});

test("a first invitation survives navigation and is attached to a new account", async ({ page }) => {
  const { registration } = await setup(page, false);
  await page.goto(`/faq?ref=${code}&origin=study`);
  await expect(page).toHaveURL(/\/faq\?origin=study$/);
  await page.goto("/register?ref=Q8W3Y7AR");
  await expect(page.getByText("Undangan dari Rina")).toBeVisible();
  await expect(page.getByText(/buka TO 2 gratis.*55 soal terjawab/)).toBeVisible();
  await page.getByLabel("Nama lengkap").fill("Nina Contoh");
  await page.getByLabel("Email", { exact: true }).fill("nina@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Sample12345");
  await page.getByRole("button", { name: "Daftar gratis" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(registration.referral_code).toBe(code);
  expect(registration.device_id).toMatch(/^[a-f0-9-]{36}$/i);
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "tocpns_ref")).toBe(false);
});

test("referral access works on a phone across account, results and catalogue", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { shares } = await setup(page, true);
  await page.goto("/referral");
  await expect(page.getByText("1 teman aktif", { exact: true })).toBeVisible();
  await expect(page.getByText("Terbuka", { exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Salin link" }).click();
  await expect(page.getByRole("status")).toHaveText("Link disalin.");
  await expect.poll(() => shares).toContain("copy");
  await expect(page.getByRole("link", { name: "Bagikan ke WhatsApp" })).toHaveAttribute("href", /wa\.me.*K7M9P2XR/);
  await expect(page.getByRole("link", { name: "Bagikan ke Telegram" })).toHaveAttribute("href", /t\.me\/share\/url.*K7M9P2XR/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto(`/session/${session}/result`);
  await page.getByRole("link", { name: "Kerjakan TO 2" }).click();
  await expect(page).toHaveURL(new RegExp(second));
  await expect(page.getByRole("button", { name: "Mulai ujian" })).toBeVisible();
  await page.goto(`/catalog/${third}`);
  await expect(page.getByRole("link", { name: "Cara buka gratis" })).toBeVisible();
  await page.goto(`/catalog/${fourth}`);
  await expect(page.getByRole("link", { name: "Lihat Paket Pro" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cara buka gratis" })).toHaveCount(0);
});

test("a Pro participant sees earned extension days and the annual cap", async ({ page }) => {
  await setup(page, true, true);
  await page.goto("/referral");
  await expect(page.getByRole("heading", { name: "Bonus masa aktif Pro" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "30");
  await expect(page.getByRole("progressbar")).toHaveAttribute("max", "90");
  await expect(page.getByText("2 dari 3 teman aktif untuk bonus 30 hari berikutnya.")).toBeVisible();
});

test("paused invitations keep prior unlocks and do not offer a new share", async ({ page }) => {
  await setup(page, true, false, false);
  await page.goto("/referral");
  await expect(page.getByRole("heading", { name: "Undangan baru sedang dijeda" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Salin link" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bagikan ke WhatsApp" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bagikan ke Telegram" })).toHaveCount(0);
  await expect(page.getByText("Terbuka", { exact: true })).toBeVisible();
});
