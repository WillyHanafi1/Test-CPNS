import { createOgCard } from "@/lib/og-card";

export const alt =
  "Soal Perbandingan Pekerja & Laju Kerja TIU CPNS 2026: 6 Varian Lengkap + Rumus Cepat";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function PerbandinganPekerjaOpenGraphImage() {
  return createOgCard({
    badge: "Panduan TIU · Soal Cerita",
    headline: "Perbandingan Pekerja TIU CPNS.",
    accentLine: "6 Varian · Orang-Hari, KPK & Ceil.",
    subtitle:
      "Rumus cepat berbalik nilai, proyek terhenti di tengah jalan, 3 variabel, laju gabungan 3 mesin, pipa isi-kuras, dan jebakan pembulatan ke atas.",
    pills: ["P1×H1 = P2×H2", "Proyek Terhenti", "Pipa Isi-Kuras", "Jebakan ceil()"],
  });
}
