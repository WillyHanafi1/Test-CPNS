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
    accentLine: "10 Bab · Bedah Kasus HOTS & EYD V.",
    subtitle:
      "Matriks pembeda Nasionalisme, Integritas, Bela Negara, dan 4 Konsensus Kebangsaan, pasal kunci UUD 1945, serta trik cepat Bahasa Indonesia.",
    pills: ["PDF Gratis", "10 Bab Cepat", "KepmenPANRB 674/2026"],
  });
}
