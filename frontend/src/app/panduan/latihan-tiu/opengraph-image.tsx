import { createOgCard } from "@/lib/og-card";

export const alt =
  "Latihan TIU CPNS 2026 per Submateri — 30 Soal HOTS Gratis Tanpa Login";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TiuPracticeOpenGraphImage() {
  return createOgCard({
    badge: "Latihan Interaktif · TIU 2026",
    headline: "Latihan TIU per Submateri.",
    accentLine: "30 Soal HOTS · Rumus Cepat.",
    subtitle:
      "Uji silogisme, penalaran analitis, berhitung pecahan, deret angka, dan perbandingan pekerja tanpa login dengan pembahasan jebakan langsung.",
    pills: ["Tanpa Login", "5 Submateri Inti", "Ulangi Salah & Ragu"],
  });
}
