# Uji gangguan dan beban ujian

Jalankan dari akar repositori dengan Python 3 dan Docker Compose v2. Setiap eksekusi membuat proyek Compose sementara di jaringan internal, membuat data sintetis, memuat skema awal, lalu menjalankan migrasi Alembic sampai `head`. Skrip tidak menerima alamat server atau token peserta. Jalankan satu proyek verifikasi pada satu waktu karena alamat jaringan di `infra/verification/compose.yml` tetap.

```powershell
python infra/verification/run_exam_scenarios.py --suite all --users 50 --concurrency 25
python infra/verification/run_exam_scenarios.py --suite faults
python infra/verification/run_exam_scenarios.py --suite cases
python infra/verification/run_exam_scenarios.py --suite load --users 1000 --concurrency 100
```

Secara bawaan skrip membangun image dari `backend/Dockerfile`. Opsi `--local-base` memakai dependensi dalam image lokal `tocpns-dev-backend:latest` dan menyalin kode backend saat ini. Gunakan opsi itu hanya bila versi dependensi cocok. Image, container, jaringan dan volume sementara dibersihkan di akhir eksekusi.

## Yang diperiksa

| Mode | Kondisi | Hasil yang diwajibkan |
| --- | --- | --- |
| `faults` | Worker belum hidup, pengumpulan dua kali, sinkronisasi akhir saat penilaian tertunda | Hanya satu pekerjaan penilaian, riwayat akhir diterima |
| `faults` | API dimulai ulang setelah jawaban tersimpan | Sesi, jawaban dan pekerjaan tertunda tetap ada di PostgreSQL |
| `faults` | Redis dimatikan lalu dibuat ulang dengan antrean kosong | Liveness tetap 200, readiness dan permintaan yang membutuhkan Redis mendapat 503. Rekonsiliasi memulihkan pekerjaan dan nilai |
| `cases` | Mulai bersamaan, delapan pengulangan autosave, dua perubahan pada revisi yang sama, ID operasi dipakai untuk pilihan berbeda | Satu sesi, satu pemenang revisi, perubahan yang bertentangan ditolak |
| `cases` | Pengambilalihan tab, percobaan lintas akun, opsi dari soal lain | Tab lama tidak dapat mengubah jawaban. Akun lain tidak dapat membaca atau mengumpulkan sesi |
| `cases` | Pengiriman ulang dengan tambahan interval, waktu tumpang-tindih, urutan terlewat atau riwayat berbeda | Hanya interval baru yang konsisten diterima untuk satu aliran. Laporan dengan beberapa aliran tetap parsial |
| `cases` | Laporan dibaca sebelum kiriman terakhir, lalu dibaca paralel sesudahnya | Ringkasan dan baris soal diperbarui, hasil konsisten dan tidak ganda |
| `cases` | Format rusak, lebih dari 512 interval per kiriman, 48 KiB, 4.096 interval per sesi atau 15 kiriman per menit | Aktivitas ditolak sesuai batas. Autosave dan nilai TKP tetap benar |
| `cases` | Tenggat sebelum dan sesudah masa 10 menit, penutupan otomatis dan manual bersamaan | Jawaban terlambat ditolak, laporan tanpa kunjungan peserta tetap diproses |
| `cases` | Semua 110 soal dijawab optimal, autosave bersamaan dengan pengumpulan di tujuh sesi lain | Nilai maksimum 550. Saat terjadi balapan, hanya jawaban yang diterima server yang dinilai |
| `load` | Gelombang mulai, simpan, ubah, catat aktivitas, lanjutkan, kumpulkan dan buka laporan | Setiap peserta punya sesi berbeda, dua jawaban akhir, satu pekerjaan selesai dan riwayat poin yang tepat |
| `load` | Pembanding peserta dengan cache kosong dan terisi | Pengguna sendiri dikecualikan. Waktu disembunyikan untuk sampel di bawah 20 peserta lain |

`all` menjalankan ketiga mode secara berurutan. Jumlah akun untuk pengujian pembanding ikut mencakup sesi yang selesai pada dua mode awal. Untuk menguji batas privasi tanpa sesi tambahan, jalankan `load` dengan 20 lalu 21 peserta.

## Membaca hasil

- `--users` adalah jumlah sesi pada gelombang beban. `--concurrency` membatasi jumlah peserta yang mengirim permintaan bersamaan. Tiap gelombang selesai sebelum gelombang berikutnya dimulai.
- `WAVE` melaporkan waktu gelombang dan jumlah kegagalan. Skrip berhenti dengan kode kesalahan jika respons, isi jawaban, jumlah baris, skor atau laporan berbeda dari ekspektasi. Respons 4xx dan 503 memang diharapkan pada kasus penolakan tertentu.
- `p50_ms`, `p95_ms` dan `p99_ms` mengukur latensi dari klien HTTP dalam milidetik. `over_client_timeout` menghitung operasi yang durasinya mencapai 5 detik untuk aktivitas atau 15 detik untuk permintaan lain. Waktu ini termasuk percobaan ulang.
- `transport retries` menunjukkan gangguan koneksi atau timeout yang memerlukan pengulangan. Klien uji mengizinkan satu pengulangan setelah 250 ms untuk operasi aman dengan isi identik. Pengiriman ulang terencana untuk menyimulasikan konfirmasi yang hilang dihitung sebagai permintaan terpisah.
- `PASS scores verified` mengukur sisa waktu hingga semua nilai dan status pekerjaan terverifikasi setelah gelombang pengumpulan terakhir. Durasi menunggu hasil tiap peserta bisa berbeda.
- Skrip menggunakan satu proses API dan satu worker penilaian. Ia memanggil fungsi rekonsiliasi dan pembuatan laporan secara langsung agar pengujian terulang tanpa menunggu jadwal Beat. Pengukuran tidak mencakup jaringan internet, TLS, reverse proxy, beban layanan lain di server, atau sesi nyata berdurasi 100 menit.

## Hasil lokal 17 Desember 2026

Kedua pengukuran memakai `--local-base` dengan PostgreSQL 16, Redis 7, satu proses Uvicorn dan satu worker Celery. Batas memori masing-masing layanan adalah 256, 128, 512 dan 384 MiB. Klien mengirim token akun sintetis langsung ke API. Pengujian lain juga berjalan pada mesin yang sama, sehingga angka ini hanya menggambarkan dua eksekusi tersebut.

| Sesi beban | Permintaan paralel maksimum | HTTP 200 di fase beban | p95 mulai | p95 autosave | p95 aktivitas | p95 kumpulkan | Sisa waktu verifikasi nilai |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.000 | 100 | 9.202 | 3,34 dtk | 1,53 dtk | 1,60 dtk | 1,99 dtk | 38,82 dtk |
| 250 | 200 | 2.302 | 3,15 dtk | 2,89 dtk | 3,18 dtk | 4,44 dtk | 8,16 dtk |

Kedua fase beban selesai tanpa pengulangan akibat gangguan koneksi atau timeout. Skrip memeriksa 2.500 baris jawaban akhir dan 1.250 nilai. Setiap sesi beban membuka paket 110 soal, menjawab dua soal, lalu merevisi satu jawaban. Pengisian lengkap 110 soal diuji tersendiri di mode `cases`. Untuk memperkirakan kapasitas produksi, ukur pula waktu antrean penilaian dengan ukuran paket, jumlah worker, lalu lintas dan jalur jaringan yang sesuai server tujuan.

## Pengujian pelengkap

`backend/tests/test_exam_activity.py` menghasilkan 1.000 riwayat dengan seed 0–999. Perhitungan pembanding memeriksa durasi, perpindahan soal, pilihan berulang, jeda, jawaban yang gagal tersimpan, serta perubahan poin. Seed yang gagal ditampilkan saat asersi gagal.

`frontend/tests/exam-store.test.mts` mengatur urutan respons jaringan untuk menguji konflik revisi, pergantian akun dan konfirmasi rusak. `frontend/e2e/exam.spec.ts` dan `frontend/e2e/activity.spec.ts` memakai Chromium dengan respons API simulasi untuk menguji pemulihan sesudah muat ulang, konflik tab, gangguan aktivitas dan pengumpulan saat koneksi kembali.
