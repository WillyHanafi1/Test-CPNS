import { createOgCard } from "@/lib/og-card";

export const alt =
  "TOCPNS — Simulasi CAT SKD CPNS 2026 (TWK, TIU, TKP) dengan soal HOTS dan pembahasan lengkap";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createOgCard({
    badge: "KepmenPANRB 674/2026",
    headline: "Simulasi CAT SKD CPNS.",
    accentLine: "Latihan terarah, langkah lebih yakin.",
    subtitle:
      "Latihan 110 soal penalaran (HOTS) TWK, TIU, dan TKP dalam 100 menit lengkap dengan skor ambang batas dan pembahasan per soal.",
    pills: ["110 Soal · 100 Menit", "TWK · TIU · TKP", "Pembahasan Lengkap"],
  });
}
