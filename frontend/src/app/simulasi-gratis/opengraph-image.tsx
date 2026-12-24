import { createOgCard } from "@/lib/og-card";

export const alt =
  "Mini Tryout CAT SKD CPNS 2026 gratis tanpa login — 15 soal TWK, TIU, TKP dalam 15 menit";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function SimulasiGratisOpenGraphImage() {
  return createOgCard({
    badge: "Simulasi CAT Gratis · Tanpa Login",
    headline: "Mini Tryout SKD CPNS 2026.",
    accentLine: "15 Soal HOTS dalam 15 Menit.",
    subtitle:
      "Latihan instan 5 TWK, 5 TIU, dan 5 TKP bergaya CAT BKN lengkap dengan proyeksi skor KepmenPANRB 674/2026 serta pembahasan 5 opsi.",
    pills: ["Tanpa Daftar", "Proyeksi 110 Soal", "Pembahasan Lengkap"],
  });
}
