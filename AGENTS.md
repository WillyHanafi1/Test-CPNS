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
   - **Tren lintas ujian (#1 → terbaru) & *Rolling 3-Exam***: perbandingan skor `TWK`, `TIU`, `TKP`, total, jumlah kosong, durasi, delta antar-ujian, **rata-rata bergulir 3 ujian terakhir (*rolling 3-exam average*)** untuk meredam *noise* antarpaket, jarak ke target bertingkat di `review-profile.md`, hitung mundur **H-minus** menuju jadwal SKD resmi, fase belajar aktif, sisa stok paket tryout yang belum dikerjakan, dan status **gerbang kesiapan**.
   - **Peta submateri (`sub_category`)**: per ujian, rata-rata 3 ujian terakhir, dan kumulatif (persentase skor maksimal, poin hilang, tren naik/turun/stagnan, serta peringatan *small-sample noise* untuk submateri berjumlah ≤ 6 soal per paket).
   - **Bedah akar masalah & Error Log 4 Kategori (A/B/C/D)**: klasifikasikan setiap soal tidak maksimal **dan** setiap soal benar yang melampaui *hard-cap* menggunakan data `exam_question_analytics.metrics` (`history`, `active_ms`, `changes`):
     - **A — Konsep/Kerangka**: salah/suboptimal dengan `0` perubahan dan durasi normal (`> 20 dtk`, yakin namun keliru aturan/konsep).
     - **B — Lambat (*Over Hard-Cap*)**: benar/maksimal namun melampaui batas waktu segmen (**TIU `> 90 dtk`**, **TWK `> 45 dtk`**, **TKP `> 45 dtk`**).
     - **C — *Careless*/Terburu**: salah hitung cepat atau durasi `≤ 20 dtk` dengan poin `< 5`.
     - **D — Revisi Meninggalkan Kunci**: kunci benar/skor-5 sempat muncul di `history`, tetapi pilihan final bergeser ke opsi salah/lebih rendah.
     - Wajib sajikan **rekap tabel A/B/C/D × segmen (`TWK`/`TIU`/`TKP`)** disertai bedah konsep/nalar per soal (termasuk deteksi kata negatif `KECUALI`/`BUKAN`/`kurang efektif`, kaidah EYD V/KBBI VI/kalimat efektif, HOTS konstitusi, pola numerik/figural/induktif TIU, serta distribusi skor TKP `5/4/3/2/1` dan audit khusus setiap **jebakan skor 1** dan jarak tipis skor 4 vs 5).
   - **Audit waktu & perilaku pengerjaan** (dari `exam_session_analytics` & `exam_question_analytics`): urutan segmen & kepatuhan *countdown checkpoints*, distribusi waktu aktif per segmen, seluruh soal melampaui *hard-cap* (pisahkan mana yang benar vs mana yang membakar waktu untuk 0 poin), jawaban terburu-buru (`≤ 20 dtk` dengan poin `< 5`), dampak revisi (`improved`, `worsened`, `net` per segmen — termasuk audit seluruh kasus **Kategori D**), serta efektivitas *skip/revisit*.
   - **Audit tindak lanjut & Antrean Ulang Berjarak (*Spaced Queue*)**: evaluasi status target dan Fokus Utama dari review sebelumnya (tercapai / sebagian kambuh / muncul kelemahan baru), cek kelulusan gerbang blok (**2 tryout beruntun** memenuhi ambang), serta audit kartu salah Kategori A & D yang jatuh tempo pada jadwal `D+1 / D+3 / D+9 / D+21 / H-5`.
   - **Rencana latihan terukur (*Single-Focus Lock* 70–20–10)**:
     - Wajib tetapkan **tepat 1 Fokus Utama (*Primary Focus*)** untuk siklus menuju tryout berikutnya (dipilih dari submateri dengan poin hilang terbesar, tren terburuk, atau ROI tercepat) + **maksimal 1 Pemeliharaan (*Maintenance*)** dari blok yang baru lulus. Dilarang menumpuk 4–6 fokus belajar sekaligus.
     - Terapkan komposisi harian **70% Fokus Utama** (*worked examples* + drill khusus 1 submateri), **20% Pemeliharaan Berjarak** (ulang kartu *Spaced Queue* Kategori A/D), dan **10% Pulsa Kecepatan TIU** (5–8 soal bertimer ketat).
     - Cantumkan **syarat lulus blok (*exit criteria*)** yang konkret (skor mini-tes internal `≥ 85–90%` dengan *concurrent self-explanation* + target konfirmasi di 2 tryout beruntun) serta target skor & perilaku untuk tryout berikutnya.

4. **Perbarui log berkelanjutan & materi belajar publik (jika diminta)**:
   - Tambahkan hasil analisis ujian terbaru, rekap Error Log A/B/C/D, pembaruan status blok fokus, dan jadwal **Antrean Ulang Berjarak (*Spaced Queue*)** ke `output/pribadi/exam-review-log.md` agar siap dipakai sebagai baseline untuk ujian berikutnya.
   - Review ujian bersifat *read-only* terhadap database produksi; jangan mengubah skema/data DB atau melakukan deployment.
   - Apabila pemilik juga meminta pembaruan **panduan tips & trik** atau **PDF drill soal** di `output/soal/`:
     - **Audit Inventaris Terlebih Dahulu**: periksa daftar berkas di `output/README.md` sebelum membuat PDF baru untuk mencegah duplikasi dan *resource hoarding*. Gunakan modul yang sudah ada bila sudah mencakup fokus dengan dosis & kalibrasi memadai; hanya terbitkan PDF baru (terstruktur rapi sebagai **Seri Fokus #1, #2, …** atau paket integrasi) bila belum tersedia.
     - Pastikan materi 100% publik & bebas data pribadi (tanpa nama, email, skor, atau riwayat peserta).
     - Gunakan pipeline HTML + KaTeX → PDF yang bersih agar rumus matematika tidak bertabrakan dan tata letak rapi.
     - **Dua Mode PDF Latihan**:
       - **Mode A — *Deep-Focus Mastery* (1 Submateri, 10–20 soal)** *(default saat menggarap Fokus Utama dengan akurasi `< 80%`)*: dosis **10–12 soal** untuk submateri sempit atau **16–20 soal** (4 sub-pola × 4–5 soal) untuk submateri lebar. Struktur wajib: **Bagian 0 — Playbook Mini** (1–2 halaman: peta aturan pembeda, tabel kontras benar vs salah, dan 2–4 *worked examples*) → **Bagian I — Lembar Soal Polos (*No-Spoiler*)** dengan *within-topic interleaving* (urutan sub-pola diacak tanpa label) → **Bagian II — Kunci Cepat, Matriks Diagnosis A/B/C/D, & Pembahasan 4-Lapis** (Alasan Kunci, Kontras Pengecoh Utama, Aturan Paten 1 Kalimat, Pemicu Jebakan).
       - **Mode B — *Mixed Interleaving* (Lintas Submateri/Segmen, 30–40 soal)**: dipakai pada Fase Integrasi/Puncak setelah blok fokus lulus, atau saat pemilik meminta drill campuran secara eksplisit.
     - **Standar Lembar Soal Polos (*No-Spoiler Drill*)**: Pada **Bagian I (Lembar Soal Latihan)** di Mode A maupun Mode B, tampilkan kartu soal secara polos mirip CAT BKN — cukup **Nomor Soal** (dan target waktu opsional) serta header segmen/paket besar. **Dilarang keras** menampilkan *badge*/label sub-pola spesifik, nama pola deret/rumus, nomor pasal, petunjuk jebakan (`KECUALI`/`ceil`/`pembunuh subjek`), atau arah opsi TKP pada lembar soal maupun subjudul yang membocorkan metode pengerjaan. Acak urutan variasi sub-pola (*within-topic* pada Mode A; lintas segmen/tipe pada Mode B) agar peserta melatih deteksi pola secara nyata. **Pindahkan seluruh label sub-pola, pemicu pola, dan jebakan hanya ke Bagian II/III (Kunci Jawaban & Pembahasan)** untuk kebutuhan evaluasi *Cuotiben*. *(Pengecualian: Bagian 0 Playbook Mini dan PDF panduan teori seperti `panduan-tips-trik-skd-cpns-2026.pdf` tetap boleh mencantumkan label pola pada contoh pembahasan konsep).*
     - **Standar Kalibrasi Pengecoh HOTS (*Distractor Calibration*)**:
       - **TWK**: minimal 2–3 pengecoh per soal wajib terdengar positif/normatif secara permukaan sehingga peserta dipaksa menggunakan aturan konstitusi/EYD V/KBBI VI/konsep (bukan tebakan moral/sopan).
       - **TKP**: wajib memuat minimal 1 pengecoh **poin-4 yang sangat tipis dari poin-5** (melatih Tiga Saringan: wewenang/regulasi, ketuntasan akar masalah, urutan tindakan) serta gradasi tegas hingga poin 1.
       - **TIU**: wajib memuat variasi jebakan angka/logika nyata (hari ke-$k$, `ceil`, rasio terbalik, *bias sampel/kontrol*, XOR luar/dalam) beserta target detik per soal di kunci/pembahasan.
     - **Wajib verifikasi soal per soal secara independen** sebelum publikasi (hitung ulang seluruh matematika/deret/analitis dengan skrip/solver, cek ketepatan hukum/KBBI VI/EYD V untuk TWK, cek kejelasan tangga skor `5→1` TKP, pastikan keseimbangan kunci `A–E` tanpa siklus, konsistensi soal vs kunci vs pembahasan, serta inspeksi visual halaman PDF hasil render).
     - Perbarui daftar pada `output/README.md`, lalu commit dan push ke `origin/main` pada tugas yang sama.
