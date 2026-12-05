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
- [Tips CPNS — 10 Strategi Lulus SKD CAT BKN](https://tocpns.my.id/tips): Strategi latihan 1 tryout sehari, urutan TKP → TWK → TIU, dan aturan 54 detik per soal.
- [Passing Grade SKD CPNS 2026 (KepmenPANRB 674/2026)](https://tocpns.my.id/panduan/passing-grade-cpns-2026): Tabel lengkap nilai ambang batas jalur umum (TWK 65, TIU 80, TKP 166) dan kebutuhan khusus (Cumlaude, Diaspora, Disabilitas, Putra/Putri Papua, Olahragawan Berprestasi) serta ketentuan penggunaan nilai SKD 2024.
- [Kisi-Kisi Materi SKD CPNS 2026 (TWK, TIU, TKP)](https://tocpns.my.id/panduan/kisi-kisi-skd-twk-tiu-tkp): Rincian resmi 30 soal TWK, 35 soal TIU (verbal, numerik, figural), dan 45 soal TKP sesuai Lampiran I KepmenPANRB 674/2026.
- [Cara Cepat TIU CPNS](https://tocpns.my.id/panduan/cara-cepat-tiu): Panduan PDF gratis. Pelajari pola soal dan contoh baru untuk 10 submateri TIU berdasarkan 21 paket TOCPNS.

## Bantuan & Legal
- [FAQ & Panduan](https://tocpns.my.id/faq): Pertanyaan umum penggunaan simulasi, verifikasi transaksi, dan akun.
- [Kontak & Bantuan](https://tocpns.my.id/support): Kanal WhatsApp dan email resmi admin TOCPNS.
${donationLink}- [Ketentuan Layanan](https://tocpns.my.id/terms) dan [Kebijakan Privasi](https://tocpns.my.id/privacy).
`, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
