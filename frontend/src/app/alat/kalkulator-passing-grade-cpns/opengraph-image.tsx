import { createOgCard } from "@/lib/og-card";

export const alt =
  "Kalkulator Passing Grade SKD CPNS 2026 resmi sesuai KepmenPANRB 674/2026";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function CalculatorOpenGraphImage() {
  return createOgCard({
    badge: "Alat Gratis · KepmenPANRB 674/2026",
    headline: "Kalkulator Passing Grade CPNS 2026.",
    accentLine: "Cek TWK, TIU, TKP & Syarat SKD 2024.",
    subtitle:
      "Simulasikan skor SKD secara instan untuk jalur Umum, Cum Laude, Diaspora, Disabilitas, Putra/Putri Papua, dan Olahragawan Berprestasi.",
    pills: ["Gratis Tanpa Login", "6 Jalur Resmi", "Cek Nilai SKD 2024"],
  });
}
