import { createOgCard } from "@/lib/og-card";

export const alt =
  "Cara Cepat TKP CPNS 2026 — Panduan PDF Gratis Strategi Skor 5 vs Skor 4";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TkpGuideOpenGraphImage() {
  return createOgCard({
    badge: "Panduan PDF Gratis · TKP 2026",
    headline: "Cara Cepat TKP CPNS.",
    accentLine: "9 Bab · Kompas Skor 5 vs Skor 4.",
    subtitle:
      "Tangga keputusan 5 level ASN, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP sesuai KepmenPANRB 674/2026.",
    pills: ["PDF Gratis", "9 Bab Cepat", "Target Skor ≥ 190"],
  });
}
