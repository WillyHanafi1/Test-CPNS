# Laporan Audit Independen & Perbaikan Final 21 Paket SKD CPNS 2026

**Tanggal:** 2 Desember 2026 · **Commit Basis Audit:** `0987f37` & `626d499` · **Commit Rilis:** `bd96e8d` · **Regulasi:** [KepmenPANRB Nomor 674 Tahun 2026](../../2026kepmenpanrb674.md)

---

## 1. Ringkasan Eksekutif & Status Akhir

- **Status Awal (per `0987f37`):** **CONDITIONAL GO** — secara teknis & struktur 674/2026 sudah 100% lulus, tetapi ditemukan **99/2.310 soal (4,29%)** perlu patch editorial/substansi (**50 valid dari 52 temuan `0987f37` + 49 temuan baru yang sebelumnya terlewat**) serta 16 paket memiliki blok submateri terpecah.
- **Status Akhir (pasca `bd96e8d` & penerbitan atomik DB):** **GO / SIAP TAYANG PENUH (Sign-Off Editorial & Teknis 21/21 Paket)**.
  - **99/99 soal** telah diperbaiki tuntas (**12 P0 Blocker + 42 P1 Mayor + 45 P2 Minor/Penempatan**), ditambah pembersihan **54 footer duplikat `Jawaban: X`** dan penyelarasan blok pada **16 paket (`#3–#8, #10–#18`)** sehingga **0 blok terpecah** di seluruh 21 paket.
  - **2 *false positive* dari `0987f37` dipertahankan utuh:** `20/5` (TWK Bahasa Indonesia — *"Untuk mempersingkat waktu"* sahih sebagai cacat kelogisan baku Badan Bahasa) dan `11/44` (TIU Deret Angka — pola bekerja pada nilai rasional pecahan $\frac{1}{3}, \frac{1}{2}$ sehingga tidak perlu bocoran petunjuk).
  - **Validasi Produksi:** `21/21` paket `db_matches_revision = True` (`mismatched_questions = 0` pada `2.310/2.310` soal PostgreSQL), `21/21` paket lulus `validate_question_pack.py --profile skd-2026` dengan **0 error, 0 warning** (termasuk 2 guard baru `equivalent_math_options` & `split_sub_category_blocks`), `1.089/1.089` gambar live `HTTP 200`, katalog publik `21/21 is_ready = True`, dan `pytest backend/tests/` **186 passed, 5 skipped**.

---

## 2. Verifikasi Silang terhadap Audit `0987f37` (52 Temuan)

| Kategori di `0987f37` | Jumlah | Dikonfirmasi Sama | Naik Severitas | Turun Severitas | False Positive |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Kritis (`P0`) | 10 | 7 (`7/6`, `9/5`, `16/32`, `16/53`*, `13/51`, `17/50`, `16/39`) | 0 | 3 → P1 (`9/37`, `14/56`, `13/49`) | 0 |
| Perlu Revisi (`P1`) | 22 | 15 | 1 → P0 (`12/87`) | 5 → P2 (`15/2`, `19/25`, `12/35`, `19/31`, `12/74`) | 1 (`20/5`) |
| Editorial (`P2`) | 10 | 9 | 0 | 0 | 1 (`11/44`) |
| Penempatan (`P2`) | 10 | 10 | 0 | 0 | 0 |
| **Total `0987f37`** | **52** | **41** | **1** | **8** | **2** |

*Catatan verifikasi:* (1) Pada `16/53`, selain ambiguitas `diskon 15% + 10%`, ditemukan cacat tambahan bahwa Opsi A (`$A>B$`) dan Opsi C (`$A-B>0$`) identik secara matematis; (2) Pada `19/9`, tenggat 10 hari kerja ke UPG memang sah secara nasional menurut **Peraturan KPK No. 2 Tahun 2019 Pasal 3 ayat (1) huruf a** jo. **Peraturan KPK No. 1 Tahun 2026** — cacat riilnya adalah salah kutip *"Pasal 5"* pada pembahasan & korpus referensi internal.

---

## 3. Log Lengkap 99 Soal yang Diperbaiki & Diterbitkan (12 P0 · 42 P1 · 45 P2)

Kolom **Nomor Lama → Baru** menunjukkan nomor soal sebelum dan sesudah penyelarasan blok `--group-by-blocks` pada 16 paket. Seluruh posisi huruf kunci (`score=5`) dipertahankan.

### A. 12 Cacat `P0 Blocker` — SELESAI

| No | Paket (Lama → Baru) | Sumber | Segmen / Submateri Akhir | Kunci | Ringkasan Perbaikan |
| ---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `P7 #6` | `0987f37` | TWK · Empat Konsensus Kebangsaan | **C** | Koreksi konsep NKRI: bedakan kedaulatan rakyat (Pasal 1 ayat 2) dari kewenangan absolut fiskal/moneter Pemerintah Pusat (Pasal 18 ayat 5 UUD 1945 & Pasal 10 UU 23/2014). |
| 2 | `P9 #5` | `0987f37` | TWK · Bahasa Indonesia | **C** | Tambahkan konteks pembatas eksplisit ('hanya rapat hari Senin') sehingga hanya Opsi C (tanpa koma pewatas) yang sah menurut EYD V. |
| 3 | `P18 #19` | **BARU** | TWK · Empat Konsensus Kebangsaan | **A** | Hapus klaim keliru 'sistem sentralistik' & pengambilalihan penuh daerah; selaraskan dengan NKRI desentralisasi (Pasal 18 UUD 1945) & koordinasi bencana nasional UU 24/2007. |
| 4 | `P6 #42 → #40` | **BARU** | TIU · Silogisme | **E** | Ubah P1 ke faktual + tambah premis jembatan peraih medali, serta lengkapi redaksi kunci E ('peraih medali kejuaraan nasional'). |
| 5 | `P13 #51 → #48` | `0987f37` | TIU · Soal Cerita | **D** | Tegaskan perhitungan target 15 jam dimulai sejak awal (100% beban) agar kebutuhan tambahan 2 relawan (D) tunggal dan tak bentrok dengan Opsi B (3 relawan). |
| 6 | `P16 #32` | `0987f37` | TIU · Silogisme | **D** | Hapus dikotomi palsu (tidak gagal ≠ lulus) dengan mengubah P1 menjadi 'Hanya pengguna yang telah berhasil verifikasi identitas...'. |
| 7 | `P16 #39` | `0987f37` | TIU · Analitis | **C** | Tegaskan pertanyaan menghitung setiap lintasan melewati rumah termasuk pengulangan agar 6 lintasan (C) tak ambigu dengan 4 rumah unik (A). |
| 8 | `P16 #53 → #54` | `0987f37` | TIU · Perbandingan Kuantitatif | **D** | Tegaskan diskon bertingkat 15% lalu 10% dari sisa harga, serta ganti Opsi C ($A-B>0$, identik dengan A $A>B$) menjadi pengecoh unik. |
| 9 | `P17 #50 → #47` | `0987f37` | TIU · Soal Cerita | **E** | Nyatakan baterai awal kosong, daya 3 jam awal belum dipakai, dan pengisian 5 jam lanjutan berlangsung linear dalam batas kapasitas baterai (640 km, E). |
| 10 | `P10 #69 → #74` | **BARU** | TKP · Anti Radikalisme | **D** | Pisahkan aspirasi damai dari terorisme/separatisme; ubah Skor 5 dari 'bersikap netral' menjadi verifikasi resmi + menolak tegas terorisme & separatisme; perbaiki Skor 3. |
| 11 | `P12 #86` | **BARU** | TKP · Profesionalisme | **C** | Ubah Skor 5 menjadi menolak tegas perintah suap, mengamankan bukti, dan melapor resmi ke pengawas internal/aparat berwenang (UU 31/1999 jo. 20/2001). |
| 12 | `P12 #87` | `0987f37` | TKP · Profesionalisme | **B** | Ubah Skor 5 menjadi deklarasi tertulis konflik kepentingan ke atasan/ketua pokja + ikut mekanisme recusal/mitigasi SOP pengadaan (Perpres 16/2018 jo. 12/2021, UU 30/2014). |

### B. 42 Cacat `P1 Mayor` — SELESAI

| No | Paket (Lama → Baru) | Sumber | Segmen / Submateri Akhir | Kunci | Ringkasan Perbaikan |
| ---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `P5 #14` | **BARU** | TWK · Integritas | **D** | Ganti anakronisme 'ditolak kartu kredit' dengan kisah biografis terverifikasi Mohammad Hatta tentang tabungan dan sepatu Bally. |
| 2 | `P10 #10` | `0987f37` | TWK · Bahasa Indonesia | **E** | Hapus pleonasme pada pengecoh A ('terus berinovasi secara berkelanjutan') agar hanya Opsi E yang tidak efektif. |
| 3 | `P10 #16` | **BARU** | TWK · Integritas | **E** | Perbaiki kronologi Buya Hamka Mei 1981: mundur dari Ketua Umum MUI karena menolak desakan pemerintah untuk mencabut fatwa MUI, bukan diminta menandatangani fatwa. |
| 4 | `P16 #7` | `0987f37` | TWK · Nasionalisme | **E** | Pisahkan perumusan Proklamasi 17 Agustus dari sidang PPKI 18 Agustus (mengesahkan UUD 1945, bukan menyusun; perancangan oleh BPUPKI). |
| 5 | `P16 #25` | `0987f37` | TWK · Empat Konsensus Kebangsaan | **A** | Perjelas pengecoh B agar jelas melanggar Pasal 36 UUD 1945 dalam dokumen resmi instansi sehingga kunci tunggal dan objektif. |
| 6 | `P19 #9` | `0987f37` | TWK · Integritas | **C** | Pertahankan Kunci C (10 hari kerja UPG sah nasional); perbaiki kutipan salah 'Pasal 5' menjadi Pasal 3 ayat (1) Peraturan KPK 2/2019 jo. Peraturan KPK 1/2026. |
| 7 | `P4 #53 → #35` | `0987f37` | TIU · Soal Cerita → **Analitis** | **D** | Ubah kuota wawancara menjadi 'paling banyak 3 kali formasi (maksimal 3 peserta yang memenuhi seluruh ambang batas)'. |
| 8 | `P5 #35 → #36` | **BARU** | TIU · Analitis | **C** | Ganti 'di sebelah kanan Maya' menjadi 'lebih ke kanan daripada Maya (di sisi kanan Maya)' agar posisi duduk konsisten dan unik. |
| 9 | `P5 #47 → #51` | **BARU** | TIU · Perbandingan Kuantitatif | **D** | Ganti pengecoh aljabar identik E ($X>-Y$ ≡ C $-X<Y$) menjadi $X=-Y$ (unik & salah). |
| 10 | `P7 #49 → #56` | `0987f37` | TIU · Deret Angka | **C** | Tambahkan suku awal pembeda (144, 24, 120, 30, 90, 45, ...) sehingga pola ÷6, ×5, ÷4, ×3, ÷2, ×1 memaksa Kunci C (45) secara unik. |
| 11 | `P8 #35` | `0987f37` | TIU · Penalaran Induktif | **E** | Selaraskan jumlah 5 kelompok/angkatan dengan 5 durasi uji dan perhalus simpulan batas manfaat setelah 6 jam. |
| 12 | `P8 #50 → #56` | **BARU** | TIU · Perbandingan Kuantitatif | **D** | Ganti pengecoh aljabar identik E ($X=1{,}5Y$ ≡ C $2X=3Y$) menjadi $X=Y$ (unik & salah). |
| 13 | `P9 #37` | `0987f37` | TIU · Silogisme | **B** | Ubah P3 deontik menjadi faktual ('Setiap anggota tim pengembangan telah menyelesaikan pelatihan...') & rapikan penomoran pembahasan. |
| 14 | `P9 #39` | **BARU** | TIU · Silogisme | **C** | Samakan domain predikat 'atlet' vs 'anggota kontingen nasional' agar tidak ada model tandingan ofisial non-atlet. |
| 15 | `P11 #34 → #35` | **BARU** | TIU · Silogisme | **A** | Ubah P1 deontik ('harus sudah') menjadi faktual ('Semua mahasiswa yang mengambil Metodologi Penelitian telah menyelesaikan Statistika Dasar'). |
| 16 | `P11 #36 → #34` | **BARU** | TIU · Analitis | **C** | Tegaskan graf berlaku dua arah dan setiap titik dilalui paling banyak sekali sehingga tepat 6 jalur sederhana (Kunci C). |
| 17 | `P13 #33 → #34` | `0987f37` | TIU · Penalaran Induktif | **D** | Masukkan kesetaraan intensitas naungan tajuk bersama curah hujan dan periode dalam rancangan pembanding pada Kunci D. |
| 18 | `P13 #48 → #54` | **BARU** | TIU · Perbandingan Kuantitatif | **B** | Ganti pengecoh aljabar identik E ($2A=2B$ ≡ A $A=B$) menjadi $2A=3B$ (unik & salah). |
| 19 | `P13 #49 → #46` | `0987f37` | TIU · Soal Cerita | **A** | Tambahkan tujuan eksplisit 'membeli paket croissant sebanyak-banyaknya sesuai anggaran'. |
| 20 | `P14 #38 → #32` | **BARU** | TIU · Silogisme | **B** | Tambatkan acuan waktu 'maksimal tiga bulan sejak proyek dimulai' agar tidak memicu konflik dengan opsi 'Tidak dapat disimpulkan'. |
| 21 | `P14 #56 → #51` | `0987f37` | TIU · Perbandingan Kuantitatif | **A** | Tambahkan syarat eksplisit 'tarif cetak per lembar sama tanpa biaya tetap'. |
| 22 | `P16 #37` | `0987f37` | TIU · Penalaran Induktif | **E** | Batasi Kunci E pada lokalisasi gangguan unit proses akhir/laminasi jalur B (hapus klaim subkomponen tak teruji) & seimbangkan panjang opsi. |
| 23 | `P17 #55 → #57` | **BARU** | TIU · Perbandingan Kuantitatif | **D** | Ganti pengecoh aljabar identik E ($2X<Y$ ≡ C $X<\frac{1}{2}Y$) menjadi $2X>3Y$ (unik & salah). |
| 24 | `P2 #72` | `0987f37` | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **A** | Gabungkan penghentian berbagi layar secara privat + pencatatan & pelaporan insiden keamanan informasi sesuai SOP/UU PDP pada Skor 5. |
| 25 | `P5 #95 → #99` | `0987f37` | TKP · Anti Radikalisme | **C** | Selaraskan Skor 5 dengan pemetaan data lokal, pelaksanaan pencegahan, & pemantauan indikator hasil; hapus pengawasan medsos tanpa wewenang dari Skor 3. |
| 26 | `P5 #96` | `0987f37` | TKP · Anti Radikalisme | **A** | Tegaskan penanganan keberatan pasien secara empatik sekaligus jaminan layanan setara tanpa diskriminasi pada Skor 5 agar tegas terpisah dari Skor 4. |
| 27 | `P6 #88` | **BARU** | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **D** | Ganti modifikasi desain internet tanpa izin menjadi penggunaan templat resmi/aset berlisensi terbuka dengan atribusi (UU Hak Cipta 28/2014). |
| 28 | `P6 #95` | **BARU** | TKP · Anti Radikalisme | **A** | Ubah Skor 5 keanggotaan ormas radikal terlarang menjadi verifikasi fakta + pelaporan melalui saluran pembinaan resmi/pimpinan (SKB 11 Menteri/UU 16/2017). |
| 29 | `P7 #86 → #97` | **BARU** | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **D** | Jadikan Skor 4 tetap menolak berbagi akun (merujuk pengalihan akses ke admin/atasan); turunkan penggunaan akun rekan ke Skor 2 & 1. |
| 30 | `P7 #91 → #100` | **BARU** | TKP · Profesionalisme | **E** | Ubah Skor 5 menjadi deklarasi resmi COI + kesiapan recusal/mitigasi, dan naikkan deklarasi + tunggu arahan (Skor 4) di atas evaluasi tanpa deklarasi (Skor 3). |
| 31 | `P7 #109 → #107` | `0987f37` | TKP · Anti Radikalisme | **D** | Hapus 'menunggu jika berlanjut'; ubah Skor 5 menjadi pelaporan segera lewat moderasi platform & saluran resmi serta edukasi non-menghakimi. |
| 32 | `P9 #83` | **BARU** | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **C** | Gabungkan pengamanan dokumen rapat rahasia terlebih dahulu + menghubungi staf IT pada Skor 5. |
| 33 | `P10 #68 → #78` | **BARU** | TKP · Anti Radikalisme | **D** | Konkretkan perilaku intoleran teramati di lingkungan & dahulukan klarifikasi/dialog berimbang sebelum eskalasi proporsional. |
| 34 | `P10 #71 → #79` | **BARU** | TKP · Anti Radikalisme | **B** | Perbaiki inversi Skor 1 (koordinasi aparat keamanan bukan skor 1); ganti Skor 1 dengan membatalkan dialog akibat tekanan. |
| 35 | `P11 #69 → #68` | `0987f37` | TKP · Anti Radikalisme | **D** | Konkretkan perilaku pelanggaran (ajakan pemaksaan/ujaran kebencian teramati) & jadikan Skor 5 verifikasi fakta + pelaporan proporsional. |
| 36 | `P12 #77` | **BARU** | TKP · Anti Radikalisme | **E** | Konkretkan agenda diskusi tertutup yang menyebarkan paham eksklusif menolak Pancasila; Skor 5 = verifikasi + penolakan tegas + lapor saluran resmi. |
| 37 | `P12 #80` | **BARU** | TKP · Anti Radikalisme | **E** | Perbaiki inversi Skor 1 (pelaporan akun penyebar konten radikal bukan skor 1); ganti Skor 1 dengan sikap abai/menghakimi siswa. |
| 38 | `P14 #86 → #92` | **BARU** | TKP · Anti Radikalisme | **A** | Konkretkan isi pamflet yang memuat ajakan pemaksaan keyakinan/penolakan Pancasila; Skor 5 = verifikasi bukti + lapor jalur resmi. |
| 39 | `P14 #104 → #110` | **BARU** | TKP · Pelayanan Publik | **C** | Prioritaskan layanan ramah lansia + verifikasi NIK/DTKS & bantu penerbitan Suket pengganti KTP Dukcapil pada Skor 5 di atas dispensasi tanpa KTP. |
| 40 | `P15 #101 → #96` | `0987f37` | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **B** | Perjelas dampak fatal (penghapusan basis data laporan) & prioritaskan pemulihan cadangan sistem bersama IT + pendampingan alur pada Skor 5. |
| 41 | `P19 #90` | **BARU** | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **C** | Tambahkan pencatatan & pelaporan insiden kebocoran data peradilan ke pengelola keamanan data/atasan pada Skor 5 (UU PDP 27/2022). |
| 42 | `P20 #68` | **BARU** | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi | **B** | Tambahkan pelaporan insiden pemotretan data kesehatan pasien ke penanggung jawab keamanan data/DPO pada Skor 5 (UU PDP 27/2022). |

### C. 45 Perbaikan `P2 Minor, Editorial & Penempatan` — SELESAI

| No | Paket (Lama → Baru) | Sumber | Segmen / Submateri Akhir | Kunci | Ringkasan Perbaikan |
| ---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `P6 #22` | `0987f37` | TWK · Empat Konsensus Kebangsaan | **A** | Ganti frasa 'warga yang tidak memiliki agama resmi' menjadi 'penghayat kepercayaan' sesuai Putusan MK 97/PUU-XIV/2016. |
| 2 | `P12 #28` | **BARU** | TWK · Integritas | **A** | Selaraskan skenario penyelidik KPK dengan tata kelola benturan kepentingan (melapor tertulis & menarik diri sesuai UU 30/2014 & Perdewas KPK 3/2021). |
| 3 | `P13 #12` | `0987f37` | TWK · Empat Konsensus Kebangsaan | **A** | Hilangkan pengulangan fakta pada pernyataan 2–4 dengan membedakan kewenangan pemberi keputusan, pertimbangan DPR/MA (Pasal 14 ayat 1–2), & akibat hukumnya. |
| 4 | `P15 #2` | `0987f37` | TWK · Bahasa Indonesia | **A** | Hematkan Kunci A & lengkapi pembahasan penolakan konjungsi korelatif tak baku pada Opsi B–E. |
| 5 | `P19 #25` | `0987f37` | TWK · Bahasa Indonesia | **E** | Pertegas cacat kesejajaran/konjungsi korelatif pada pengecoh D & perjelas pembahasan. |
| 6 | `P20 #27` | `0987f37` | TWK · Bela Negara | **A** | Lengkapi rujukan langsung Pasal 7 ayat (3) UU No. 3 Tahun 2002 tentang Pertahanan Negara bersama UU 23/2019. |
| 7 | `P2 #32` | **BARU** | TIU · Penalaran Induktif | **C** | Perjelas dua kelompok mana di antara tiga kelompok yang saling menukar jarum pada stimulus. |
| 8 | `P4 #51 → #55` | **BARU** | TIU · Soal Cerita | **C** | Tambahkan syarat eksplisit 'tarif cetak per buku sama tanpa biaya tetap'. |
| 9 | `P6 #46 → #48` | `0987f37` | TIU · Deret Angka | **A** | Tampilkan suku awal sebagai pecahan eksplisit (1/1, 6/2, ...) agar aturan pembilang & penyebut transparan. |
| 10 | `P8 #31` | `0987f37` | TIU · Analitis | **A** | Perjelas petunjuk 4 posisi baris-kolom Charly–Fiandi–Gilang tanpa mengubah solusi unik Kunci A. |
| 11 | `P8 #37` | `0987f37` | TIU · Silogisme | **B** | Samakan predikat izin ('tidak diizinkan') antara premis dan Kunci B. |
| 12 | `P10 #37 → #38` | `0987f37` | TIU · Silogisme | **D** | Sempurnakan redaksi Kunci D menjadi 'Status kepemilikan tiket VIP Rina belum dapat dipastikan.' sesuai pembahasan. |
| 13 | `P10 #52 → #42` | **BARU** | TIU · Berhitung | **A** | Ganti pecahan campuran tak baku $1\frac{5}{3}$ pada pengecoh D menjadi $2\frac{1}{3}$. |
| 14 | `P11 #46` | `0987f37` | TIU · Deret Angka | **D** | Tampilkan suku ketiga sebagai 13/13 secara eksplisit agar aturan pembilang & penyebut terbaca tanpa representasi tersembunyi. |
| 15 | `P12 #35 → #37` | `0987f37` | TIU · Penalaran Induktif | **E** | Perhalus pembahasan induktif: pola konsisten dengan efek tertunda dan tetap memerlukan kelompok pembanding. |
| 16 | `P14 #34 → #38` | `0987f37` | TIU · Penalaran Induktif | **D** | Perbaiki typo pada Kunci D ('pengecer beres balok' → 'pengangkutan ke pengecer dengan armada berpendingin es balok'). |
| 17 | `P14 #44 → #49` | **BARU** | TIU · Perbandingan Kuantitatif | **D** | Ubah definisi A menjadi frasa nominal baku ('Sisa persediaan kaus Bu Ijah'). |
| 18 | `P15 #54` | **BARU** | TIU · Soal Cerita | **E** | Tambahkan satuan 'hari' pada kelima opsi jawaban. |
| 19 | `P16 #38` | **BARU** | TIU · Penalaran Induktif | **B** | Perbaiki redaksi 'diuji lintas Desember' → 'membandingkan data Desember tahun-tahun sebelumnya' & seimbangkan panjang opsi. |
| 20 | `P17 #41 → #42` | **BARU** | TIU · Silogisme | **B** | Samakan predikat izin/akses antara premis dan Kunci B. |
| 21 | `P17 #49 → #36` | `0987f37` | TIU · Soal Cerita → **Analitis** | **E** | Relabel submateri Soal Cerita → Analitis (operasi utama pengurutan skor & pemecah seri). |
| 22 | `P17 #51 → #35` | `0987f37` | TIU · Soal Cerita → **Analitis** | **A** | Relabel submateri Soal Cerita → Analitis (operasi utama penyaringan pelamar berbasis dua ambang batas). |
| 23 | `P19 #31` | `0987f37` | TIU · Penalaran Induktif | **E** | Perbaiki alasan penolakan Opsi A di pembahasan & bingkai Kunci E sebagai hipotesis kerja paling konsisten untuk diuji. |
| 24 | `P4 #82 → #90` | **BARU** | TKP · Anti Radikalisme | **E** | Tulis ulang ke skenario autentik Anti Radikalisme (menolak intimidasi/pemaksaan paham ekstrem di tempat kerja; kuota AR Paket 4 terjaga 6). |
| 25 | `P4 #83 → #82` | **BARU** | TKP · Anti Radikalisme → **Profesionalisme** | **C** | Relabel Anti Radikalisme → Profesionalisme (netralitas politik kerja di jam operasional). |
| 26 | `P4 #84 → #91` | **BARU** | TKP · Anti Radikalisme | **D** | Tulis ulang ke skenario autentik Anti Radikalisme (menangani pemaksaan materi intoleran/anti-Pancasila di kelas; kuota AR Paket 4 terjaga 6). |
| 27 | `P4 #87 → #94` | `0987f37` | TKP · Anti Radikalisme | **E** | Tulis ulang ke skenario autentik Anti Radikalisme (menolak pengucilan rekan kerja karena perbedaan keyakinan; kuota AR Paket 4 terjaga 6). |
| 28 | `P5 #90 → #72` | `0987f37` | TKP · Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi → **Profesionalisme** | **E** | Relabel Adaptasi TIK → Profesionalisme & pertegas Skor 5 menampilkan seluruh data kinerja termasuk indikator menurun. |
| 29 | `P5 #97` | `0987f37` | TKP · Anti Radikalisme | **D** | Tulis ulang ke skenario autentik Anti Radikalisme (menolak provokasi ekstrem pemboikotan program negara; kuota AR Paket 5 terjaga 6). |
| 30 | `P5 #99 → #95` | `0987f37` | TKP · Anti Radikalisme → **Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi** | **D** | Relabel Anti Radikalisme → Adaptasi TIK (verifikasi hoaks digital kanal lingkungan). |
| 31 | `P7 #107 → #106` | `0987f37` | TKP · Anti Radikalisme | **E** | Tulis ulang ke skenario autentik Anti Radikalisme (menolak pemaksaan aturan ideologis eksklusif & pengucilan; kuota AR Paket 7 terjaga 6). |
| 32 | `P7 #110 → #82` | `0987f37` | TKP · Anti Radikalisme → **Jejaring Kerja** | **A** | Relabel Anti Radikalisme → Jejaring Kerja (mediasi perbedaan desain program tim). |
| 33 | `P8 #107` | `0987f37` | TKP · Anti Radikalisme | **C** | Tulis ulang ke skenario autentik Anti Radikalisme (menangani intimidasi & pembungkaman keyakinan sah di forum; kuota AR Paket 8 terjaga 6). |
| 34 | `P8 #108 → #99` | `0987f37` | TKP · Anti Radikalisme → **Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi** | **E** | Relabel Anti Radikalisme → Adaptasi TIK (literasi & verifikasi sumber informasi daring). |
| 35 | `P10 #66 → #68` | **BARU** | TKP · Anti Radikalisme → **Sosial Budaya** | **E** | Relabel Anti Radikalisme → Sosial Budaya (pencegahan generalisasi wilayah dalam rapat). |
| 36 | `P10 #107 → #105` | **BARU** | TKP · Profesionalisme | **B** | Pertajam batas informasi publik pengadaan & rujukan kanal resmi PPID/ketua pokja pada Skor 5 vs Skor 4. |
| 37 | `P11 #67 → #73` | **BARU** | TKP · Anti Radikalisme → **Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi** | **D** | Relabel Anti Radikalisme → Adaptasi TIK (etika konten media sosial instansi). |
| 38 | `P11 #81 → #87` | **BARU** | TKP · Pelayanan Publik | **A** | Pertajam Skor 5 (minta maaf, koordinasi tukar hidangan, pastikan kenyamanan pelanggan) vs Skor 4. |
| 39 | `P12 #74` | `0987f37` | TKP · Anti Radikalisme | **D** | Pertajam langkah teramati Skor 5 (hentikan generalisasi spesifik, minta fakta objektif, jaga giliran bicara setara) vs Skor 4. |
| 40 | `P15 #83 → #86` | **BARU** | TKP · Anti Radikalisme → **Pelayanan Publik** | **E** | Relabel Anti Radikalisme → Pelayanan Publik (layanan inklusif non-diskriminatif kepada pelanggan). |
| 41 | `P15 #85 → #80` | **BARU** | TKP · Anti Radikalisme | **E** | Ubah frasa konfrontatif 'secara keras' pada Skor 4 menjadi 'secara tegas, tetapi tertib'. |
| 42 | `P15 #86 → #85` | **BARU** | TKP · Anti Radikalisme | **E** | Tulis ulang ke skenario autentik Anti Radikalisme (menolak polarisasi slogan eksklusif anti-kebinekaan di kantor; kuota AR Paket 15 terjaga 6). |
| 43 | `P16 #74` | **BARU** | TKP · Anti Radikalisme | **C** | Tulis ulang ke skenario autentik Anti Radikalisme (membina staf yang menyebarkan hasutan kebencian/kekerasan antarkelompok; kuota AR Paket 16 terjaga 6). |
| 44 | `P16 #80` | **BARU** | TKP · Anti Radikalisme → **Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi** | **E** | Relabel Anti Radikalisme → Adaptasi TIK (verifikasi video hoaks media sosial). |
| 45 | `P17 #82 → #91` | **BARU** | TKP · Anti Radikalisme | **E** | Tulis ulang ke skenario autentik Anti Radikalisme (memverifikasi & melaporkan propaganda kekerasan ekstrem di medsos; kuota AR Paket 17 terjaga 6). |

---

## 4. Perbaikan Non-Soal, Penguatan Validator & Bukti Rilis Produksi

1. **Dokumen Pengetahuan & Referensi:**
   - `backend/knowledge/tiu_materi.md` baris 17: koreksi typo KaTeX `$A_1 \times B_1 = A_2 \times B_2$`.
   - `docs/question-authoring/references/korpus_twk_tkp_lengkap.md` baris 77: koreksi rujukan gratifikasi UPG menjadi **Pasal 3 ayat (1) Peraturan KPK No. 2/2019 jo. Peraturan KPK No. 1/2026**.
2. **Penjaga Anti-Regresi Baru (`scripts/validate_question_pack.py` & `backend/tests/test_question_pack_validator.py`):**
   - `equivalent_math_options` (`ERROR`): mendeteksi otomatis opsi persamaan/pertidaksamaan linear ekuivalen menggunakan aritmetika rasional eksak (`Fraction`).
   - `split_sub_category_blocks` (`WARNING`): mendeteksi pemecahan blok `sub_category` lintas nomor pada paket penuh `--profile skd-2026`.
3. **Verifikasi Produksi & Pengujian Akhir:**
   - **PostgreSQL Live:** `active_packs = 21`, `total_rev_questions = 2.310`, `total_db_questions = 2.310`, `mismatched_questions = 0` (`db_matches_revision = True` 21/21).
   - **Live API:** `GET https://tocpns.my.id/health` (`200 OK`, `db: ok`, `redis: ok`); `GET https://tocpns.my.id/api/v1/packages?limit=100` (`21/21` `is_ready = True`, `question_count = 110`).
   - **Media & Validator:** `1.089/1.089` URL gambar `HTTP 200`; `21/21` paket `0 error, 0 warning` pada `--profile skd-2026`; `pytest backend/tests/` **186 passed, 5 skipped**.

### Tabel Revisi Aktif Produksi (21 Paket)

| Paket | Status | Soal Diubah | Nomor Diselaraskan | Revision ID (8 awal) | SHA-256 (16 awal) |
| ---: | :---: | ---: | ---: | :---: | :--- |
| 1 | Tetap (Bersih) | 0 | 0 | `03a3e0f8` | `d20addc0d82dd0b3` |
| 2 | Diterbitkan | 2 | 0 | `42c30919` | `9ad68984c20b739d` |
| 3 | Diterbitkan | 0 | 29 | `cc13458d` | `16b1a0e5571efd70` |
| 4 | Diterbitkan | 9 | 48 | `7f7f3661` | `6de785d11efe4e5f` |
| 5 | Diterbitkan | 15 | 57 | `f330b26a` | `7469702bc7659ea5` |
| 6 | Diterbitkan | 9 | 28 | `066a8ccd` | `78d7de319c3561a2` |
| 7 | Diterbitkan | 9 | 59 | `bc067c13` | `2ee817475fd1564a` |
| 8 | Diterbitkan | 7 | 54 | `644e0e2c` | `19bfa3e7c0d06654` |
| 9 | Diterbitkan | 8 | 0 | `b944cecd` | `75c033a3e5be34b0` |
| 10 | Diterbitkan | 14 | 58 | `f4566108` | `5a9120d46de25b9a` |
| 11 | Diterbitkan | 8 | 58 | `b71dd3cf` | `3e399f46c07c3c19` |
| 12 | Diterbitkan | 10 | 14 | `6e5721ff` | `1fb16023ab11dbcc` |
| 13 | Diterbitkan | 5 | 14 | `ab5e6dee` | `e435fafed720a72a` |
| 14 | Diterbitkan | 10 | 53 | `30987bb7` | `d20e256f4200aafd` |
| 15 | Diterbitkan | 11 | 47 | `71783fdf` | `d5d54c800c16c2c4` |
| 16 | Diterbitkan | 12 | 14 | `666c1a54` | `6670e5120ab47fe3` |
| 17 | Diterbitkan | 8 | 48 | `89fe02f1` | `ad4f0a818c506a49` |
| 18 | Diterbitkan | 5 | 49 | `b9452df7` | `b835ec66b076bd84` |
| 19 | Diterbitkan | 4 | 0 | `78e8c3bf` | `69a0a2e38bc557d5` |
| 20 | Diterbitkan | 2 | 0 | `df47d6cd` | `3a2a3dada2412712` |
| 21 | Tetap (Bersih) | 0 | 0 | `9f5b9bc6` | `3413cbc4eaba694c` |
