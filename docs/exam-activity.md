# Analisis pengerjaan ujian

Lihat [uji gangguan dan beban ujian](exam-scenarios.md) untuk menjalankan simulasi lokal dan membaca metriknya.

Sesi simulasi dengan revisi paket yang tetap memakai format versi 1. Pratinjau dan sesi lama tanpa waktu mulai tetap memakai alur ujian biasa. Laporan tersedia untuk pemilik sesi setelah statusnya `finished`. Data dari browser merupakan estimasi untuk belajar dan tidak menentukan nilai, peringkat, atau kelulusan.

## Pencatatan dan sinkronisasi

- `ActivityRecorder` mengamati perubahan pilihan, tanda ragu, dan navigasi di luar state React. Waktu mengikuti `performance.now()` dan sisa waktu dari server. Waktu membaca saat soal terlihat tetap dihitung. Tab tersembunyi, daftar soal yang menutupi soal, dialog konfirmasi, konflik penulis, dan waktu sesudah tenggat dikecualikan. Countdown resmi berjalan terus.
- Setiap interval berbentuk `[mulai_ms, selesai_ms, nomor_soal, aksi]`. Kedua waktu relatif terhadap awal sesi. Aksi pada akhir interval berupa `view`, huruf A–E, `flag`, atau `clear`. Sampel setiap 15 detik membatasi kehilangan durasi jika halaman berhenti tiba-tiba. Interval berurutan pada nomor yang sama digabung sebagai satu kunjungan.
- Penulisan ke `sessionStorage` dijadwalkan terpisah dan dipisahkan menurut akun dan sesi. Sinkronisasi rutin setiap 60–90 detik memakai prioritas rendah saat antrean autosave kosong. Tidak ada request per klik. Penilaian tidak menunggu aktivitas. Halaman hasil atau pembahasan mengirim sisa catatan sebelum mengambil laporan secara terpisah.
- `POST /api/v1/exam/session/{id}/activity` menerima hingga 512 interval dan 48 KiB per request, 4.096 interval per sesi. Klien mengirim versi, identitas dan epoch penulis, UUID aliran, jumlah interval yang sudah dikonfirmasi (`offset`), interval baru, dan penanda akhir. Server menerima hanya bagian baru dari pengiriman ulang. Pengiriman akhir ditutup setelah konfirmasi atau 10 menit setelah waktu pengumpulan atau tenggat yang paling awal.
- Menutup tab, berganti perangkat, gagal sinkronisasi, atau mencapai batas catatan dapat mengakibatkan laporan parsial. Jika belum ada data, halaman hasil dan pembahasan tetap dapat dipakai.

## Penyimpanan dan pembaruan laporan

`exam_session_analytics` menyimpan urutan interval, posisi sinkronisasi per aliran, waktu pembuatan laporan dan ringkasan sesi. `GET /api/v1/exam/session/{id}/analysis` membaca ringkasan tersimpan tanpa mengunci baris atau mengambil log mentah. Saat perlu menghitung ulang, layanan mengunci baris analisis dan memuat ulang data terbaru. Kiriman akhir yang terlambat membatalkan ringkasan sebelumnya.

Celery Beat menjadwalkan `materialize_exam_analytics` setiap tiga menit. Pekerja memilih maksimal 50 sesi selesai yang sudah menerima kiriman akhir atau melewati masa tunggu 10 menit. Sesi yang masih dikunci dilewati untuk dicoba kembali. Kegagalan satu sesi dicatat dan pemrosesan sesi lain dilanjutkan. Membuka statistik pribadi atau halaman admin tidak memicu pemrosesan sesi tertunda.

`exam_question_analytics` menyimpan satu baris per soal yang terlihat dengan kolom terstruktur (`segment`, `topic`, `active_ms`, `visits`, `changes`, `points`, `max_points`, `delta`, `skipped`, `doubted`, `first_answer_ms`, `review_ms`, `is_complete`) serta indeks pasangan `(revision_id, question_id)` dan `(revision_id, is_complete, question_id)`.

## Evaluasi strategi dan analisis lanjutan

- **Evaluasi strategi** menggunakan data satu sesi lengkap. Perhitungan dampak bersih membandingkan pilihan pertama dengan jawaban yang dinilai. Kunjungan dan waktu revisi ditentukan dari perubahan pilihan terakhir. Satu revisi bisa terjadi saat kunjungan ulang sekaligus dalam 10 menit terakhir. Perbandingan ini tidak ditampilkan jika waktu perubahan belum tercatat. Laju pada interval penuh terakhir dibandingkan dengan rata-rata interval penuh sebelumnya.
- **Statistik pribadi** memakai maksimal 20 sesi teranalisis terbaru. Tren menampilkan 10 sesi terakhir, termasuk sesi parsial dengan penanda khusus. Kuadran, profil dan rekomendasi menggunakan sesi lengkap serta soal dengan waktu positif. Patokan waktu dan penguasaan merupakan aturan latihan. Setiap label berulang membutuhkan bukti dari setidaknya tiga sesi lengkap yang berbeda. Pemilihan paket memeriksa seluruh riwayat, termasuk sesi tanpa catatan aktivitas. Respons `/user/me/behavior-analytics` bersifat privat dan disimpan di Redis selama 60 detik.
- **Pembanding peserta** mengambil satu percobaan selesai pertama per akun pada revisi yang sama. Akun yang melihat pembahasan dikeluarkan sebelum menghitung median, tingkat perolehan poin maksimal, dan ukuran sampel. Masing-masing metrik memerlukan minimal 20 peserta lain. Jawaban kosong tetap masuk penyebut perolehan poin. Durasi hanya berasal dari catatan lengkap dengan waktu positif. Hasil utama menggunakan `include_peers=false`. Jika pembanding belum tersedia atau perhitungan melebihi tiga detik, laporan pribadi tetap dapat dibaca.
- **Analisis butir admin** memakai seluruh sesi selesai selain pratinjau pada revisi yang dipilih. Tingkat kesukaran dan distribusi opsi menggunakan jawaban resmi, termasuk soal kosong dalam penyebut. Daya pembeda memakai kelompok 27% atas dan bawah. Skor yang sama pada batas kelompok disertakan bersama. Jika kedua kelompok bertumpang tindih, daya pembeda tidak dihitung. Median waktu, laju revisi, ragu dan soal yang dilewati memakai catatan lengkap dengan durasi positif. Statistik admin dan pembanding peserta memiliki cache terpisah per revisi yang berlaku hingga lima menit.
