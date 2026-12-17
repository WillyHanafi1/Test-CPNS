# Audit waktu pengerjaan dan rencana laporan setelah ujian

17 Desember 2026 · TOCPNS · Audit awal `main` pada [0e22521](https://github.com/WillyHanafi1/Test-CPNS/commit/0e225219e700a5de15907518898eee1cacb4c92d)

Catatan setelah implementasi P0–P3 tersedia di [spesifikasi dan hasil verifikasi](exam-activity.md). Temuan, nomor baris dan status rilis di bawah ini menggambarkan kondisi saat audit awal. Uji kegunaan dengan peserta dan pengamatan produksi tetap memerlukan data setelah rilis.

[Kondisi saat ini](#1-apa-yang-sudah-tersedia) · [Definisi waktu](#2-arti-waktu-dan-perpindahan) · [Temuan](#3-temuan-yang-memengaruhi-keputusan) · [Rancangan](#4-rancangan-pengalaman-peserta) · [Aturan dan data](#5-aturan-pemilihan-soal-dan-kontrak-data) · [Tahapan](#6-urutan-implementasi) · [Pengujian](#7-verifikasi-dan-ukuran-keberhasilan)

## Keputusan produk

**Pertahankan Hasil sebagai ringkasan sesi.** Dekat skor, tampilkan satu temuan yang bisa diperiksa dan satu tombol untuk membuka soal terkait. Di bawahnya, sediakan rincian waktu dan urutan kunjungan yang bisa dibuka. Pembahasan menjelaskan keputusan peserta pada satu soal. Statistik tetap untuk perkembangan antarsesi.

Kebutuhan yang paling mendesak adalah membantu peserta menjawab tiga pertanyaan berikut.

1. **Ke mana waktuku pergi?** Tampilkan waktu ujian terpakai, waktu soal terlihat, pembagian segmen dan waktu kunjungan ulang.
2. **Keputusan mana yang perlu kuperiksa?** Hubungkan waktu dengan poin dan nomor soal. Contohnya, soal TIU yang memakan waktu lama dan tetap salah, atau pilihan awal yang bernilai lebih tinggi.
3. **Apa yang perlu kucoba pada latihan berikutnya?** Berikan satu saran dengan bukti dan tautan ke soal. Setelah cukup sesi, bantu peserta mengecek apakah pola itu berulang.

**Tunda halaman ringkasan baru.** Halaman Hasil sudah melayani tugas ini dan dapat dibuka kembali dari Riwayat. Menambah satu langkah setelah pengumpulan menambah jarak ke skor dan pembahasan. Pertimbangkan halaman analisis tersendiri hanya jika peserta benar-benar perlu menjelajah seluruh soal, mengurutkan beberapa kolom, atau membandingkan sesi dan rincian lipat terbukti menyulitkan.

## 1. Apa yang sudah tersedia

### Status rilis

| Bukti | Arti bagi peserta |
|---|---|
| [Deploy 34e7968 berhasil](https://github.com/WillyHanafi1/Test-CPNS/actions/runs/49848789206) | Revisi ini sudah berisi waktu aktif, ritme, urutan kunjungan, dampak revisi, lima soal terlama dan aktivitas per soal di Pembahasan. Ini deploy sukses terakhir yang ditemukan saat audit. |
| [CI 0e22521 berhasil](https://github.com/WillyHanafi1/Test-CPNS/actions/runs/49870540957) | Di `main` sudah ada evaluasi strategi, analisis lintas sesi, pembanding peserta, analisis butir admin dan perbaikan sinkronisasi. |
| [Deploy 77454a7 gagal](https://github.com/WillyHanafi1/Test-CPNS/actions/runs/49866243019) dan [deploy 0e22521 gagal](https://github.com/WillyHanafi1/Test-CPNS/actions/runs/49871618865) | Pada deploy terbaru, pemeriksaan skema produksi menghentikan proses sebelum build. Kepala migrasi lokal adalah `c91f4d2e8a31`. Belum ada bukti bahwa seluruh fitur di `main` sudah aktif bagi peserta. |

Status di atas berasal dari GitHub Actions dan kode. Audit ini tidak memeriksa database atau sesi peserta di server. Rilis manual setelah workflow bisa mengubah keadaan aktual. Urusan rilis dan peningkatan produk perlu dilacak terpisah.

### Peta layar pada revisi yang diaudit

| Lokasi | Yang sudah bisa dilihat | Yang masih sulit |
|---|---|---|
| [Hasil](../frontend/src/features/exam/Results.tsx#L177) · `/session/{id}/result` | Skor, ambang per segmen, pembahasan, ulangi, peringkat sesuai ketersediaan. [Pola pengerjaan](../frontend/src/features/exam/ExamAnalysis.tsx#L287) menampilkan waktu, dampak revisi, evaluasi, filter, ritme, lima terlama dan urutan kunjungan. | Panel panjang muncul setelah tombol utama. Saran menuju panduan umum. Sulit langsung menemukan kelompok soal yang melandasi saran. |
| [Pembahasan](../frontend/src/features/exam/Results.tsx#L358) · `/session/{id}/review` | Filter status, segmen, paling lama, direvisi, pernah ragu dan sempat dilewati. [Detail soal](../frontend/src/features/exam/ExamAnalysis.tsx#L534) berisi durasi aktif, kunjungan pertama dan ulang, waktu hingga pilihan pertama, waktu sesudahnya, urutan pilihan, delta dan pembanding bila tersedia. | Belum ada urutan aksi per kunjungan. Satu filter utama tidak dapat menyatakan kombinasi seperti “lama dan salah”. |
| [Statistik & Topik](../frontend/src/app/analytics/page.tsx#L429) · `/analytics` | Maksimal 20 sesi teranalisis, tren 10 terakhir, matriks kecepatan dan penguasaan, profil, dampak revisi dan rencana latihan. | Angka rata-rata perlu penyebut. Sampel kecil bisa memicu rekomendasi tegas. Laporan sesi baru bisa terlambat masuk. |
| [Analitik admin](../frontend/src/components/admin/ItemQualityPanel.tsx) | Kesukaran, daya pembeda, distribusi pilihan, waktu, ragu dan revisi per butir. | Ini alat pengelola soal. Peserta cukup menerima pembanding agregat yang memenuhi syarat. |

### Alur data yang perlu dipertahankan

- [Runner](../frontend/src/features/exam/Runner.tsx#L145), [hook](../frontend/src/features/exam/useExamActivity.ts#L26) dan [pencatat](../frontend/src/features/exam/activity.ts#L180) bekerja dengan waktu monoton browser yang dikaitkan ke sisa waktu server. Sampel berkala 15 detik, penyimpanan lokal tertunda dan sinkronisasi berkala 60–90 detik saat antrean jawaban kosong. Pergantian soal tidak memicu request aktivitas per klik.
- Tab tersembunyi, daftar soal yang menutup layar, dialog selesai dan pengumpulan menjeda pencatat. Membaca, membiarkan tab terlihat dan memperbesar gambar soal dapat tetap terhitung. Countdown resmi tetap berjalan. Pratinjau dan sesi lama tanpa waktu mulai tidak direkam.
- [Server](../backend/services/exam_activity.py#L57) membatasi kiriman, memeriksa penulis, urutan dan kiriman ulang. Batasnya 512 interval dan 48 KiB per kiriman, 4.096 interval per sesi. Pengiriman akhir punya tenggang 10 menit dari waktu yang lebih awal antara pengumpulan dan tenggat. Menutup tab sebelum sinkronisasi masih bisa menghilangkan catatan terakhir.
- [Penilaian](../backend/services/exams.py#L308) memakai jawaban yang diterima server dan bobot pada revisi paket. [Laporan](../backend/api/v1/endpoints/exam.py#L140) hanya untuk pemilik setelah status `finished`. Sisa catatan sudah bisa dikirim saat `processing`. Analitik tidak boleh mengubah autosave, skor, kelulusan, peringkat atau kecepatan pengumpulan.
- [Pembanding](../backend/services/item_analytics.py#L316) memakai percobaan selesai pertama tiap akun pada revisi yang sama, mengeluarkan pemilik dan membutuhkan setidaknya 20 peserta lain per metrik. Median hanya memakai waktu positif dari catatan lengkap. Persentase poin maksimal juga menghitung jawaban kosong dalam penyebut. Ukuran kedua sampel bisa berbeda.

## 2. Arti waktu dan perpindahan

| Pertanyaan | Sumber dan definisi | Kesiapan |
|---|---|---|
| Berapa waktu ujian yang terpakai? | `elapsed_ms` dari awal sampai pengumpulan atau tenggat, mana yang lebih dulu. Termasuk jeda. | Sudah ada saat analisis tersedia. |
| Berapa lama soal 42 terlihat? | `active_ms` menjumlahkan semua interval terlihat pada soal 42. | Sudah ada. Gunakan istilah “waktu soal terlihat” agar tidak menyiratkan fokus mental. |
| Berapa lama sampai pertama memilih? | `first_answer_ms` adalah akumulasi waktu aktif soal itu hingga pilihan pertama. Bisa melintasi beberapa kunjungan. | Sudah ada. Tampilkan tanda pisah jika belum memilih. |
| Berapa lama sebelum berpindah? | `visits.push([nomor, mulai, durasi_aktif])`. Setiap kunjungan punya durasi sendiri. Pindah nomor menutup kunjungan. | Sudah ada di urutan pengerjaan. Bisa menambah median durasi kunjungan yang diikuti nomor berbeda. |
| Berapa kali pindah? | Jumlah `buckets[].moves`. Untuk urutan 1 → 2 → 1 ada tiga kunjungan, dua perpindahan dan satu soal dibuka ulang. | Sudah ada per 10 menit. Tambahkan total dan label satuan yang jelas. |
| Berapa lama setelah memilih sampai meninggalkan soal? | `after_answer_ms` sekarang menjumlahkan semua waktu aktif sesudah pilihan pertama, termasuk kunjungan ulang. | Untuk pertanyaan ini, hitung per kunjungan dari interval mentah hingga akhir kunjungan setelah pilihan terakhir pada kunjungan tersebut. |
| Berapa waktu yang habis di daftar soal atau saat memuat soal berikutnya? | Log versi 1 tidak mencatat alasan jeda, waktu klik navigasi dan saat konten tujuan siap. | Belum terukur. Jika dibutuhkan, ukur terpisah pada fase opsional. |

### Mengapa selisih dua waktu mulai bisa menyesatkan

Uji langsung [`summarize()`](../backend/services/exam_activity.py#L125) menghasilkan **laporan identik** dari dua riwayat berikut. Waktu dalam detik dari awal sesi, dengan A bernilai 5 dan B bernilai 0.

| Waktu | Riwayat A | Riwayat B |
|---|---|---|
| 0–20 | Soal 1, memilih A pada detik 20 | Sama |
| 20–60 | Soal 1 terlihat 5 detik, jeda 30 detik, terlihat lagi 5 detik | Soal 1 terlihat 10 detik, lalu jeda 30 detik |
| 60–70 | Soal 2, keluar tanpa memilih | Sama |
| 70–78 | Kembali ke soal 1, memilih B | Sama |

Keduanya menghasilkan 78 detik terpakai, 48 detik terlihat, dua perpindahan. Soal 1 terlihat 38 detik, terdiri dari 30 detik pada kunjungan pertama dan 8 detik pada kunjungan kedua. Sesudah pilihan pertama ada 18 detik aktif, tetapi hanya 10 detik di kunjungan pertama. Selisih pilihan A ke B adalah −5 poin.

Jeda 30 detik terjadi di tempat berbeda. Mengurangi durasi aktif dari selisih waktu mulai akan memberi angka 30 detik untuk keduanya. Menyebut angka itu “lama pindah soal” akan menyesatkan. Untuk peserta, **durasi kunjungan sebelum pindah** lebih berguna dan sudah terukur. Untuk tim produk, waktu menu terbuka dan latensi tampilan perlu instrumen berbeda.

## 3. Temuan yang memengaruhi keputusan

### Uji tampilan dengan 110 soal

Chromium lokal, Next dalam mode pengembangan, data sintetis dari `summarize()`, API disimulasikan. Sesi memiliki 110 kunjungan, 6 soal direvisi, 13 pernah ragu, 3 saran dan 9 interval ritme. Semua segmen melewati ambang contoh. Daftar kunjungan masih tertutup.

| Lebar × tinggi layar | Awal judul Pola pengerjaan | Tinggi panel | Posisi Urutan pengerjaan dari atas |
|---|---:|---:|---:|
| 1280 × 800 | 704 px | 1.293 px | 1.919 px |
| 390 × 844 | 866 px | 2.616 px | 3.416 px |
| 320 × 680 | 981 px | 2.980 px | 3.871 px |

Ketiga lebar tidak mengalami luapan horizontal. Pada 390 px, judul analisis berada di bawah layar pertama. Urutan kunjungan baru terlihat sekitar empat tinggi layar dari atas. Angka ini menjelaskan keputusan tata letak untuk kasus uji tersebut. Belum ada pengamatan perilaku peserta nyata.

### Masalah yang berhasil direproduksi

| ID | Kasus dan hasil saat ini | Perbaikan dan kriteria penerimaan |
|---|---|---|
| A1 | Buka `review?filter=changed&question=q35` sambil menahan respons analisis. Muncul “Tak ada soal yang cocok” dan parameter soal hilang sementara. Saat respons sukses, soal 35 kembali. Pada `analysis: null` atau 503, pilihan filter aktivitas tersembunyi sementara daftar kosong. | [ReviewView](../frontend/src/features/exam/Results.tsx#L401) perlu membedakan memuat, absen, gagal, parsial dan siap. Pertahankan nomor tujuan dan tampilkan pembahasan resmi. Tawarkan coba lagi saat gagal. Pesan kosong hanya setelah filter yang valid selesai dievaluasi. |
| A2 | Lima soal terlama seluruhnya TIU. Memilih TWK setelah “Paling lama” menampilkan nol walau ada 30 soal TWK dengan waktu positif. | [Lima terlama](../frontend/src/features/exam/ExamAnalysis.tsx#L145) sekarang dipilih secara global. Batasi ke segmen dahulu, urutkan waktu positif menurun lalu nomor menaik, ambil maksimal lima. Samakan label, jumlah dan urutan navigasi. |
| A3 | Dua puluh soal masing-masing 30 detik, seluruhnya benar. Label “Tertahan di sebagian soal” muncul karena lima dari 20 selalu mengambil sedikitnya 25% waktu. | [Aturan konsentrasi](../backend/services/exam_insights.py#L235) perlu pembanding terhadap distribusi normal peserta. Hapus label berbasis porsi saja. Jika waktunya semua sama, jangan simpulkan ada hambatan. |
| A4 | Tiga TWK salah, masing-masing 20 detik. [Aturan saran](../backend/services/exam_insights.py#L320) memakai jumlah waktu salah ≥60 detik sehingga memberi saran membatasi waktu sekaligus menambah waktu baca. | Saran batas waktu memerlukan bukti soal lambat satu per satu. Untuk kasus ini hanya sarankan pemeriksaan kata kunci. Hitung jumlah sesuai segmen pada judul. |
| A5 | Empat soal sempat dilewati, tiga dijawab kemudian, ketiganya salah. Label “Strategis melewati soal” tetap muncul. | [Aturan melewati](../backend/services/exam_insights.py#L257) perlu menjelaskan hasilnya. Gunakan “3 dari 4 dijawab kembali, 0 meraih poin maksimal”. Hindari pujian yang hanya berdasarkan jumlah terisi. |
| A6 | Satu pilihan lokal B selama 12 detik, tanpa jawaban resmi. Laporan parsial, `first_answers=1`, `final=null`. Pada uji terpisah, satu interval 10 detik menjelang akhir 100 menit dengan jawaban cocok bisa mendapat `complete=true`. | Bedakan pilihan pertama yang terekam, jawaban yang dinilai dan cakupan pengamatan. Sinkron lengkap tidak membuktikan seluruh waktu terekam. Jangan menyebut selisih sebagai waktu terbuang atau menyamakan data absen dengan nol. |
| A7 | Sesi 10 menit 1 detik, satu perpindahan pada detik terakhir. [Rumus grafik](../frontend/src/features/exam/ExamAnalysis.tsx#L158) menghasilkan 60 pindah/menit untuk potongan satu detik. Grafik memampatkan interval utama. | Untuk interval sangat pendek tampilkan hitungan dan durasi saja. Keluarkan dari skala laju. Pertahankan perbandingan strategi hanya pada minimal dua interval 10 menit penuh. |

### Risiko lain dari pemeriksaan kode

- **Sampel kecil.** [Tes yang ada](../backend/tests/test_advanced_analytics.py#L153) memang mengharapkan prioritas TIU dari satu soal. [Rekomendasi](../backend/services/behavior_analytics.py#L396) tidak mensyaratkan beberapa soal per topik. Label berulang sudah punya syarat tiga sesi berbeda. Pertahankan syarat itu dan tampilkan jumlah soal serta sesi untuk rekomendasi topik.
- **Penyebut berbeda.** [Rata-rata tren](../backend/services/behavior_analytics.py#L125) membagi waktu aktif dengan jumlah baris soal tercatat, termasuk kemungkinan waktu nol. Matriks memakai waktu positif dari sesi lengkap. Soal kosong yang sempat terlihat ikut menyumbang nol poin. Soal tanpa rekaman absen dari matriks. Bandingkan metrik dengan cakupan setara.
- **Revisi parsial.** [Server](../backend/services/exam_activity.py#L179) hanya menghitung delta jika pilihan terakhir cocok dengan jawaban resmi. Selama data parsial, riwayat awal tetap bisa hilang. [Panel](../frontend/src/features/exam/ExamAnalysis.tsx#L348) masih menonjolkan total bersih. Nol bisa berarti tidak ada revisi, revisi saling menutup, atau bukti kurang.
- **Keterlambatan.** Hasil dapat menghitung ringkasan saat dibuka. Untuk sesi lain, [Beat](../backend/core/celery_app.py#L52) menjadwalkan [maksimal 50 sesi](../backend/core/tasks.py#L465) tiap tiga menit. Bila 1.000 sesi sudah siap sekaligus dan semuanya hanya menunggu jalur ini, diperlukan minimal 20 putaran. Ini perkiraan kapasitas penjadwalan. Cache statistik pribadi 60 detik dan pembanding hingga lima menit menambah kemungkinan selisih tampilan.
- **Privasi dan keterbacaan.** [Pemberitahuan privasi](../frontend/src/app/privacy/page.tsx#L69) menjelaskan rekaman pribadi. Perjelas pemakaian agregat anonim bagi peserta dan admin, serta masa simpan log mentah. Bukti untuk beberapa label masih bergantung pada atribut `title`, yang sulit dibaca di layar sentuh.

## 4. Rancangan pengalaman peserta

### Pilihan penempatan

| Pilihan | Kelebihan | Biaya bagi peserta | Keputusan |
|---|---|---|---|
| Tambah seluruh detail langsung di Hasil | Semua angka satu tempat | Waktu menggulir makin panjang di ponsel | Ringkas tampilan awal, lipat rincian |
| Semua analisis di Pembahasan | Dekat dengan isi dan alasan jawaban | Sulit memilih titik awal dari 110 soal | Pakai untuk bukti per soal |
| Halaman ringkasan baru setelah ujian | Ruang untuk tabel dan eksplorasi | Menambah tujuan yang tumpang tindih dengan Hasil dan Statistik | Tunda, jangan sisipkan sebelum skor |
| Hasil → kelompok pembahasan → Statistik | Satu tindakan dari temuan ke soal, riwayat tetap jelas | Perlu menjaga konteks filter dan tombol kembali | **Pilihan utama** |

### Hasil · layar pertama

1. Pertahankan skor total, status dan skor per segmen. Tambahkan pintasan **Pola pengerjaan** dekat skor. Biarkan **Lihat semua pembahasan** bisa langsung digunakan walaupun analisis terlambat.
2. Setelah skor, tampilkan satu baris waktu dan satu prioritas. Saat data siap, targetkan agar pintasan analisis terlihat tanpa menggulir di 390 × 844. Gunakan ruang stabil agar konten yang muncul belakangan tidak menggeser tombol saat akan ditekan.
3. Contoh berdasarkan sesi sintetis pengujian di atas.

   > **Kamu menghabiskan 12 menit 48 detik pada 5 soal TIU yang masih salah.**
   >
   > Soal 32 paling lama, 2 menit 37 detik.
   >
   > **Tinjau 5 soal TIU** · Lihat rincian waktu

   Durasi kelompok di atas berasal dari 157 + 155 + 152 + 152 + 152 detik. Lima soal ini bagian dari 15 jawaban TIU salah yang totalnya 19 menit 39 detik. Tombol harus membawa peserta ke lima soal yang sama persis.
4. Jika tidak ada temuan kuat, tampilkan fakta netral seperti jumlah soal dijawab dan waktu kunjungan ulang. Berikan akses ke semua pembahasan. Hindari menampilkan saran hanya untuk mengisi ruang.

### Rincian dalam Hasil

| Bagian lipat | Isi | Tindakan |
|---|---|---|
| Waktu per segmen | Waktu aktif, jumlah soal tercatat, median aktif per soal, waktu kunjungan ulang, waktu pada jawaban salah atau TKP ≤3, waktu pada soal kosong yang terlihat. | Tinjau soal segmen terpilih. |
| Revisi dan soal yang dilewati | Jumlah soal yang berubah, total perubahan pilihan, poin naik dan turun, hasil setelah kembali, nomor yang belum dijawab. | Tinjau revisi yang mengurangi poin atau soal yang tetap kosong. |
| Ritme dan urutan | Jumlah perpindahan, pilihan pertama, tabel 10 menit dan kunjungan terurut. Tampilkan nomor asal → tujuan, mulai relatif dan durasi aktif sebelum pindah. Akhiri dengan “Kunjungan terakhir” tanpa mengarang tujuan. | Buka nomor tertentu dan pertahankan halaman urutan saat kembali. |

Jangan menjumlahkan waktu sesudah pilihan pertama dengan waktu kunjungan ulang karena keduanya bisa bertumpang tindih. Untuk pembagian waktu yang selalu pas, pakai kunjungan pertama + kunjungan ulang. Untuk TKP, tampilkan skor aktual dari maksimum. Bedakan filter lama “TKP < 5” dengan prioritas latihan “TKP ≤3”.

### Pembahasan · satu soal

- Tampilkan satu baris ringkas tepat di bawah judul soal, misalnya **38 detik terlihat · 2 kunjungan · A → B · −5 poin**. Pertahankan soal, opsi dan pembahasan sebagai konten utama.
- Buka **Riwayat pengerjaan** untuk melihat durasi per kunjungan, waktu ke pilihan pertama, revisi, tanda pernah ragu dan pembanding bila ada. Pada v1, daftar kunjungan dan riwayat pilihan ditampilkan terpisah. Jangan menempelkan pilihan ke kunjungan tertentu tanpa bukti waktu.
- Jika dibuka dari kelompok prioritas, tampilkan “2 dari 5 soal prioritas” beserta Sebelumnya, Berikutnya, Semua soal dan Kembali ke hasil. Pertahankan nomor, segmen, urutan, bagian lipat dan posisi dari halaman asal saat kembali atau memuat ulang.
- Jika pilihan terakhir di browser berbeda dari server, sebutkan keduanya. Utamakan jawaban yang dinilai. Tampilkan “dampak belum dapat dihitung” bila riwayat tidak memadai.

### Statistik · sesi berikutnya

- Tambahkan tautan **Lihat perkembangan saya** di bagian bawah Hasil. Kaitkan tren dengan sesi yang baru selesai. Jika belum tersedia, beri status pembaruan serta akses kembali ke Hasil.
- Pada matriks, tampilkan jumlah soal, jumlah sesi berbeda dan penjelasan bahwa persentase adalah perolehan poin. Pertimbangkan penanda percobaan ulang agar peserta tahu bahwa sudah mengenal paket bisa berpengaruh.
- Usulan awal untuk diuji adalah menampilkan fakta sejak satu soal, memberi saran topik setelah minimal lima soal dari dua sesi lengkap, dan tetap membutuhkan tiga sesi berbeda untuk menyebut pola berulang. Hindari klaim bahwa peserta ceroboh, tidak fokus atau pasti akan memperoleh tambahan poin.

## 5. Aturan pemilihan soal dan kontrak data

### Kelompok prioritas

Gunakan satu fungsi di backend untuk menghasilkan deskripsi, jumlah dan ID anggota. Sumber hasil akhir tetap jawaban resmi. Gunakan waktu positif dari sesi yang memadai untuk kelompok berbasis waktu. Angka berikut adalah usulan awal untuk diuji dengan data latihan, bukan patokan ujian resmi.

| Kelompok | Syarat anggota | Urutan di Pembahasan |
|---|---|---|
| `slow-low` | TWK atau TIU salah, atau TKP terjawab ≤3 poin. Waktu aktif minimal 75 detik TWK, 110 TIU, 75 TKP sesuai ambang lambat saat ini. | Durasi menurun, lalu nomor menaik |
| `revision-loss` | Delta terverifikasi <0, pilihan terakhir cocok dengan server, riwayat memadai. | Kehilangan poin terbesar, durasi menurun, lalu nomor |
| `fast-low` | Hasil rendah seperti di atas, durasi aktif positif ≤20 detik. | Durasi menaik, lalu nomor |
| `blank` | Jawaban resmi kosong, termasuk soal tanpa rekaman. Data ini sudah tersedia di Pembahasan. | Nomor menaik. Bedakan “sempat dilewati” dan “tanpa catatan waktu” |

1. Jika ada segmen di bawah ambang hasil, dahulukan kelompok yang relevan pada segmen itu. Gunakan ambang dari revisi sesi. Tetap sediakan akses ke segmen lain.
2. Sebagai aturan awal, tampilkan `slow-low` jika minimal dua soal pada segmen yang sama, kemudian `revision-loss` jika ada penurunan terverifikasi, lalu `fast-low` jika minimal tiga pada segmen yang sama. Jika tidak terpenuhi, gunakan pembahasan status resmi seperti kosong atau perlu ditinjau. Jangan memberikan saran mempercepat dan memperlambat kelompok soal yang sama.
3. Tampilkan satu kelompok teratas di ringkasan. Rincian dapat memuat kelompok lain. Jika satu soal masuk dua kelompok, hitung sekali pada total unik. Delta perubahan dihitung sekali per soal antara pilihan pertama dan yang dinilai. A → B → A berarti dua perubahan, satu soal berubah, delta nol.
4. Pertahankan perbedaan antara ambang deteksi soal lambat (75/110/75 detik) dan patokan median topik (45/65/45 detik). Jelaskan tujuan masing-masing di layar terkait. Hindari menambah batas waktu ketiga dalam saran tanpa alasan.

### Perubahan minimum

- **Tetap gunakan v1 untuk perekaman.** Tahap inti memakai `questions`, `visits`, `buckets`, `insights.time_by_segment` dan `insights.skip_strategy` yang sudah ada. Lengkapi tipe di frontend. Isi beberapa nilai dari [server](../backend/services/exam_insights.py#L369) saat ini belum dipetakan ke antarmuka.
- **Perluas respons analisis secara aditif.** Usulkan `insights.version=2`, `review_groups[]` berisi `code`, `segment`, `question_ids` terurut, `active_ms` dan `delta` bila relevan. Hitungan berasal dari panjang daftar. Untuk `blank`, gunakan sumber jawaban resmi seluruh revisi jika ditampilkan di Hasil. Hindari mengunduh isi pembahasan 110 soal hanya untuk mendapatkan jumlah kosong.
- **Kualitas terpisah dari nilai.** Tambah `quality` berisi status sinkronisasi, alasan parsial yang diketahui, jumlah soal terpantau, jumlah soal pada revisi, jumlah jawaban resmi yang riwayatnya cocok dan jumlah jawaban resmi. Biarkan `unknown` jika alasan kehilangan tidak tersedia. Rasio waktu terlihat terhadap terpakai adalah informasi deskriptif. Hindari menebak kelengkapan dari rasio itu saja.
- **Navigasi bertaut.** Contoh `/session/{id}/review?segment=TIU&group=slow-low&question={uuid}`. Daftarkan `group` pada [pembaca URL](../frontend/src/app/session/%5Bid%5D/review/page.tsx) dan penulis URL di `ReviewView`. Baca ID dari laporan milik sesi dan cocokkan dengan soal resmi. Abaikan grup yang tidak dikenal. Saat grup dipilih, lepaskan filter status yang bertentangan. Pertahankan tautan lama.
- **Laporan lama.** [Pembacaan cache](../backend/services/exam_activity.py#L207) saat ini hanya membangun ulang jika versi insight absen. Periksa versi yang diharapkan, uji campuran ringkasan lama dan baru, hitung ulang bagian turunan yang bisa dipulihkan, dan naikkan versi kunci cache yang terdampak. Jangan mengubah skor atau mengarang waktu revisi lama.
- **Kecepatan.** Hasil tetap memakai `include_peers=false`. Di Pembahasan, evaluasi memuat pembanding setelah laporan pribadi tampil bila latensi tinggi. Pertahankan sampel minimum, pengecualian akun sendiri dan respons privat. Hindari permintaan baru untuk setiap soal.

### Keadaan antarmuka

| Keadaan | Hasil | Pembahasan |
|---|---|---|
| Penilaian masih berjalan | Tampilkan proses nilai, kirim sisa aktivitas terpisah | Tunggu izin server |
| Analisis dimuat | Skor dan aksi utama siap. Tampilkan indikator singkat | Tampilkan soal resmi yang dituju. Jangan hapus parameter selama menunggu |
| Lengkap dan bukti memadai | Satu prioritas + akses ke rincian | Kelompok terurut dan detail per soal |
| Parsial atau bukti tipis | Fakta teramati dan jumlah soal tercatat. Sembunyikan kesimpulan total yang tidak dapat dibuktikan | Pertahankan penanda parsial dan pilihan yang dinilai. Hindari beda waktu personal bila datanya tidak sebanding |
| Tanpa catatan atau sesi lama | Keterangan singkat. Tidak perlu ruang analisis kosong | Filter status tetap aktif. Sediakan jalan kembali ke semua soal |
| Gagal memuat | “Analisis belum bisa dimuat” dan Coba lagi | Pertahankan pembahasan resmi dan konteks tautan. Tawarkan muat ulang analisis |
| Pembanding belum cukup atau gagal | Tidak ada dampak | Sembunyikan metrik yang tidak tersedia. Jangan mengganti dengan nol |

## 6. Urutan implementasi

Estimasi awal dalam hari kerja efektif satu pengembang yang sudah mengenal proyek, termasuk tes per tahap. Validasi peserta dan penjadwalan rilis bergantung pada ketersediaan pihak terkait. Kerjakan perubahan kecil bertahap di `main` sesuai aturan repositori.

| Tahap | Lingkup dan berkas utama | Kriteria selesai | Estimasi |
|---|---|---|---:|
| P0a · Pastikan kesiapan rilis | Cocokkan revisi aplikasi dan Alembic aktual. Latih migrasi terisi, periksa cadangan dan rencana pemulihan. Gunakan [runbook](production-runbook.md) dan [migrasi](../backend/alembic/versions/c91f4d2e8a31_enrich_exam_analytics.py). | Revisi skema cocok dengan target, data lama terjaga, pemeriksaan aplikasi dan worker lulus. | 0,5–1 hari untuk persiapan, di luar jendela produksi |
| P0b · Perbaiki navigasi | `ExamAnalysis.tsx`, `Results.tsx`, `e2e/activity.spec.ts`. Status eksplisit, retry, parameter URL, lima terlama sesuai segmen, skala ritme. | A1, A2 dan A7 lulus dengan koneksi lambat, kosong, gagal dan pulih. | 1–1,5 hari |
| P0c · Koreksi kesimpulan | `exam_insights.py`, `exam_activity.py`, `behavior_analytics.py`, tes backend. Perbaiki A3–A6, penyebut rata-rata, sampel kecil, versi dan kompatibilitas laporan. | Durasi seragam tidak dianggap hambatan. Saran sesuai kelompok dan hasil resmi. Bukti lemah diberi konteks. | 1,5–2,5 hari |
| P1a · Ringkasan dan prioritas | `exam_insights.py`, `exam_activity.py`, `ExamAnalysis.tsx`, `Results.tsx`, `analysis.module.css`. Bangun kelompok, satu tombol, rincian lipat dan tautan ke Statistik. | Ringkasan singkat, angka sesuai daftar, skor tetap tampil ketika analisis gagal. | 1,5–2 hari |
| P1b · Pembahasan terarah | `review/page.tsx`, `Results.tsx`, `ExamAnalysis.tsx`, tes UI. Navigasi anggota, nomor asal, posisi kembali, riwayat dan detail waktu. | Satu klik dari temuan ke soal pertama. Berikutnya dan Sebelumnya mengikuti kelompok. Muat ulang mempertahankan konteks. | 1–2 hari |
| P1c · Verifikasi | Jalankan regresi, cek waktu muat dan validasi kegunaan dengan contoh 110 soal. | Lulus kriteria bagian 7. Tersedia cara kembali ke tampilan lama bila diperlukan. | 1 hari |
| P2 · Perkembangan | `behavior_analytics.py`, `analytics/page.tsx`, `tasks.py`, status kesegaran, jumlah pengamatan, percobaan ulang, evaluasi antrean. | Tren menunjukkan basis perhitungan dan sesi yang belum siap. Perubahan jadwal hanya bila ada bukti antrean. | 1–2 hari |
| P3 · Opsional | Detail per kunjungan atau pengukuran navigasi baru, dipisah menurut pertanyaan yang ingin dijawab. | Nilai tambah dibuktikan dahulu. Biaya penyimpanan dan pemrosesan diukur. | Estimasi sesudah eksperimen |

**Paket rilis produk pertama** mencakup P0b sampai P1c, sekitar **6–9 hari kerja**, di luar persiapan rilis P0a. P0b bisa dimulai sambil memverifikasi kesiapan rilis. P1a dan P1b memerlukan kesepakatan aturan P0c. P2 dan P3 tidak menghalangi rilis inti.

### Pemeriksaan khusus rilis dan pemulihan

1. Verifikasi versi aplikasi aktif dan `alembic_version` secara baca-saja. Periksa rantai `b7a4c6f920d1 → ebc2186a7f10 → c91f4d2e8a31` sesuai versi aktual. Jangan melewati pemeriksaan skema.
2. [Tes migrasi CI](../scripts/ops/verify_migration.py#L43) memeriksa tabel analitik yang kosong. Tambahkan latihan dari versi `ebc2186a7f10` dengan laporan lengkap, parsial, ringkasan kosong dan riwayat yang belum dihitung. Bandingkan jumlah baris, skor, `is_complete`, waktu, flag dan indeks sebelum dan sesudah. Ukur durasi kunci saat pengisian kolom lama.
3. Gunakan cadangan yang telah diuji pemulihannya. Pastikan proses migrasi memuat berkas revisi target, karena deploy otomatis berhenti sebelum membangun image baru. Jalankan migrasi secara terencana di luar sesi aktif, lalu verifikasi backend, frontend, worker dan Beat pada revisi sesuai.
4. Uji satu sesi sintetis baru dan satu sesi lama di lingkungan verifikasi. Pastikan autosave, tenggat, hasil, pembahasan, ringkasan, statistik dan batas akun. Cek laporan parsial yang mendapat kiriman akhir terlambat.
5. Jika tampilan baru bermasalah, nonaktifkan komponen baru dan gunakan laporan lama. Jika rilis gagal setelah migrasi, periksa kecocokan versi aplikasi dan skema sebelum memulihkan. Hindari penurunan skema otomatis yang dapat membuang data aktivitas.

### Bila dibutuhkan detail perpindahan

- **Tahap pertama tanpa mengubah pencatat.** Saat membangun ringkasan, turunkan waktu akhir terakhir yang terlihat, nomor tujuan, durasi aktif setelah pilihan terakhir dalam kunjungan, dan aksi yang tercatat di kunjungan tersebut. Hitung dari interval yang sudah dipotong terhadap tenggat dan duplikasi. Gunakan `null` bila tidak ada pilihan atau tujuan. Ambil detail saat diminta bila payload membesar. Tetap dukung `visits` lama.
- **Bila pertanyaannya tentang daftar soal.** Catat durasi daftar yang terlihat dan apakah ditutup pada nomor yang sama atau berbeda. Keluarkan waktu tab tersembunyi. Pisahkan dari durasi soal. Samakan definisi daftar modal di ponsel dan navigasi samping desktop sesuai fungsi masing-masing.
- **Bila pertanyaannya tentang kecepatan aplikasi.** Ukur dari tindakan navigasi sampai konten nomor tujuan tampil pada frame berikutnya yang terverifikasi. Tetapkan definisi siap untuk gambar dan rumus. Catat tindakan yang dibatalkan terpisah. Periksa median dan p95 per jenis navigasi secara agregat untuk tim teknis. Jangan menilai kemampuan peserta dengan latensi perangkat.
- **Batas desain.** Versikan perubahan protokol, pertahankan v1, jangan menambah request per klik, batasi volume dan pertahankan prioritas autosave. Tetapkan masa simpan dan akses sebelum menambah jenis data. Hindari menyimpan isi soal, ketikan bebas atau identitas di pengukuran penggunaan antarmuka.

## 7. Verifikasi dan ukuran keberhasilan

### Cakupan regresi sebelum rilis

| Area | Skenario wajib |
|---|---|
| Aritmetika | Ulangi A1–A7 dan contoh 78 detik. Jumlah waktu kunjungan = jumlah waktu soal = jumlah waktu segmen = waktu aktif ≤ waktu terpakai. Jumlah pindah = maksimum dari nol dan jumlah kunjungan dikurangi satu. Durasi kunjungan terakhir dikecualikan dari median sebelum pindah. |
| Waktu dan navigasi | Pindah berturut-turut, lompat lewat nomor, kembali ke soal yang sama, daftar soal terbuka, zoom gambar, pindah tab, perangkat tidur, muat ulang, ganti penulis, sesi 0 detik dan batas tepat 10 menit. Uji segmen dengan kurang dari lima soal tercatat. |
| Pilihan | A → B → A, revisi TKP 5 → 4 → 2, tanda ragu dibatalkan, jawaban terlambat dan pilihan lokal yang berbeda dari server. Delta selalu mengacu pada pilihan pertama dan pilihan resmi. |
| Kegagalan data | 503 lalu pulih, `analysis: null`, tanpa internet, respons terlambat, akhir dikirim dua kali, batas 4.096 interval, masa tenggang terlewati, alat penyimpanan tidak tersedia. Nilai dan pembahasan resmi tetap dapat dipakai sesuai akses. |
| Keamanan dan privasi | Akun lain tidak bisa membaca laporan. Sesi belum selesai tidak menampilkan skor soal. Uji 19 dan 20 peserta lain untuk tiap metrik, percobaan ulang, pengecualian diri dan cache. Jangan kirim riwayat pribadi ke analitik penggunaan. |
| Layar dan akses | Lebar 320, 390, 768 dan 1280 px, tema terang dan gelap, zoom 200%, keyboard dan pembaca layar. Cek fokus saat membuka dan menutup detail, tombol kembali, label tanpa mengandalkan warna atau hover. |
| Kinerja | Bandingkan jumlah request, ukuran payload dan p95 waktu autosave, pengumpulan, skor terlihat serta ringkasan siap dengan versi awal. Uji sesi penuh 110 soal, kiriman akhir terlambat dan 1.000 ringkasan tertunda secara terpisah. |

### Uji kegunaan yang diusulkan

Bandingkan tampilan saat ini dengan rancangan ringkas memakai sesi setara. Mulai dengan lima peserta, utamakan ponsel dan selang-seling urutan tampilan. Target awal berikut dipakai untuk mengambil keputusan desain, bukan hasil uji yang sudah terjadi.

- Sedikitnya empat dari lima peserta dapat menyebut segmen yang paling banyak menyita waktu dan membedakan waktu terlihat dari waktu terpakai dalam 30 detik.
- Sedikitnya empat dari lima dapat membuka soal prioritas yang tepat dalam 15 detik sejak skor tampil, lalu kembali ke kelompok semula tanpa bantuan.
- Peserta mampu menjelaskan arti perubahan poin dan mengenali laporan parsial. Jika mereka mengira selisih waktu adalah kelalaian atau angka revisi adalah bonus nilai, revisi teks sebelum memperluas rilis.
- Bila tugas lintas 110 soal berulang kali memerlukan terlalu banyak langkah, uji prototipe halaman analisis terpisah dengan tugas yang sama. Tetap pertahankan Hasil sebagai tujuan langsung setelah ujian.

Setelah rilis, ukur proporsi sesi dengan data lengkap, parsial dan absen, usia ringkasan tertua yang menunggu, serta persentase pembukaan soal prioritas per paparan ringkasan. Gunakan hitungan agregat tanpa ID soal atau urutan jawaban. Bandingkan dengan pembukaan pembahasan biasa dan waktu sampai skor muncul. Kenaikan klik sendiri belum membuktikan perbaikan belajar.

### Bukti pengujian audit

- [CI pada SHA yang sama](https://github.com/WillyHanafi1/Test-CPNS/actions/runs/49870540957) lulus dengan 237 tes backend pada Python 3.12 dan PostgreSQL, build frontend serta 43 tes Playwright.
- Lokal, 22 tes Node untuk aktivitas dan penyimpanan ujian serta 6 tes Chromium dari `activity.spec.ts` dan `exam.spec.ts` lulus. Pengukuran tambahan memakai fixture sintetis 110 soal dengan respons lambat, kosong dan gagal. Temuan antarmuka pada A1 dan A2 berasal dari pengamatan ini.
- Lokal, empat modul pytest terkait aktivitas, analitik, ujian dan kontrol akses menghasilkan 30 lulus, 1 gagal, 1 dilewati pada Python 3.10.10 dan SQLite. [Pemanggilan pembanding](../backend/api/v1/endpoints/exam.py#L154) menggunakan `asyncio.timeout` yang tidak ada pada runtime lokal. Tes konkurensi memerlukan PostgreSQL. Samakan lingkungan pengembangan dengan CI sebelum menilai regresi tersebut.
- Kepala Alembic diverifikasi secara lokal. Docker lokal tidak aktif. Audit tidak mengulang uji beban, migrasi produksi, atau pengujian dengan peserta nyata. Lihat [spesifikasi pencatatan](exam-activity.md) dan [skenario gangguan dan beban terdahulu](exam-scenarios.md).
