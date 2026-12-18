# Dari hasil ujian ke latihan harian

Peserta dapat membuka **Latihan adaptif** dari rencana di halaman Hasil atau **Buka latihan adaptif** di Dashboard. Set latihan menggunakan soal tersendiri dan progresnya tersimpan di akun. **Ulangi soal paket** tetap membuka soal dari sesi tersebut. Nilai, durasi, status, jawaban dan peringkat tryout tidak berubah.

## Alur peserta

1. Buka **Hasil** dan lihat selisih poin, topik prioritas serta target yang tersimpan. Di bagian perbandingan ambang, pilih satu acuan untuk mencoba simulasi. Tekan **Simpan acuan** agar pilihan itu juga memandu latihan berikutnya di perangkat lain.
2. Masuk lewat **Latihan adaptif** untuk memakai sesi itu sebagai sumber. Dashboard memakai sesi selesai terbaru, diurutkan berdasarkan waktu mulai. Pratinjau admin dikecualikan. Jika masih ada set yang berjalan, selesaikan set tersebut lebih dulu.
3. Periksa komposisi set di `/belajar`. Set berisi hingga tiga soal. Soal baru, ulasan terjadwal dan latihan ulang diberi label masing-masing. Pengguna baru yang belum mempunyai riwayat atau fokus mendapat satu soal TWK, satu TIU dan satu TKP.
4. Pilih jawaban untuk melihat prinsip penyelesaian, poin, alasan pilihan sendiri dan pilihan terbaik. Buka alasan opsi lainnya jika diperlukan. Saat kembali setelah memuat ulang, gunakan **Pembahasan sebelumnya** atau ringkasan set terakhir. Memulai set baru menggantikan ringkasan sebelumnya.
5. Dashboard memperlihatkan target harian tiga soal, progres, jumlah ulasan yang sudah waktunya dikerjakan, serta tautan ke evaluasi dan soal yang masih perlu dipelajari jika tersedia. Pengingat tampil di aplikasi. **Tunda sampai besok** menyimpan posisi dan menyembunyikan ajakan utama sampai hari berikutnya. **Belajar sekarang** membatalkan penundaan.

## Cara soal dipilih

- Prioritas pertama ialah ulasan yang sudah jatuh tempo, mulai dari yang paling lama tertunda. Soal lain yang belum waktunya diulas tidak masuk set.
- Untuk soal baru, sistem mengutamakan segmen dengan kekurangan poin terbesar terhadap ambang. Target pribadi yang belum tercapai dan besarnya poin yang masih bisa diperbaiki memandu pemilihan saat selisih ambang sama. Untuk acuan total dan TIU, kekurangan total ditampilkan terpisah. Selisih TIU menentukan prioritas segmen.
- Subtopik memakai selisih poin terhadap nilai maksimum, termasuk jawaban kosong dan skor sebagian TKP. Label materi dipadankan lewat `ALIASES` di `backend/services/adaptive.py`. Jika topik habis atau tidak dikenal, sistem mencari materi lain di segmen tersebut lalu segmen lain. Kesalahan dalam latihan sebelumnya ikut memandu urutan.
- Soal baru berarti ID ini belum pernah dijawab di bank latihan akun tersebut. Sistem tidak menyimpulkan penguasaan hanya dari kecepatan atau satu jawaban. Jika semua soal sudah dicoba dan belum ada yang jatuh tempo, soal yang tuntas dapat muncul dengan label **Latihan ulang**. Bila semua soal masih menunggu jadwal, peserta melihat tanggal ulasan berikutnya.
- Rencana harian dan tanggal ulasan mengikuti WIB. Jawaban pertama selalu dijadwalkan lagi setelah dua hari. Jika ulasan meraih lima poin, pengulangan berikutnya dijadwalkan lima hari setelah ulasan itu. Dua ulasan berturut-turut dengan nilai maksimal menuntaskan jadwal. Jawaban di bawah lima poin memulai lagi jeda dua hari. Misalnya, mulai tanggal 1, ulang tanggal 3, lalu tanggal 8 bila meraih nilai maksimal pada tanggal 3. Jeda ini perlu dievaluasi dengan peserta nyata.

## Grafik dan acuan CPNS

**Statistik → Jarak terhadap ambang** menampilkan sampai sepuluh sesi selesai, dari lama ke baru. Pilih metrik untuk membaca skor, ambang dan selisihnya. Batang kiri berarti kekurangan poin, batang kanan berarti kelebihan poin dan angka nol berarti tepat di ambang. Klik judul sesi untuk memeriksa hasilnya. Label ujian ulang berarti sudah ada sesi selesai yang lebih awal untuk paket yang sama. Perbedaan tingkat kesulitan dan ingatan atas soal dapat memengaruhi tren.

| Acuan | Perbandingan yang digunakan |
| --- | --- |
| Ambang paket saat ujian | Ambang dari revisi paket yang dipakai saat itu. Tanda — menunjukkan ambang yang tidak terekam. |
| Kebutuhan umum | TWK 65, TIU 80 dan TKP 166. |
| Cum laude atau diaspora | Total 311 dan TIU 85. |
| Disabilitas atau putra/putri Papua | Total 286 dan TIU 60. |
| Olahragawan berprestasi | Ambang bergantung pada nilai pelamar. Aplikasi tidak menghitung batas tetap atau kesimpulan kelulusan. |

Acuan simulasi mengikuti [KepmenPANRB 674/2026, Lampiran II, hlm. 23](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=23) dan [hlm. 24](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=24). Pilihan acuan tidak memeriksa kelayakan jalur dan tidak menjamin kelulusan. Untuk aturan tahun berikutnya, gunakan kode profil baru dan pertahankan makna pilihan lama. Perbarui aturan di `frontend/src/features/exam/thresholds.ts` dan `backend/services/adaptive.py` beserta pengujiannya.

## Panduan penulis soal

Bank latihan awal berisi 72 soal pada 24 topik di `backend/learning_bank/`, terdiri dari 18 TWK, 36 TIU dan 18 TKP. Setiap soal memiliki ID unik yang stabil, topik, pertanyaan, prinsip dan lima opsi dengan teks, poin dan alasan. Untuk TWK dan TIU, satu jawaban bernilai lima dan empat lainnya nol. TKP memakai setiap bobot satu sampai lima tepat sekali. Jaga urutan opsi dan bobot pada ID yang sudah dipakai. Simpan ID lama untuk set berjalan. Perubahan makna atau urutan opsi memerlukan versi baru dan penanganan progres lama. Periksa ketepatan substantif soal serta alasan secara editorial sebelum memperluas bank.

Untuk soal tryout, tulis alasan per opsi di pembahasan. Gunakan satu baris per label sesuai bobot soal. Contoh format untuk dua dari lima opsi TKP berikut dapat diperiksa di pratinjau admin.

```markdown
- **Opsi A (5 poin):** Petugas memeriksa data, memberi batas waktu yang jelas dan memastikan warga menerima tindak lanjut.
- **Opsi B (3 poin):** Petugas menjelaskan prosedur, tetapi warga belum mendapat kepastian kapan keluhannya ditangani.
```

Aplikasi memeriksa label, kunci dan bobot yang tertulis. Jika label berulang atau bobot berbeda, peserta tetap dapat membaca pembahasan asli. Pembahasan lama yang tidak menyebut alasan secara jelas tidak otomatis mendapat alasan baru. Perbandingan pilihan dengan jawaban bernilai tertinggi hanya muncul bila ada satu pilihan terbaik dan peserta memilih opsi bernilai lebih rendah.

## Penyimpanan, pengujian dan pemulihan

- Migrasi `3c9b1a25e8f4 → 58dbce843697` menambahkan `learning_plans`. Satu baris per akun menyimpan kode acuan, versi progres, set saat ini, pencapaian hari berjalan, jadwal per ID dan penundaan. Baris ikut terhapus bila pemiliknya dihapus. PostgreSQL memakai RLS dan menolak akses langsung peran publik. API memerlukan autentikasi dan mengirim `private, no-store`.
- `GET /api/v1/exam/learning/plan` menerima `source` opsional berupa ID sesi selesai milik sendiri. `POST` menerima aksi `start`, `answer`, `defer` atau `resume` dan versi progres. Kiriman lama ditolak dengan 409. Muat ulang untuk mengambil jawaban terakhir yang diakui server. Kunci dan alasan baru dikirim sesudah jawaban tersimpan. `GET` dan `PUT /api/v1/exam/learning/benchmark` membaca dan menyimpan acuan simulasi akun.
- Proses penilaian tryout, autosave, perpindahan soal dan submit tidak memanggil API latihan. Pada Hasil, permintaan preferensi baru dibuat saat panel perbandingan dibuka. Riwayat mengambil judul dan ambang revisi per halaman. Ukur waktu respons di produksi sebelum menyimpulkan dampak performa.
- Jalankan `backend/tests/test_adaptive.py`, `backend/tests/test_threshold_history.py` dan `backend/tests/test_exam_evaluation.py` dengan PostgreSQL untuk mencakup penguncian lintas perangkat. Di frontend gunakan `tests/thresholds.test.mts`, `src/features/exam/optionReasons.test.tsx` dan Playwright `e2e/learning.spec.ts` serta `e2e/thresholds.spec.ts`. Skenario browser menggunakan API simulasi dan diuji terpisah dari tes integrasi basis data.
- Sebelum rilis, buat cadangan, uji migrasi pada basis data terpisah dan verifikasi revisi produksi. Jika perlu kembali ke aplikasi sebelumnya, pertahankan tabel dan progres. Penurunan revisi menghapus seluruh data latihan. Ikuti [runbook produksi](production-runbook.md).

Lihat [rencana evaluasi dengan peserta](exam-learning-review-2026-12-18.md#bagaimana-mengetahui-apakah-peserta-terbantu) untuk memeriksa keterbacaan, retensi dan kinerja.
