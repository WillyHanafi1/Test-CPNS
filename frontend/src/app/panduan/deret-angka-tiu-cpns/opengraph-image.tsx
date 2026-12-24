import { createOgCard } from "@/lib/og-card";

export const alt =
  "Cara Cepat Deret Angka TIU CPNS 2026: Metode 4-Lapis, Pola Bertingkat & Larik, dan 6 Contoh HOTS";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function DeretAngkaTiuOpenGraphImage() {
  return createOgCard({
    badge: "Panduan TIU · Numerik",
    headline: "Deret Angka TIU CPNS 2026.",
    accentLine: "Metode 4-Lapis · Deteksi 15 Detik.",
    subtitle:
      "Kuasai pola selisih langsung, bertingkat Δ²–Δ³, 2–3 larik selang-seling, kombinasi ×a ± b, Fibonacci, dan kubik dengan 6 contoh HOTS terverifikasi.",
    pills: ["Metode 4-Lapis", "2–3 Larik", "Hard-Cap 60–90 dtk", "6 Contoh HOTS"],
  });
}
