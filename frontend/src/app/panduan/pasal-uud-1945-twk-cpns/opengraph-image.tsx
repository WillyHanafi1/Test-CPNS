import { createOgCard } from "@/lib/og-card";

export const alt =
  "Rangkuman Pasal Kunci UUD 1945 TWK CPNS 2026 dan Strategi Anti-Jebakan Soal KECUALI";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function PasalUud1945TwkOpenGraphImage() {
  return createOgCard({
    badge: "Panduan TWK HOTS 2026",
    headline: "Pasal Kunci UUD 1945 TWK CPNS.",
    accentLine: "Peta Amandemen I–IV & Anti-Jebakan.",
    subtitle:
      "Ringkasan terverifikasi pasal yang paling sering keluar di TWK CPNS 2026, pasangan pasal yang sering ditukar, protokol soal KECUALI, dan 5 contoh HOTS.",
    pills: [
      "Pasal 1–34 UUD 1945",
      "MA vs MK & Grasi vs Amnesti",
      "Anti-Jebakan KECUALI",
      "5 Contoh HOTS",
    ],
  });
}
