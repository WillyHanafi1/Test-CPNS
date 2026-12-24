import { donationsEnabled } from "@/lib/donation-feature";

export const dynamic = "force-dynamic";

export function GET() {
  const donationLink = donationsEnabled()
    ? "- [Donasi Komunitas](https://tocpns.my.id/donasi): Dukungan sukarela untuk pemeliharaan server.\n"
    : "";
  return new Response(`# TOCPNS

> Ruang latihan simulasi CAT SKD CPNS 2026 independen (TWK, TIU, TKP) mengacu pada KepmenPANRB Nomor 674 Tahun 2026 dengan 110 soal penalaran (HOTS), durasi 100 menit, skor ambang batas, dan pembahasan lengkap per soal.

## Halaman Utama
- [Beranda](https://tocpns.my.id/): Pengenalan platform, preview ruang ujian CAT interaktif, perbandingan Paket Gratis dan Paket Pro (Rp50.000 untuk 365 hari tanpa auto-debit), dan FAQ.
- [Katalog Paket Soal](https://tocpns.my.id/catalog): Daftar paket simulasi CAT SKD CPNS gratis dan Pro lengkap dengan jumlah soal dan durasi.
- [TOCPNS Pro](https://tocpns.my.id/catalog/upgrade): Detail keanggotaan Pro sekali bayar 365 hari via DOKU (QRIS & Virtual Account).

## Panduan Resmi SKD CPNS 2026
- [Tips CPNS — 10 Strategi Lulus SKD CAT BKN](https://tocpns.my.id/tips): Latihan per submateri, evaluasi kesalahan dan contoh pembagian waktu simulasi SKD.
- [Passing Grade SKD CPNS 2026 (KepmenPANRB 674/2026)](https://tocpns.my.id/panduan/passing-grade-cpns-2026): Tabel lengkap nilai ambang batas jalur umum (TWK 65, TIU 80, TKP 166) dan kebutuhan khusus (Cumlaude, Diaspora, Disabilitas, Putra/Putri Papua, Olahragawan Berprestasi) serta ketentuan penggunaan nilai SKD 2024.
- [Kalkulator Passing Grade SKD CPNS 2026](https://tocpns.my.id/alat/kalkulator-passing-grade-cpns): Alat gratis tanpa login untuk menghitung skor TWK/TIU/TKP, mengecek kelulusan nilai ambang batas pada 6 jalur resmi, dan memeriksa 5 syarat penggunaan nilai SKD 2024.
- [Kisi-Kisi Materi SKD CPNS 2026 (TWK, TIU, TKP)](https://tocpns.my.id/panduan/kisi-kisi-skd-twk-tiu-tkp): Rincian resmi 30 soal TWK, 35 soal TIU (verbal, numerik, figural), dan 45 soal TKP sesuai Lampiran I KepmenPANRB 674/2026.
- [Cara Cepat TWK CPNS](https://tocpns.my.id/panduan/cara-cepat-twk): PDF gratis 12 bab, contoh pembeda opsi, pasal kunci, evaluasi argumen dan 60 soal dengan pembahasan.
- [Latihan TWK per submateri](https://tocpns.my.id/panduan/latihan-twk) — Enam sesi mandiri, masing-masing 10 soal, alasan setiap opsi dan pengulangan soal salah atau ragu.
- [Cara Cepat TIU CPNS](https://tocpns.my.id/panduan/cara-cepat-tiu): Rangkuman PDF gratis dengan cara cepat dan latihan verbal, numerik, dan figural.
- [Cara Cepat TKP CPNS](https://tocpns.my.id/panduan/cara-cepat-tkp): Rangkuman PDF gratis kompas Skor 5 vs Skor 4, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP.

## Bantuan & Legal
- [Tentang TOCPNS](https://tocpns.my.id/tentang): Profil independen, standar kurasi editorial soal SKD, dan daftar rujukan regulasi resmi.
- [FAQ & Panduan](https://tocpns.my.id/faq): Pertanyaan umum penggunaan simulasi, verifikasi transaksi, dan akun.
- [Kontak & Bantuan](https://tocpns.my.id/support): Kanal WhatsApp dan email resmi admin TOCPNS.
${donationLink}- [Ketentuan Layanan](https://tocpns.my.id/terms) dan [Kebijakan Privasi](https://tocpns.my.id/privacy).
`, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
