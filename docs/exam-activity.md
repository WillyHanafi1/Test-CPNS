# Analisis pengerjaan ujian

Lihat [uji gangguan dan beban ujian](exam-scenarios.md) untuk menjalankan simulasi lokal dan membaca metriknya.

Sesi simulasi dengan revisi paket tetap mendukung rekaman v1 dan v2. Pratinjau dan sesi lama tanpa waktu mulai tetap memakai alur ujian biasa. Laporan tersedia untuk pemilik sesi setelah statusnya `finished`. Data dari browser merupakan estimasi untuk belajar dan tidak menentukan nilai, peringkat, atau kelulusan. Lihat juga [audit dan rencana P0–P3](exam-analytics-review-plan-2026-12-17.md).

## Membaca hasil dan pembahasan

**Hasil → Pola pengerjaan** membedakan waktu resmi yang terpakai, waktu soal terlihat dan dampak bersih revisi. Kunjungan berurutan pada nomor yang sama dapat mengandung jeda. Selisih waktu mulai dua kunjungan dapat mencakup waktu tab tersembunyi. Median sebelum berpindah hanya memakai durasi aktif kunjungan yang punya tujuan berikutnya. Potongan waktu di bawah satu menit tidak dipakai untuk skala laju.

**Tinjau soal** membuka kelompok terurut di Pembahasan. Satu soal boleh masuk beberapa kelompok. Segmen yang belum mencapai ambang kelulusan pada revisi paket didahulukan. Urutan berikut berlaku dalam kelompok segmen tersebut.

| Prioritas | Bukti minimum per segmen | Urutan |
|---|---|---|
| Lama dan hasil rendah | Dua soal, masing-masing ≥75 detik TWK atau TKP, ≥110 detik TIU | Terlama dahulu |
| Revisi mengurangi poin | Satu soal dengan selisih negatif antara pilihan pertama dan jawaban resmi | Penurunan terbesar dahulu |
| Cepat dan hasil rendah | Tiga soal, masing-masing ≤20 detik | Tercepat dahulu |
| Kosong | Satu soal tanpa jawaban resmi, termasuk yang belum dibuka | Nomor soal |

Hasil rendah berarti jawaban salah pada TWK atau TIU, atau ≤3 poin TKP. Ambang ini panduan latihan. Kecepatan saja tidak menunjukkan alasan seseorang menjawab salah. Pada sesi dengan bukti terbatas, hanya kelompok kosong dari jawaban resmi yang tersedia.

Tautan menyimpan segmen, kelompok dan soal. Filter lama tetap didukung. Ketika laporan lambat atau gagal, pembahasan resmi tersedia dan pemilihan dapat dicoba lagi. Kembali ke Hasil memulihkan bagian terbuka, halaman kunjungan dan posisi tautan asal di tab yang sama selama penyimpanan tersedia. **Statistik** menandai sesi terkait di antara 10 sesi teranalisis terbaru.

## Pencatatan dan sinkronisasi

- `ActivityRecorder` mengamati perubahan pilihan, tanda ragu, dan navigasi di luar state React. Waktu mengikuti `performance.now()` dan sisa waktu dari server. Waktu membaca saat soal terlihat tetap dihitung. Tab tersembunyi, daftar soal yang menutupi soal, dialog konfirmasi, konflik penulis, dan waktu sesudah tenggat dikecualikan. Countdown resmi berjalan terus.
- Setiap interval berbentuk `[mulai_ms, selesai_ms, nomor_soal, aksi]`. Kedua waktu relatif terhadap awal sesi. Aksi pada akhir interval berupa `view`, huruf A–E, `flag`, atau `clear`. Sampel setiap 15 detik membatasi kehilangan durasi jika halaman berhenti tiba-tiba. Interval berurutan pada nomor yang sama digabung sebagai satu kunjungan.
- Penulisan ke `sessionStorage` dijadwalkan terpisah dan dipisahkan menurut akun dan sesi. Sinkronisasi rutin setiap 60–90 detik memakai prioritas rendah saat antrean autosave kosong. Tidak ada request per klik. Penilaian tidak menunggu aktivitas. Halaman hasil atau pembahasan mengirim sisa catatan sebelum mengambil laporan secara terpisah.
- `POST /api/v1/exam/session/{id}/activity` menerima hingga 512 interval dan 48 KiB per request, 4.096 interval per sesi. Klien mengirim versi, identitas dan epoch penulis, UUID aliran, jumlah interval yang sudah dikonfirmasi (`offset`), interval baru, dan penanda akhir. Server menerima hanya bagian baru dari pengiriman ulang. Pengiriman akhir ditutup setelah konfirmasi atau 10 menit setelah waktu pengumpulan atau tenggat yang paling awal.
- Menutup tab, berganti perangkat, gagal sinkronisasi, atau mencapai batas catatan dapat mengakibatkan laporan parsial. Jika belum ada data, halaman hasil dan pembahasan tetap dapat dipakai.

## Penyimpanan dan pembaruan laporan

`exam_session_analytics` menyimpan urutan interval, posisi sinkronisasi per aliran, waktu pembuatan laporan dan ringkasan sesi. `GET /api/v1/exam/session/{id}/analysis` membaca ringkasan tersimpan tanpa mengunci baris atau mengambil log mentah. Saat perlu menghitung ulang, layanan mengunci baris analisis dan memuat ulang data terbaru. Kiriman akhir yang terlambat membatalkan ringkasan sebelumnya.

Celery Beat menjadwalkan `materialize_exam_analytics` setiap tiga menit. Pekerja memilih hingga 50 sesi selesai yang sudah menerima kiriman akhir atau melewati masa tunggu 10 menit. Bila semua 50 selesai dan waktu sejak mulai masih di bawah delapan detik, pekerja dapat mengambil kelompok berikutnya, maksimum empat kelompok per putaran. Pemeriksaan waktu dilakukan di antara kelompok. Sesi yang masih dikunci dilewati untuk dicoba kembali. Kegagalan satu sesi dicatat dan pemrosesan sesi lain dilanjutkan. Membuka statistik pribadi atau halaman admin tidak memicu pemrosesan sesi tertunda.

Versi luar respons analisis tetap 1. Saat laporan lama dibuka, `insights.version` yang tertinggal dihitung ulang dari interval. `quality.synced` menyatakan kiriman akhir diterima. `quality.usable` juga mensyaratkan satu penulis, kecocokan semua pilihan terakhir dengan jawaban resmi, waktu positif dan observasi pertama paling lambat detik ke-90. Ambang awal ini heuristik. Durasi saat peserta meninggalkan perangkat dengan tab terlihat masih dapat tercatat. Alasan keterbatasan, jumlah soal terpantau dan jawaban yang cocok tersedia di `quality`. Selisih revisi tidak ditonjolkan jika data terbatas.

Pada setiap soal, `visit_details` menyimpan awal dan akhir relatif terhadap awal sesi, durasi aktif, aksi pada offset aktif masing-masing kunjungan, durasi aktif sesudah pilihan terakhir dan nomor tujuan atau `null`. Format `visits` lama dipertahankan. Pilihan, bobot dan skor yang diterima server tetap menjadi acuan.

`exam_question_analytics` menyimpan satu baris per soal yang terlihat dengan kolom terstruktur (`segment`, `topic`, `active_ms`, `visits`, `changes`, `points`, `max_points`, `delta`, `skipped`, `doubted`, `first_answer_ms`, `review_ms`, `is_complete`) serta indeks pasangan `(revision_id, question_id)` dan `(revision_id, is_complete, question_id)`.

## Evaluasi strategi dan analisis lanjutan

Rata-rata waktu memakai jumlah soal dengan durasi positif, dan kosong jika belum ada sampel. Saran per topik membutuhkan setidaknya lima soal dari dua sesi yang layak dianalisis. Percobaan ulang diberi tanda. Versi cache statistik juga memeriksa waktu ringkasan terakhir dan jumlah sesi yang menunggu. Jika sesi tertaut masih menunggu, halaman yang terlihat memeriksa pembaruan setiap menit.

- **Evaluasi strategi** menggunakan data satu sesi lengkap. Perhitungan dampak bersih membandingkan pilihan pertama dengan jawaban yang dinilai. Kunjungan dan waktu revisi ditentukan dari perubahan pilihan terakhir. Satu revisi bisa terjadi saat kunjungan ulang sekaligus dalam 10 menit terakhir. Perbandingan ini tidak ditampilkan jika waktu perubahan belum tercatat. Laju pada interval penuh terakhir dibandingkan dengan rata-rata interval penuh sebelumnya.
- **Statistik pribadi** memakai maksimal 20 sesi teranalisis terbaru. Tren menampilkan 10 sesi terakhir, termasuk sesi parsial dengan penanda khusus. Kuadran, profil dan rekomendasi menggunakan sesi lengkap serta soal dengan waktu positif. Patokan waktu dan penguasaan merupakan aturan latihan. Setiap label berulang membutuhkan bukti dari setidaknya tiga sesi lengkap yang berbeda. Pemilihan paket memeriksa seluruh riwayat, termasuk sesi tanpa catatan aktivitas. Respons `/user/me/behavior-analytics` bersifat privat dan disimpan di Redis selama 60 detik.
- **Pembanding peserta** mengambil satu percobaan selesai pertama per akun pada revisi yang sama. Akun yang melihat pembahasan dikeluarkan sebelum menghitung median, tingkat perolehan poin maksimal, dan ukuran sampel. Masing-masing metrik memerlukan minimal 20 peserta lain. Jawaban kosong tetap masuk penyebut perolehan poin. Durasi hanya berasal dari catatan lengkap dengan waktu positif. Hasil utama menggunakan `include_peers=false`. Jika pembanding belum tersedia atau perhitungan melebihi tiga detik, laporan pribadi tetap dapat dibaca.
- **Analisis butir admin** memakai seluruh sesi selesai selain pratinjau pada revisi yang dipilih. Tingkat kesukaran dan distribusi opsi menggunakan jawaban resmi, termasuk soal kosong dalam penyebut. Daya pembeda memakai kelompok 27% atas dan bawah. Skor yang sama pada batas kelompok disertakan bersama. Jika kedua kelompok bertumpang tindih, daya pembeda tidak dihitung. Median waktu, laju revisi, ragu dan soal yang dilewati memakai catatan lengkap dengan durasi positif. Statistik admin dan pembanding peserta memiliki cache terpisah per revisi yang berlaku hingga lima menit.

## Navigasi, privasi dan pengoperasian

- Server menawarkan `activity_version=2` pada awal, pemulihan, dan pengambilalihan ujian. Hanya kiriman akhir yang dapat memuat `navigation`. Pada penolakan format 422, browser dapat mengulang tanpa diagnostik. Format penyimpanan v2 memakai kolom JSON yang sama dengan `intervals` dan `menu`. Tidak ada revisi skema baru setelah `c91f4d2e8a31`.
- Waktu daftar soal yang menutupi layar hanya menghitung saat tab terlihat. Laporan juga membedakan penutupan pada nomor yang sama dan perubahan nomor. Daftar samping desktop tetap memperlihatkan soal sehingga tidak menjeda waktu aktif.
- Navigasi aplikasi diukur sejak tindakan sampai dua frame berturut-turut menampilkan DOM soal tujuan dan seluruh gambar selesai dimuat. Rumus dirender bersama konten. Pergantian cepat, tab tersembunyi, gambar gagal dan batas 30 detik dicatat sebagai terputus. Maksimum 512 sampel per sesi, dikirim bersama catatan akhir. Waktu ini dipengaruhi perangkat dan koneksi.
- **Admin → Analitik → Pencatatan dan kecepatan navigasi ujian** memisahkan antrean dan usia terlama dari cakupan tujuh hari. Median dan p95 tiap cara navigasi memerlukan 20 perpindahan berhasil dan dibulatkan ke atas per 10 ms. Redis menyimpan histogram untuk tujuh hari kalender WIB dengan kedaluwarsa tujuh hari sejak pembaruan terakhir. Sampel mentah latensi tidak masuk basis data sesi. Riwayat pribadi termasuk durasi menu mengikuti masa simpan riwayat sesi.
- Saat meninggalkan Hasil, browser mencoba mengirim satu ringkasan ke `POST /api/v1/exam/report-usage`. Data mencakup apakah setidaknya separuh tautan prioritas terlihat atau tautan kelompok dipilih, tujuan yang dipilih dan waktu sejak layar Hasil dibuka sampai skor tampil. p95 skor memakai minimal 20 pengamatan hingga 120 detik dengan pembulatan ke atas per 100 ms. Tab tersembunyi saat menunggu skor dikecualikan dari pengukuran waktu. Hitungan agregat menggunakan kunjungan yang berhasil terkirim, tanpa ID soal, akun atau sesi. Klik hanya mengukur minat membuka pembahasan. Gangguan penyimpanan statistik tidak menghalangi pengumpulan atau pembacaan hasil.
- Untuk menonaktifkan fitur baru, atur `EXAM_ANALYTICS_V2_ENABLED=false` pada lingkungan backend dan muat ulang layanan sesuai [runbook](production-runbook.md). Server menawarkan pencatatan v1, mengabaikan diagnostik tambahan dan mengembalikan laporan terbuka tanpa kelompok dan rincian per kunjungan. Pertahankan pembaca format v2 pada backend dan worker yang memproses sesi yang sudah disimpan. Jangan turunkan skema untuk mengubah tampilan.

## Verifikasi lokal 17 Desember 2026

- PostgreSQL 16 lokal menerima migrasi terisi dari `ebc2186a7f10`. Pemulihan dump ke basis data terpisah menghasilkan tiga sesi, total skor 15, hash laporan yang sama dan dua baris soal dengan total durasi 12.000 ms. Pemeriksaan ini memakai data sintetis.
- Skenario satu kunjungan per soal, 110 soal, menghasilkan respons pribadi 55.283 byte atau 6.021 byte dengan gzip. Tanpa `visit_details` ukurannya 40.694 dan 4.847 byte. Angka aktual bergantung pada jumlah kunjungan, aksi dan tingkat kompresi.
- Untuk 1.000 sesi siap diproses, pemanggilan berurutan kelompok 50 sesi membutuhkan 20 kelompok. Pekerja adaptif menyelesaikan 1.000 sesi dalam 10 putaran lokal, 50–150 sesi per putaran, sekitar 118 detik kerja tanpa menunggu jadwal Beat. Terverifikasi 110.000 baris dan total 5.500.000.000 ms. Uji ini mengukur kapasitas antrean pada mesin pengembangan, tanpa lalu lintas peserta bersamaan.
- Setelah rilis, periksa usia antrean, cakupan, waktu sampai skor, dan penggunaan kelompok di admin. Jalankan [uji lima peserta](exam-analytics-review-plan-2026-12-17.md#uji-kegunaan-yang-diusulkan) sebelum menyimpulkan dampak belajar.
