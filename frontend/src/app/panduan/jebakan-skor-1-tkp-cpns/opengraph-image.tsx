import { createOgCard } from "@/lib/og-card";

export const alt =
  "Cara Bedakan Skor 5 dan 4 TKP CPNS 2026 serta Strategi Menghindari Jebakan Skor 1";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function JebakanSkor1TkpOpenGraphImage() {
  return createOgCard({
    badge: "Strategi TKP ≥ 190 · 2026",
    headline: "Cara Bedakan Skor 5 vs 4 TKP CPNS.",
    accentLine: "Hindari Jebakan Skor 1 (-4 Poin).",
    subtitle:
      "Kompas A-S-S-P, tabel lengkap 6 domain TKP KepmenPANRB 674/2026, aturan prioritas dilema ganda, dan 5 studi kasus HOTS lengkap peringkat 5 sampai 1.",
    pills: [
      "Kompas A-S-S-P",
      "6 Domain TKP",
      "Dilema Ganda",
      "5 Kasus HOTS (5→1)",
    ],
  });
}
