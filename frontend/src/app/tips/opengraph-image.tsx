import { createOgCard } from "@/lib/og-card";

export const alt =
  "Tips CPNS 2026 — 10 Strategi Lulus SKD CAT BKN (TWK, TIU, TKP) sesuai KepmenPANRB 674/2026";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function TipsOpenGraphImage() {
  return createOgCard({
    badge: "Panduan SKD 2026",
    headline: "10 Strategi Lulus SKD CPNS.",
    accentLine: "Latihan TWK & Manajemen Waktu.",
    subtitle:
      "Panduan ringkas passing grade KepmenPANRB 674/2026 (TWK 65, TIU 80, TKP 166), latihan per submateri dan simulasi 100 menit.",
    pills: ["TWK ≥ 65", "TIU ≥ 80", "TKP ≥ 166", "100 Menit"],
  });
}
