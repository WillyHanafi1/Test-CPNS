import { createOgCard } from "@/lib/og-card";

export const alt =
  "Skor Aman SKD CPNS 2026: Riset Empiris Passing Grade 311 vs Aturan 3x Formasi pada 27.419 Peserta";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function SkorAmanSkdOpenGraphImage() {
  return createOgCard({
    badge: "Riset Agregat 27.419 Peserta",
    headline: "Skor Aman SKD CPNS 2026.",
    accentLine: "Passing Grade 311 vs Kuota 3× Formasi.",
    subtitle:
      "Perbandingan empiris ambang batas 311, median lolos SKB (419), distribusi cutoff per rasio pelamar, dan daya ungkit skor TWK, TIU, TKP.",
    pills: ["Median P/L 419", "TIU 54,7% Varians", "TKP Tie-Break", "KepmenPANRB 674/2026"],
  });
}
