import { createOgCard } from "@/lib/og-card";

export const alt =
  "Latihan TIU CPNS 2026 per Submateri — 40 Soal Gratis Tanpa Login";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TiuPracticeOpenGraphImage() {
  return createOgCard({
    badge: "Latihan Interaktif · TIU 2026",
    headline: "Latihan TIU per Submateri.",
    accentLine: "40 Soal · Rumus Cepat.",
    subtitle:
      "Dari silogisme dan deret angka hingga pengayaan kecukupan data dan optimasi belanja. Periksa alasan setiap pilihan.",
    pills: ["Tanpa Login", "5 Sesi Inti + 2 Pengayaan", "Ulangi Salah & Ragu"],
  });
}
