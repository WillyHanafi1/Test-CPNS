import type { PackageInfo } from "./api";

const invitationKey = "tocpns_ref";
const deviceKey = "tocpns_ref_device";
const updatedEvent = "tocpns-invitation";
const day = 86_400;

export const invitationTitle = "Referral";
export const tryoutBonusRequirement = "Syaratnya minimal 55 soal terjawab dan 10 menit pengerjaan.";
export const proInvitationReward = "Dapat 30 hari tambahan untuk setiap 3 teman aktif yang daftar saat kamu masih Pro. Batas bonusnya 90 hari per tahun kalender (WIB).";

export function normalizeInvitation(value: string | null) {
  const code = (value ?? "").trim().toUpperCase();
  return /^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/.test(code) ? code : "";
}

function cookie(key: string) {
  return document.cookie.split("; ").find((part) => part.startsWith(key + "="))?.slice(key.length + 1) ?? "";
}

function setCookie(key: string, value: string, seconds: number) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${key}=${value}; Path=/; Max-Age=${seconds}; SameSite=Lax${secure}`;
}

export function currentInvitation() {
  return normalizeInvitation(cookie(invitationKey));
}

export function captureInvitation(value: string | null) {
  const code = normalizeInvitation(value);
  if (code && !currentInvitation()) {
    setCookie(invitationKey, code, 14 * day);
    window.dispatchEvent(new Event(updatedEvent));
  }
  return currentInvitation();
}

export function forgetInvitation() {
  if (currentInvitation()) {
    setCookie(invitationKey, "", 0);
    window.dispatchEvent(new Event(updatedEvent));
  }
}

export function subscribeInvitation(callback: () => void) {
  window.addEventListener(updatedEvent, callback);
  window.addEventListener("focus", callback);
  return () => {
    window.removeEventListener(updatedEvent, callback);
    window.removeEventListener("focus", callback);
  };
}

export function referralDevice() {
  const saved = cookie(deviceKey);
  if (/^[0-9a-f-]{36}$/i.test(saved)) return saved;
  // getRandomValues also works on development devices served over local HTTP.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const generated = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  setCookie(deviceKey, generated, 365 * day);
  return generated;
}

export function signupReferral() {
  const code = captureInvitation(new URLSearchParams(location.search).get("ref"));
  return { device_id: referralDevice(), ...(code ? { referral_code: code } : {}) };
}

export interface ReferralSummary {
  enabled: boolean;
  code: string;
  share_url: string;
  qualified_count: number;
  pending_count: number;
  friends: { name: string; status: "pending" | "qualified" | "rejected"; created_at?: string }[];
  unlocked_package_ids: string[];
  base_package_id: string | null;
  bonus_package_id: string | null;
  third_package_id: string | null;
  incoming_status?: "pending" | "qualified" | "rejected" | null;
  qualification_session_id: string | null;
  qualified_pro_count_this_year: number;
  qualified_pro_count_total: number;
  pro_bonus_days_this_year: number;
  is_pro: boolean;
  thresholds: [number, number];
}

export function packageAccessLabel(pack: PackageInfo, isPro = false) {
  if (pack.access_source === "referral_unlock") return "Terbuka lewat undangan";
  if (!pack.is_premium) return "Gratis";
  if (pack.access_source === "pro" || isPro) return "Termasuk Pro";
  return pack.referral_unlockable ? "Lewat undangan atau Pro" : "Paket Pro";
}
