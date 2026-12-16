# Analisis pengerjaan ujian

Sesi simulasi dengan revisi paket yang tetap memakai format versi 1. Pratinjau dan sesi lama tanpa waktu mulai tetap memakai alur ujian biasa. Laporan tersedia untuk pemilik sesi setelah statusnya `finished`. Data dari browser merupakan estimasi untuk belajar dan tidak menentukan nilai, peringkat, atau kelulusan.

## Pencatatan dan sinkronisasi

- `ActivityRecorder` mengamati perubahan pilihan, tanda ragu, dan navigasi di luar state React. Waktu mengikuti `performance.now()` dan sisa waktu dari server. Waktu membaca saat soal terlihat tetap dihitung. Tab tersembunyi, daftar soal yang menutupi soal, dialog konfirmasi, konflik penulis, dan waktu sesudah tenggat dikecualikan. Countdown resmi berjalan terus.
- Setiap interval berbentuk `[mulai_ms, selesai_ms, nomor_soal, aksi]`. Kedua waktu relatif terhadap awal sesi. Aksi pada akhir interval berupa `view`, huruf A–E, `flag`, atau `clear`. Sampel setiap 15 detik membatasi kehilangan durasi jika halaman berhenti tiba-tiba. Interval berurutan pada nomor yang sama digabung sebagai satu kunjungan.
- Penulisan ke `sessionStorage` dijadwalkan terpisah dan dipisahkan menurut akun dan sesi. Sinkronisasi rutin setiap 60–90 detik memakai prioritas rendah saat antrean autosave kosong. Tidak ada request per klik. Penilaian tidak menunggu aktivitas. Halaman hasil atau pembahasan mengirim sisa catatan sebelum mengambil laporan secara terpisah.
- `POST /api/v1/exam/session/{id}/activity` menerima hingga 512 interval dan 48 KiB per request, 4.096 interval per sesi. Klien mengirim versi, identitas dan epoch penulis, UUID aliran, jumlah interval yang sudah dikonfirmasi (`offset`), interval baru, dan penanda akhir. Server menerima hanya bagian baru dari pengiriman ulang. Pengiriman akhir ditutup setelah konfirmasi atau 10 menit setelah waktu pengumpulan atau tenggat yang paling awal.
- Menutup tab, berganti perangkat, gagal sinkronisasi, atau mencapai batas catatan dapat mengakibatkan laporan parsial. Jika belum ada data, halaman hasil dan pembahasan tetap dapat dipakai.

## Penyimpanan dan pengembangan lanjutan

`exam_session_analytics` menyimpan urutan interval, posisi sinkronisasi per aliran, dan ringkasan sesi. `GET /api/v1/exam/session/{id}/analysis` menghitung ringkasan saat pertama kali diminta setelah penilaian. Pengiriman terlambat membatalkan cache. Ringkasan memuat waktu per segmen, ritme setiap 10 menit, daftar kunjungan berbentuk `[nomor, mulai_ms, aktif_ms]`, dan dampak revisi. Laju dihitung per menit dari durasi aktual interval termasuk jeda. Perbandingan memakai dua interval penuh agar interval terakhir yang pendek tidak menyesatkan.

`exam_question_analytics` menyimpan satu baris per soal yang terlihat, dengan indeks pasangan revisi paket dan soal untuk perbandingan pada versi yang sama. Kolom terstruktur memuat durasi, kunjungan, perubahan, dan poin. JSON memuat topik, riwayat pilihan, waktu pertama dibuka, waktu hingga memilih, durasi setelah memilih dan saat kembali, serta penanda dilewati dan ragu. Dampak poin membandingkan pilihan pertama dengan jawaban yang diterima server berdasarkan bobot revisi paket. Jika pilihan terakhir yang tercatat berbeda dari jawaban yang dinilai, perbandingan tersebut dikeluarkan.

Untuk agregasi lintas peserta, materialisasikan dahulu sesi yang belum pernah dibuka hasilnya melalui pekerjaan latar terpisah. Pisahkan catatan parsial dan soal tanpa data dari durasi nol. Gunakan skor resmi untuk akurasi dan pertahankan pembatasan akses terhadap riwayat individual.
