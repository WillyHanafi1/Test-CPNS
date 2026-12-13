import { createOgCard } from "@/lib/og-card";

export const alt =
  "Cara Cepat TWK CPNS 2026 — Panduan PDF Gratis Penalaran HOTS, 4 Konsensus & Bahasa Indonesia";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TwkGuideOpenGraphImage() {
  return createOgCard({
    badge: "Panduan PDF Gratis · TWK 2026",
    headline: "Cara Cepat TWK CPNS.",
    accentLine: "12 Bab · 60 Soal Latihan.",
    subtitle:
      "Bedakan pilihan yang hampir sama, kenali batas kewenangan lembaga negara dan uji kekuatan bukti dalam bacaan.",
    pills: ["PDF Gratis", "6 Sesi Latihan", "KepmenPANRB 674/2026"],
  });
}
