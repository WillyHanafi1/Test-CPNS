# Aturan kerja proyek

- Kerjakan perubahan langsung di branch utama, `main`.
- Jangan membuat branch baru, termasuk branch dengan awalan `codex/`.
- Pemilik mengizinkan commit dan `git push` ke `main` secara tetap; tidak perlu meminta izin push lagi.
- Jalankan pemeriksaan yang sesuai sebelum push. Pertahankan seluruh pekerjaan yang belum di-commit saat berpindah branch.
- Setiap kali membuat atau memperbarui soal di `output/`, periksa berkasnya, perbarui daftar di `output/README.md`, lalu commit dan push soal ke `origin/main` pada tugas yang sama. Gunakan `output/soal/` untuk versi publik. Pisahkan laporan, identitas, nilai, dan jawaban peserta dari materi publik. Simpan berkas pribadi baru di `output/pribadi/`.

Aturan ini merupakan instruksi eksplisit pemilik proyek dan berlaku untuk seluruh repositori.

## Protokol Review Ujian Pribadi (Berkelanjutan)

Pemilik proyek adalah developer sekaligus peserta CPNS yang rutin mengerjakan tryout SKD di platform ini. Setiap kali pemilik meminta *review ujian*, *analisis ujian*, atau *evaluasi tryout terbaru*, jalankan protokol berikut secara konsisten tanpa perlu meminta penjelasan ulang:

1. **Baca konteks & riwayat lokal (bukan publik)**:
   - Baca profil akun peserta di `output/pribadi/review-profile.md` (email, `user_id`, `project_id` Supabase, target skor).
   - Baca log evaluasi sebelumnya di `output/pribadi/exam-review-log.md` agar analisis bersifat longitudinal dan mengecek apakah kelemahan ujian sebelumnya sudah membaik atau kambuh.
   - Jika `output/pribadi/review-profile.md` atau `exam-review-log.md` belum ada di perangkat kerja saat ini (karena diabaikan Git), temukan akun pemilik secara *read-only* melalui Supabase lalu buat ulang kedua berkas lokal tersebut di `output/pribadi/`.
   - **Privasi mutlak**: Jangan pernah menuliskan email, identitas, `user_id`, nilai, jawaban, atau laporan pribadi ke berkas yang dilacak Git (`AGENTS.md`, `output/soal/`, `output/README.md`, `docs/`, dll.). Simpan seluruh profil dan laporan pribadi hanya di `output/pribadi/` (diabaikan Git).

2. **Ambil & verifikasi data terbaru dari database**:
   - Query seluruh sesi selesai non-preview (`status = 'finished'` dan `COALESCE(is_preview, false) = false`) milik akun pada `review-profile.md`, urut berdasarkan `start_time ASC` (Ujian #1, #2, #3, dst.).
   - Gunakan `exam_responses` (bukan tabel arsip `answers`) digabung dengan `questions`, `question_options`, `exam_session_analytics`, dan `exam_question_analytics`.
   - Wajib rekonsiliasi skor: pastikan `SUM(question_options.score)` per segmen (`TWK`, `TIU`, `TKP`) cocok 100% dengan `exam_sessions.score_twk/tiu/tkp`.

3. **Wajib sajikan analisis 6 dimensi secara mendalam**:
   - **Tren lintas ujian (#1 → terbaru)**: perbandingan skor `TWK`, `TIU`, `TKP`, total, jumlah kosong, durasi, delta antar-ujian, dan jarak ke target skor.
   - **Peta submateri (`sub_category`)**: per ujian dan kumulatif (persentase skor maksimal, poin hilang, tren naik/turun/stagnan).
   - **Bedah akar masalah per soal salah/kosong/suboptimal**: jangan hanya angka — klasifikasikan pola kesalahan konsep/nalar pada setiap soal TWK salah/kosong (termasuk deteksi jebakan kata `KECUALI`/`BUKAN`, preposisi pembunuh subjek, dan HOTS nilai), TIU salah/kosong atau lambat (khususnya klasifikasi pola **Deret Angka** 4-lapis dan 6 varian **Pekerja/Laju Kerja/Berbalik Nilai**), serta TKP skor ≤ 3 atau revisi merugikan (wajib tampilkan distribusi skor `5/4/3/2/1` dan audit khusus setiap **jebakan skor 1**).
   - **Audit waktu & perilaku pengerjaan** (dari `exam_session_analytics` & `exam_question_analytics`): urutan segmen, distribusi waktu per segmen, soal penyedot waktu (≥ 2 menit, pisahkan mana yang benar vs mana yang membakar waktu untuk 0 poin), jawaban terburu-buru (≤ 20 detik dengan poin < 5), dampak revisi (`improved`, `worsened`, `net` per segmen — termasuk deteksi *revisi bolak-balik* yang sempat mengklik kunci benar lalu meninggalkannya), serta efektivitas *skip/revisit*.
   - **Audit tindak lanjut dari ujian sebelumnya**: evaluasi langsung apakah target perbaikan dari review sebelumnya tercapai, sebagian kambuh, atau muncul kelemahan baru.
   - **Rencana latihan terukur**: prioritas drill per submateri + aturan eksekusi waktu/strategi + target skor & target perilaku konkret untuk ujian berikutnya.

4. **Perbarui log berkelanjutan & materi belajar publik (jika diminta)**:
   - Tambahkan hasil analisis ujian terbaru dan pembaruan peta kelemahan ke `output/pribadi/exam-review-log.md` agar siap dipakai sebagai baseline untuk ujian berikutnya.
   - Review ujian bersifat *read-only* terhadap database produksi; jangan mengubah skema/data DB atau melakukan deployment.
   - Apabila pemilik juga meminta pembaruan **panduan tips & trik** atau **PDF drill soal** di `output/soal/`:
     - Pastikan materi 100% publik & bebas data pribadi (tanpa nama, email, skor, atau riwayat peserta).
     - Gunakan pipeline HTML + KaTeX → PDF yang bersih agar rumus matematika tidak bertabrakan dan tata letak rapi.
     - **Standar Lembar Soal Polos (*No-Spoiler Drill*)**: Pada **Bagian I (Lembar Soal Latihan)**, tampilkan kartu soal secara polos mirip CAT BKN — cukup **Nomor Soal** (dan target waktu opsional) serta header segmen besar (`TWK` / `TIU` / `TKP`). **Dilarang keras** menampilkan *badge*/label submateri spesifik, nama pola deret/rumus, nomor pasal, petunjuk jebakan (`KECUALI`/`ceil`/`pembunuh subjek`), atau arah opsi TKP pada lembar soal maupun subjudul segmen yang membocorkan metode pengerjaan. Acak urutan variasi tipe soal di dalam segmen (*interleaving*) bila memungkinkan agar peserta melatih deteksi pola secara nyata. **Pindahkan seluruh label submateri, nama pola, pemicu pola, dan jebakan hanya ke Bagian II/III (Kunci Jawaban & Pembahasan)** untuk kebutuhan evaluasi *Cuotiben*. *(Pengecualian: PDF panduan/modul teori seperti `panduan-tips-trik-skd-cpns-2026.pdf` tetap boleh mencantumkan label pola pada contoh pembahasan konsep).*
     - **Wajib verifikasi soal per soal secara independen** sebelum publikasi (hitung ulang seluruh matematika/deret/analitis dengan skrip/solver, cek ketepatan hukum/KBBI VI/EYD V untuk TWK, cek kejelasan tangga skor `5→1` TKP, pastikan keseimbangan kunci `A–E` tanpa siklus, konsistensi soal vs kunci vs pembahasan, serta inspeksi visual halaman PDF hasil render).
     - Perbarui daftar pada `output/README.md`, lalu commit dan push ke `origin/main` pada tugas yang sama.
