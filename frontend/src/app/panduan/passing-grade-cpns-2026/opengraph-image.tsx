import { createOgCard } from "@/lib/og-card";

export const alt =
  "Passing Grade SKD CPNS 2026 resmi sesuai KepmenPANRB Nomor 674 Tahun 2026";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function PassingGradeOpenGraphImage() {
  return createOgCard({
    badge: "KepmenPANRB 674/2026",
    headline: "Passing Grade SKD CPNS 2026.",
    accentLine: "TWK ≥ 65 · TIU ≥ 80 · TKP ≥ 166.",
    subtitle:
      "Tabel lengkap nilai ambang batas jalur umum, Cumlaude, Diaspora, Disabilitas, Putra/Putri Papua, pembobotan 110 soal, dan aturan nilai SKD 2024.",
    pills: ["Jalur Umum", "Cumlaude & Diaspora", "Disabilitas & Papua", "Maks 550"],
  });
}
