# Latihan mandiri untuk persiapan SKB

Menu **Latihan** memisahkan simulasi CAT, latihan kecermatan, dan refleksi kebiasaan kerja dari tryout dan peringkat SKD.

## Batas informasi resmi

[Pengumuman Kemenkeu 2026, halaman 8](https://setjen.kemenkeu.go.id/api/Medias/1f6306ac-92df-4c85-8e14-14cfc661fcad#page=8) menetapkan bobot CAT 50%, psikotes 30%, dan TKK 20% dalam SKB. Peserta yang tidak memenuhi aspek psikologis yang dipersyaratkan dapat gugur. Pengumuman tersebut tidak menetapkan nama instrumen, empat detik per butir, atau angka 74 sebagai batas psikotes.

Karena itu aplikasi melatih beberapa cara merespons dan membaca instruksi. Tidak ada prediksi kelulusan, profil kepribadian, atau skor gabungan psikotes. [Tinjauan Simons dkk.](https://pubmed.ncbi.nlm.nih.gov/27697851/) menjelaskan bahwa peningkatan paling jelas terjadi pada tugas yang dilatih. Kenaikan hasil dalam satu mode belum menunjukkan bahwa keterampilan tersebut berpindah ke tes lain.

## Kecermatan digital

1. Buka `/latihan`. Coba pemanasan untuk mengenali aturan dan tombol, lalu mulai sesi satu menit. Pilih satu mode utama selama beberapa sesi. Gunakan perangkat dan cara input yang sama.
2. Untuk membangun pembanding, aktifkan penyimpanan dan lakukan tiga sesi lima menit pada hari berbeda. Sesi berikutnya dapat dibandingkan dengan median tiga sesi sejenis. Sesi yang terputus dikeluarkan dari tren.
3. Baca akurasi, jumlah yang dilewati, jawaban benar per menit, dan grafik interval secara bersamaan. [Penelitian tentang perhatian berkelanjutan](https://pubmed.ncbi.nlm.nih.gov/23055171/) menunjukkan bahwa perubahan kecepatan respons dapat memengaruhi kesalahan.
4. Ubah satu hal dalam satu waktu. Tambah panjang deret atau naikkan durasi ke sepuluh menit setelah ritme terjaga dalam dua sesi berurutan. Sesekali coba mode lain sebagai pemeriksaan tambahan.

| Pola yang terlihat | Latihan berikutnya |
| --- | --- |
| Respons lebih cepat, kesalahan bertambah | Pelankan sedikit. Di mode Bandingkan, bedakan posisi yang luput dari kesalahan menandai dua deret yang sama. |
| Akurasi tinggi, banyak butir terlewat | Periksa laju benar per menit. Butir terlewat tidak masuk penyebut akurasi. |
| Laju turun lebih dari 10% pada akhir sesi | Mulai lebih santai, lalu periksa apakah interval tengah dan akhir membaik. |
| Awal dan akhir serupa, interval tengah berfluktuasi | Ulangi durasi yang sama dan usahakan ritme merata. |

Akurasi 98% dan penurunan laju 10% adalah patokan latihan yang dipilih aplikasi. Pada 20 jawaban, satu kesalahan saja menggeser akurasi lima poin persentase. Hindari mengambil keputusan dari satu sesi pendek.

## Refleksi kebiasaan kerja

Di `/latihan/refleksi`, coba sepuluh butir tanpa batas waktu. Gunakan pengalaman kerja yang benar-benar pernah terjadi sebagai acuan. Pilih format berpasangan atau skala Likert. Timer delapan atau empat detik tersedia untuk mengenal tekanan waktu bila diperlukan.

Sebagian butir muncul kembali. Pada pilihan berpasangan, posisi tombol ditukar. Ringkasan membandingkan isi jawaban hanya jika kedua kemunculan dijawab. Perubahan bisa terjadi karena konteks atau penafsiran. Tidak perlu mengejar kesamaan 100% atau menghafal pilihan. Jawaban hanya ada di memori halaman selama sesi dan peninjauan hasil.

## Simulasi SKB CAT PTK

[KepmenPANRB 674/2026, Lampiran I.G](https://casn.pertanian.go.id/berkas/01a217a8-9b51-7758-9154-2bc118959bc9/2026kepmenpanrb674.pdf#page=20) membedakan 80 soal untuk materi dominan perhitungan dan 100 soal untuk materi lainnya. Aplikasi menggunakan durasi umum 90 menit dan memberikan lima poin untuk jawaban benar. Kedua profil tersedia sampai format PTK dipastikan.

- Buka `/latihan/skb-ptk`. Gunakan bank contoh hanya untuk mencoba antarmuka, navigasi, waktu dan pembahasan. Empat bidang contoh tidak menentukan silabus PTK.
- Setelah materi dikonfirmasi, buka **Kelola JSON → Unduh contoh JSON**. Isi daftar berisi 1–500 objek, maksimum 1 MB. Setiap objek memerlukan `topic`, `prompt`, `options` berupa lima teks berbeda, `answer` berupa A–E sesuai urutan asli dan `why`. Jelaskan isi jawaban karena posisi pilihan diacak. Periksa kebenaran materi dan kunci secara mandiri sebelum memakai bank.
- Gunakan **Diagnosis** untuk memilih satu bidang dengan kehilangan poin terbesar. Periksa pembahasan termasuk jawaban benar yang ditandai ragu. Lanjutkan **Fokus materi**, lalu uji kembali lewat **Campuran**. Soal salah, kosong atau ragu dijadwalkan untuk pengulangan hari ke-1, 3, 9 dan 21. Simulasi penuh membutuhkan jumlah soal yang cukup.
- Penghitung waktu CAT terus berjalan saat tab tersembunyi. Muat ulang di tab yang sama untuk memulihkan sesi. Riwayat bank contoh terpisah dari bank impor. Ekspor riwayat sebelum mengganti bank impor dan simpan berkas soal asli secara terpisah.

Data latihan tersimpan di browser sesuai akun atau sebagai tamu. Riwayat tamu dapat terlihat oleh pengguna lain pada profil browser yang sama. Hapus riwayat jika memakai perangkat bersama. Kunci dan penilaian berada di sisi klien sehingga mode ini hanya untuk latihan pribadi.
