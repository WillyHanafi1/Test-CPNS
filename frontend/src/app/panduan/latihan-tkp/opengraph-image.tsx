import { createOgCard } from "@/lib/og-card";

export const alt =
  "Latihan TKP CPNS 2026 per Domain — 30 Skenario HOTS Skor 1–5 Tanpa Login";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TkpPracticeOpenGraphImage() {
  return createOgCard({
    badge: "Latihan Interaktif · TKP 2026",
    headline: "Latihan TKP per Domain.",
    accentLine: "30 Skenario · Skor 5 vs Skor 4.",
    subtitle:
      "Latih 6 domain resmi KepmenPANRB 674/2026 tanpa login dengan skor langsung 1–5, pembeda Skor 5 vs Skor 4, dan bedah jebakan Skor 1.",
    pills: ["Tanpa Login", "6 Domain Resmi", "Skor Langsung 1–5"],
  });
}
