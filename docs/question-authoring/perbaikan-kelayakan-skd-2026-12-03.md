# Perbaikan kelayakan 21 paket SKD CPNS, 3 Desember 2026

**Seluruh 115 butir bertemuan sudah diperbaiki dan diterbitkan.** Perbaikan mencakup 12 temuan kritis, 76 mayor, dan 27 editorial. Telaah lintas paket menghasilkan 97 revisi tambahan. Sebanyak **212 dari 2.310 soal** berubah. Sesi baru menggunakan revisi yang baru, sedangkan sesi yang sudah dimulai tetap terikat ke revisi semula. [Laporan audit awal](audit-kelayakan-2026-12-03.md)

| Segmen | Temuan audit ditutup | Perbaikan tambahan | Total soal diubah |
| --- | ---: | ---: | ---: |
| TWK | 28 | 0 | 28 |
| TIU | 29 | 34 | 63 |
| TKP | 58 | 63 | 121 |
| **Total** | **115** | **97** | **212** |

## Apa yang berubah

- **TWK.** Pertanyaan dan pengecoh sekarang membedakan gagasan atau kewenangan yang diuji. Misalnya, P13/5 menyebut peran DPD dalam pembahasan RUU tentang pengelolaan sumber daya alam. P10/17 secara eksplisit menolak sumbangan bersyarat yang mengubah urutan penerimaan.
- **TIU.** Tiga analogi gambar mendapat aturan dan pengecoh yang membedakan jawaban. Graf P11/34 kini menggambarkan kesembilan sisi dua arah dan mendukung enam lintasan yang memenuhi syarat. Pada 34 butir tambahan, gambar pengecoh diuji terhadap bentuk, aturan, dan kunci.
- **TKP.** Stimulus, tindakan, dan alasan bobot diperiksa bersama. P19/98 membedakan pelimpahan berkas dengan dan tanpa pencatatan sesuai prosedur. P8/97 menguji pelaporan gangguan penerangan, sementara P9/101 menguji pemulihan layanan setelah undangan salah kirim. Pada 63 soal tambahan, redaksi opsi diperbaiki untuk mengurangi petunjuk gaya bahasa.

## Hasil pemeriksaan

- Semua 21 paket lulus validator `skd-2026` dan pemeriksaan aplikasi. Validator bank soal menghasilkan **0 kesalahan dan 0 peringatan**. Kunci pembahasan dicocokkan dengan opsi bernilai 5. Lima bobot dalam setiap pembahasan TKP cocok dengan bobot opsi.
- Sebanyak **4.434 ekspresi matematika** berhasil dirender. Seluruh **255 URL gambar** yang dipakai pada soal terdampak dapat diakses dan isinya cocok dengan sumber. Kelima opsi pada masing-masing dari 159 soal figural berbeda saat diperiksa sebagai citra. Pemeriksaan kemiripan teks lintas paket pada ambang proyek menghasilkan nol pasangan yang melampaui ambang.
- Sebelum publikasi, seluruh perubahan diuji dua arah untuk memastikan naskah semula dapat dipulihkan. Revisi diterbitkan dalam satu transaksi. Sesudahnya, naskah aktif dan SHA-256 seluruh paket dibaca kembali dari produksi dan dibandingkan dengan hasil yang sudah diuji. Katalog mengembalikan 21 paket siap dengan 110 soal per paket. [Katalog publik](https://tocpns.my.id/api/v1/packages?limit=100)
- Validator dan pengurutan ulang kini mengenali nomor pada teks alternatif seperti `soal nomor 19`. Pengujian mencakup 13 tes validator dan dua tes aplikasi untuk sesi serta peringkat lintas revisi.

## Ketertebakan kunci

| Uji pada bank soal | Sebelum | Sesudah |
| --- | ---: | ---: |
| TKP, menebak opsi skor 5 hanya dari kata tugas dan penghubung | 47,35% | 44,76% |
| TKP, menebak opsi skor 5 dari seluruh kosakata opsi | 73,33% | 72,59% |
| TIU figural, gambar paling mirip keempat opsi lain bertepatan dengan kunci | 102/157 | 65/157 |

Model TKP dilatih pada 20 paket dan diuji pada satu paket yang disisihkan secara bergantian. Uji figural menghitung 157 soal yang memiliki satu opsi paling dekat. Peluang memilih acak dari lima opsi adalah 20%. Petunjuk gaya dan kemiripan masih terukur. Estimasi tingkat kesulitan dan daya beda pada peserta membutuhkan data jawaban nyata.

## Bukti per paket

| Paket | Temuan audit | Tambahan | Jumlah diubah | Awal ID revisi aktif | Awal SHA-256 |
| ---: | ---: | ---: | ---: | --- | --- |
| 1 | 1 | 4 | 5 | `5920e9ab` | `63e08db1119a3274` |
| 2 | 2 | 3 | 5 | `e115ca1e` | `dfab7694c52b1193` |
| 3 | 3 | 4 | 7 | `956eec70` | `1b3a4fe92da0fece` |
| 4 | 6 | 5 | 11 | `373ee715` | `0bbf6f0e484f3553` |
| 5 | 4 | 3 | 7 | `206f088a` | `251fc4eb21a29e21` |
| 6 | 7 | 6 | 13 | `498e1427` | `83be887e755f10c1` |
| 7 | 10 | 5 | 15 | `3a13ca0c` | `ce4f4873d9180253` |
| 8 | 8 | 4 | 12 | `d4693408` | `771f9f7da8daebe3` |
| 9 | 5 | 4 | 9 | `e25c57d9` | `a5728a62198d4031` |
| 10 | 6 | 5 | 11 | `0374a9bc` | `d1b9282c9b02f0fb` |
| 11 | 5 | 6 | 11 | `eac90817` | `306a54ccc6fdd16a` |
| 12 | 8 | 5 | 13 | `44cbecad` | `e0671a9bcb3f84bf` |
| 13 | 8 | 6 | 14 | `d89f6763` | `c67716e6204c5bf5` |
| 14 | 8 | 5 | 13 | `fa0c3a98` | `2ddfaca97ef0d9a8` |
| 15 | 8 | 3 | 11 | `42538c88` | `8a442b9913de5b2f` |
| 16 | 5 | 5 | 10 | `1d35c0de` | `6e0187d5fcfe5354` |
| 17 | 11 | 6 | 17 | `c87eaee3` | `f6186267e4acb777` |
| 18 | 5 | 5 | 10 | `bc98aa84` | `7d079950f6097577` |
| 19 | 2 | 4 | 6 | `b4c9795d` | `fe7f4c70ddda3785` |
| 20 | 2 | 4 | 6 | `a25fe042` | `2ca5aa1ca1f5d334` |
| 21 | 1 | 5 | 6 | `c3ff1fc6` | `f12b7cedbb187c80` |

## Rincian sebelum dan sesudah

Unduh [arsip perbaikan terenkripsi](arsip/perbaikan-kelayakan-skd-2026-12-03.7z) dan buka `perbaikan-21-paket.html`. Setiap soal menampilkan bidang yang berubah beserta versi sebelum dan sesudah. Arsip juga mencakup catatan penelaah, perubahan yang dapat diterapkan atau dibalik, hasil pemeriksaan, gambar pengganti, dan identitas revisi produksi. Seluruh 16 berkas sudah diuji ekstrak dan dicocokkan dengan sumber.

Gunakan kata sandi audit 3 Desember yang tersimpan di `.secrets/audit-kelayakan-2026-12-03.passphrase.txt` pada ruang kerja pemilik. SHA-256 arsip adalah `d73a6c0236b2be952e0e16bfb76bff8de3201c7ed4e286d3a83e5f0cc7da16d8`.
