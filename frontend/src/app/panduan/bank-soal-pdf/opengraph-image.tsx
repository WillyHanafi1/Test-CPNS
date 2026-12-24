import { createOgCard } from "@/lib/og-card";

export const alt =
  "Perpustakaan 14 PDF Bank Soal, Drill Polos, dan Modul Cara Cepat SKD CPNS 2026 Gratis";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function BankSoalPdfOpenGraphImage() {
  return createOgCard({
    badge: "14 PDF Gratis + Pembahasan",
    headline: "Bank Soal & Drill SKD CPNS 2026.",
    accentLine: "TWK, TIU & TKP Siap Unduh.",
    subtitle:
      "Perpustakaan 14 berkas PDF terverifikasi: panduan cara cepat, bank soal TIU 50 soal, drill cerita 8 kategori, atlas visual TWK, dan paket drill polos.",
    pills: ["14 Modul PDF", "207+ Butir Drill", "Pembahasan Lengkap", "Tanpa Login"],
  });
}
