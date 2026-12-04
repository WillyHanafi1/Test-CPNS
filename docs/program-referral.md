# Akses tryout dan program Undang teman

| Peserta | Akses yang diperoleh |
| --- | --- |
| Semua peserta | TO 1 gratis sejak daftar. |
| Peserta yang mendaftar lewat tautan undangan | TO 2 setelah menyelesaikan TO 1 dengan syarat aktivasi. |
| Pengajak dengan 1 teman aktif | TO 2. |
| Pengajak dengan 2 teman aktif secara total | TO 3. Teman harus mendaftar melalui tautan pengajak itu sendiri. |
| Pelanggan Pro | Seluruh 21 paket dengan harga Rp50.000 untuk 365 hari. |

Aktivasi dihitung saat hasil TO 1 resmi selesai diproses, dengan sedikitnya 55 soal berbeda dijawab dan durasi sedikitnya 10 menit. Jawaban boleh salah. Mengulang TO 1 bisa memenuhi syarat yang sebelumnya terlewat. Setiap teman hanya dihitung sekali. Sesi lama dapat dilanjutkan dan riwayat hasil tetap bisa dibaca. Percobaan baru mengikuti akses akun saat itu.

Status Pro pengajak dicatat ketika temannya mendaftar. Setiap tiga aktivasi dari kelompok ini menambah 30 hari, dengan batas 90 hari per tahun kalender WIB. Masa aktif yang masih tersisa ikut dipertahankan. Peserta dapat melihat progres di halaman Undang teman. Admin dapat melihat tingkat berbagi, tingkat aktivasi, K-factor dan konversi ke Pro di halaman analitik.

## Menampilkan atau menyembunyikan donasi

Di produksi, atur `DONATIONS_ENABLED=false` di `.production.env` untuk menyembunyikan donasi. Untuk menampilkannya kembali, ubah nilainya ke `true`. Terapkan dengan image rilis yang sedang digunakan.

```sh
bash scripts/ops/compose.sh up -d --no-build --force-recreate backend worker frontend
```

Periksa `/site-features` untuk melihat nilai yang dibaca frontend. Saat dimatikan, menu dan ajakan donasi hilang, `/donasi` mengarahkan pengunjung ke `/catalog/upgrade`, dan API donasi publik mengembalikan HTTP 410. Riwayat transaksi dan notifikasi pembayaran yang sudah dibuat tetap diproses.
