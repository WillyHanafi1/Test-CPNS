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
- [Mini Tryout CAT 15 Soal Tanpa Login](https://tocpns.my.id/simulasi-gratis): Simulasi langsung di browser (5 TWK, 5 TIU, 5 TKP, 15 menit) tanpa perlu daftar akun, lengkap dengan proyeksi ambang batas 2026 dan pembahasan per opsi.
- [Katalog Paket Soal](https://tocpns.my.id/catalog): Daftar paket simulasi CAT SKD CPNS gratis dan Pro lengkap dengan jumlah soal dan durasi.
- [TOCPNS Pro](https://tocpns.my.id/catalog/upgrade): Detail keanggotaan Pro sekali bayar 365 hari via DOKU (QRIS & Virtual Account).

## Panduan Resmi, Latihan Tanpa Login & Riset SKD CPNS 2026
- [Tips CPNS — 10 Strategi Lulus SKD CAT BKN](https://tocpns.my.id/tips): Latihan per submateri, evaluasi kesalahan dan contoh pembagian waktu simulasi SKD.
- [Passing Grade SKD CPNS 2026 (KepmenPANRB 674/2026)](https://tocpns.my.id/panduan/passing-grade-cpns-2026): Tabel lengkap nilai ambang batas jalur umum (TWK 65, TIU 80, TKP 166) dan kebutuhan khusus (Cumlaude, Diaspora, Disabilitas, Putra/Putri Papua, Olahragawan Berprestasi) serta ketentuan penggunaan nilai SKD 2024.
- [Kalkulator Passing Grade SKD CPNS 2026](https://tocpns.my.id/alat/kalkulator-passing-grade-cpns): Alat gratis tanpa login untuk menghitung skor TWK/TIU/TKP, mengecek kelulusan nilai ambang batas pada 6 jalur resmi, dan memeriksa 5 syarat penggunaan nilai SKD 2024.
- [Skor Aman SKD CPNS (Analisis Data Resmi 3x Formasi)](https://tocpns.my.id/panduan/skor-aman-skd-cpns): Riset data agregat resmi SKD (27.419 peserta hadir) mengenai jarak antara ambang batas 311 dengan skor kompetitif tembus SKB 3x formasi.
- [Kisi-Kisi Materi SKD CPNS 2026 (TWK, TIU, TKP)](https://tocpns.my.id/panduan/kisi-kisi-skd-twk-tiu-tkp): Rincian resmi 30 soal TWK, 35 soal TIU (verbal, numerik, figural), dan 45 soal TKP sesuai Lampiran I KepmenPANRB 674/2026.
- [Bank Soal & Drill PDF SKD CPNS Gratis](https://tocpns.my.id/panduan/bank-soal-pdf): Kumpulan 14 PDF gratis (panduan cara cepat + drill soal TWK, TIU, TKP & pembahasan lengkap) yang dapat diunduh langsung.
- [Cara Cepat TWK CPNS](https://tocpns.my.id/panduan/cara-cepat-twk): PDF gratis 12 bab, contoh pembeda opsi, pasal kunci, evaluasi argumen dan 60 soal dengan pembahasan.
- [Latihan TWK per Submateri](https://tocpns.my.id/panduan/latihan-twk): Enam sesi mandiri tanpa login (60 soal), alasan setiap opsi dan pengulangan soal salah atau ragu.
- [Cara Cepat TIU CPNS](https://tocpns.my.id/panduan/cara-cepat-tiu): Rangkuman PDF gratis dengan cara cepat dan latihan verbal, numerik, dan figural.
- [Latihan TIU per Submateri](https://tocpns.my.id/panduan/latihan-tiu): Tujuh sesi mandiri tanpa login (40 soal) meliputi lima sesi inti dan dua pengayaan tentang kecukupan data serta optimasi belanja.
- [Cara Cepat TKP CPNS](https://tocpns.my.id/panduan/cara-cepat-tkp): Rangkuman PDF gratis kompas Skor 5 vs Skor 4, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP.
- [Latihan TKP 6 Domain](https://tocpns.my.id/panduan/latihan-tkp): Enam sesi studi kasus tanpa login (30 soal) dengan bobot skor 5 hingga 1 dan pembahasan pembeda opsi.
- [Cara Cepat Deret Angka TIU CPNS](https://tocpns.my.id/panduan/deret-angka-tiu-cpns): Metode 4-lapis (selisih langsung, bertingkat, larik, kombinasi) plus aturan Hard-Cap dan 6 contoh soal terverifikasi.
- [Rumus Cepat Soal Pekerja & Perbandingan Berbalik Nilai TIU](https://tocpns.my.id/panduan/soal-perbandingan-pekerja-tiu): Bedah 6 varian soal pekerja (terhenti, 3 variabel, laju gabungan, pipa isi-kuras, dan pembulatan ke atas) beserta 6 contoh soal.
- [Pasal Kunci UUD 1945 TWK & Anti-Jebakan KECUALI](https://tocpns.my.id/panduan/pasal-uud-1945-twk-cpns): Rangkuman pasal sering keluar Amandemen I-IV, pasangan pasal rawan tertukar (Grasi vs Amnesti, MA vs MK), protokol KECUALI, dan 5 contoh HOTS.
- [Cara Bedakan Skor 5 vs 4 & Hindari Jebakan Skor 1 TKP](https://tocpns.my.id/panduan/jebakan-skor-1-tkp-cpns): Kompas A-S-S-P, tabel 6 domain resmi TKP, aturan dilema ganda, dan 5 studi kasus berperingkat Skor 5 hingga 1.

## Data Formasi SSCASN & Kisi-Kisi SKB
- [Direktori Formasi & Keketatan 50 Instansi CPNS](https://tocpns.my.id/formasi): Agregasi data resmi SSCASN (kuota, jumlah pelamar MS, rasio keketatan, dan rentang gaji) pada 50 instansi terbesar.
- [Kisi-Kisi SKB & Keketatan 50 Jabatan Populer](https://tocpns.my.id/kisi-kisi-skb): Peta kuota, rasio persaingan, instansi pembuka, dan rujukan materi SKB CAT BKN pada 50 jabatan populer.

## Bantuan & Legal
- [Tentang TOCPNS](https://tocpns.my.id/tentang): Profil independen, standar kurasi editorial soal SKD, dan daftar rujukan regulasi resmi.
- [FAQ & Panduan](https://tocpns.my.id/faq): Pertanyaan umum penggunaan simulasi, verifikasi transaksi, dan akun.
- [Kontak & Bantuan](https://tocpns.my.id/support): Kanal WhatsApp dan email resmi admin TOCPNS.
${donationLink}- [Ketentuan Layanan](https://tocpns.my.id/terms) dan [Kebijakan Privasi](https://tocpns.my.id/privacy).
`, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
