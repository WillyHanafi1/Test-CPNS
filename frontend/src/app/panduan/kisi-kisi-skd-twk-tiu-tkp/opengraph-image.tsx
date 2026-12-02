import { createOgCard } from "@/lib/og-card";

export const alt =
  "Kisi-Kisi Materi SKD CPNS 2026: TWK, TIU, dan TKP Lengkap sesuai KepmenPANRB 674/2026";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function KisiKisiOpenGraphImage() {
  return createOgCard({
    badge: "Kisi-Kisi SKD 2026",
    headline: "Materi TWK, TIU & TKP CPNS.",
    accentLine: "110 Soal · KepmenPANRB 674/2026.",
    subtitle:
      "Breakdown lengkap 5 sub-materi TWK, 10 subtes verbal/numerik/figural TIU termasuk penalaran induktif & matriks, serta 6 domain TKP.",
    pills: ["TWK 30 Soal", "TIU 35 Soal", "TKP 45 Soal", "Soal HOTS"],
  });
}
