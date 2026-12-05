import { createOgCard } from "@/lib/og-card";

export const alt =
  "Cara Cepat TIU CPNS 2026 — Rangkuman PDF Gratis Verbal, Numerik, dan Figural";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TiuGuideOpenGraphImage() {
  return createOgCard({
    badge: "Panduan PDF Gratis · TIU 2026",
    headline: "Cara Cepat TIU CPNS.",
    accentLine: "15 Bab · Rumus & Diagram Lengkap.",
    subtitle:
      "Rangkuman pola cepat verbal (silogisme, induktif, analitis), numerik (berhitung, deret, perbandingan, soal cerita), dan figural (serial, analogi, matriks).",
    pills: ["PDF Gratis", "15 Bab Cepat", "Verbal · Numerik · Figural"],
  });
}
