# Kesesuaian Paket 1–21 dengan KepmenPANRB 674 Tahun 2026

**29 November 2026 · Revisi publik TOCPNS · Simulasi SKD kebutuhan umum**

**Seluruh 21 paket sesuai dalam jumlah soal, waktu umum, pembobotan, skor maksimum, dan ambang kebutuhan umum. Seluruhnya memerlukan penyesuaian materi TIU untuk mewakili kisi-kisi 2026.** Prioritas pertama adalah soal yang dapat menyalahkan peserta meskipun penalarannya valid. Prioritas berikutnya adalah mengganti tugas analogi verbal lama dengan tugas induksi berbasis bukti. Seluruh paket sudah memuat penalaran matriks.

Pemeriksaan dilakukan pada 21 revisi aktif dari satu pembacaan konsisten basis data produksi. Identitas, isi, dan ringkasan SHA-256 revisi diperiksa, lalu jumlah, kesiapan, waktu serta deskripsi dicocokkan dengan katalog publik. Cakupan struktural adalah **2.310 soal dan 11.550 pilihan**. Untuk pemetaan materi, saya memeriksa perintah dan bentuk tugas 79 soal analogi verbal serta 159 soal figural, menelaah butir verbal dan numerik berlabel campuran, serta memeriksa contoh TWK dan TKP terhadap indikatornya. Pemeriksaan seluruh kunci TWK terhadap setiap undang-undang sektoral, pengujian psikometrik peserta, dan uji aksesibilitas berbasis pengguna berada di luar hasil audit ini.

Dasar pembandingan adalah teks keputusan dan kedua lampirannya. Berkas di root identik byte demi byte dengan PDF yang disediakan JDIH. [Transkripsi lengkap](../../2026kepmenpanrb674.md) · [PDF resmi 2026](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf) · [Katalog publik 21 paket](https://tocpns.my.id/api/v1/packages?limit=100).

## 1. Ketentuan yang sudah terpenuhi

| Aspek | Ketentuan 2026 | Yang ditemukan pada revisi tayang |
| --- | --- | --- |
| Komposisi | 30 TWK, 35 TIU, 45 TKP; 110 per paket | 21/21 sesuai. Total 630 TWK, 735 TIU, 945 TKP. Nomor lengkap 1–110 pada setiap paket. |
| TWK dan TIU | Benar 5, salah atau kosong 0 | 1.365 butir mempunyai satu pilihan bernilai 5 dan empat bernilai 0. |
| TKP | Pilihan terjawab bernilai 1–5, kosong 0 | 945 butir memakai lima bobot 1, 2, 3, 4, 5 masing-masing sekali. |
| Kosong dan maksimum | Kosong 0. Maksimum TWK 150, TIU 175, TKP 225; total 550 | Alur penilaian menjumlahkan bobot hanya jika ada pilihan tersimpan. Jumlah maksimum masing-masing segmen sesuai di setiap revisi. |
| Durasi umum | 100 menit | 21/21 menyimpan durasi 100 menit dan katalog menunjukkan angka yang sama. |
| Ambang kebutuhan umum | TWK ≥ 65, TIU ≥ 80, TKP ≥ 166 | 21/21 menyimpan ketiga ambang. Mesin skor mensyaratkan ketiganya terpenuhi. |

Ketentuan jumlah, waktu dan bobot terdapat pada Lampiran I bagian F angka 2–5. Ambang umum terdapat pada Lampiran II bagian B. Kepmen menetapkan jumlah per tes. Pembagian internal seperti empat soal induktif atau dua matriks merupakan pilihan penyusun. [Lampiran I, halaman 18–19](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=18) · [Lampiran II, halaman 23](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=23) · [Implementasi penilaian](../../backend/services/exams.py).

## 2. Perubahan kisi-kisi yang memengaruhi soal

**TIU verbal.** Tahun 2024 mengenal analogi konsep kata, silogisme, dan analitis. Pada tahun 2026, tiga kemampuan yang dirinci adalah **silogisme, penalaran induktif, dan analitis**. Induksi meminta peserta menilai beberapa informasi terpisah untuk merumuskan pola, penjelasan, atau perkiraan yang paling didukung. Dari 79 butir berlabel *Analogi*, semuanya masih meminta peserta mencari hubungan kata atau kalimat yang sepadan. Tidak satu paket pun mempunyai subkategori eksplisit *Penalaran Induktif*. Menemukan padanan kata, melanjutkan deret angka, dan membaca pola gambar masing-masing melatih keterampilan berbeda. [Keputusan 2024, halaman 4](https://www.bkn.go.id/wp-content/uploads/2024/08/2024kepmenpanrb321-Nilai-Ambang-Batas.pdf#page=4) · [Lampiran I.F.1.b, halaman 16](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=16).

Ada bahan awal untuk induksi. Paket 4 nomor 38 menilai bukti pelemah klaim sebab-akibat. Paket 17 nomor 39 meminta peserta menilai temuan lapangan terhadap klaim kecukupan suatu prosedur. Paket 11 nomor 33 mencocokkan sebuah fakta dengan argumen yang didukung. Paket 21 nomor 39 memakai konteks pengambilan sampel, tetapi peserta masih memilih analogi kalimat. Keempatnya dapat dikembangkan dengan beberapa observasi independen dan pertanyaan tentang simpulan paling didukung, keterbatasan sampel, atau prediksi bersyarat. Mengganti nama subkategori saja tidak mengubah tugas yang dikerjakan peserta.

**TIU figural.** Bentuk yang dirinci tahun 2026 ialah **serial, analogi gambar, dan penalaran matriks**. Dari 159 soal, **35 serial, 28 analogi gambar, dan 35 matriks** sudah meminta operasi tersebut. **45 soal mencari gambar yang menyimpang, 8 soal lipat kertas, dan 8 soal jaring kubus** memakai operasi lain. Untuk paket yang dipasarkan sebagai simulasi kisi-kisi 2026, usul saya adalah mengalihkan 61 soal ini ke latihan pengayaan atau mendesain ulang perintah dan stimulusnya. Soal berpapan kisi yang hanya meminta satu papan menyimpang tetap dihitung sebagai beda kelompok. Lipat kertas dan kubus dapat dijadikan analogi apabila peserta sungguh harus menyimpulkan transformasi dari pasangan contoh dan menerapkannya pada pasangan baru. Paket **5, 16, dan 18** mempunyai serial dan matriks, tetapi belum mempunyai tugas analogi gambar menurut klasifikasi perintah tayang. [Lampiran I.F.1.b.3, halaman 17](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=17).

**TIU numerik.** Berhitung, deret angka, perbandingan kuantitatif dan soal cerita tetap tercantum. Perbandingan boleh berbasis dua **atau tiga** data. Butir dua data masih sesuai. Di server terdapat 61 berlabel berhitung, 52 deret, 69 perbandingan dan 124 soal cerita. Selain itu terdapat 11 *Kesetaraan Operasi*, 8 *Pola Bilangan* dan 21 *Kecukupan Data*. Sebelas butir operasi berkaitan dengan hitung/estimasi, sedangkan delapan pola perlu dipetakan menurut tugas sebenarnya. Misalnya Paket 4 nomor 42 melanjutkan barisan, tetapi Paket 5 nomor 45 menurunkan aturan operasi antarsel. Pada 21 soal kecukupan data, peserta kerap diminta memilih pernyataan mana yang cukup. Untuk simulasi inti, lebih dekat dengan indikator bila data cukup disediakan dan peserta diminta membandingkan kuantitas atau menghitung hasil. Nomor lengkap ada di bawah. [Lampiran I.F.1.b.2, halaman 17](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=17).

**TWK.** Kelima rumpun hadir di semua paket. Jumlah label tayang adalah 143 Nasionalisme, 86 Integritas, 100 Bela Negara, 177 Pilar Negara, dan 124 Bahasa Indonesia. Tampilkan *Empat Konsensus Kebangsaan* bagi 177 butir yang sekarang dilabeli *Pilar Negara*, lalu periksa relevansi tugasnya. Keempat rujukannya ialah Pancasila, UUD NRI 1945, NKRI, dan Bhinneka Tunggal Ika. Paket 1 nomor 11 membahas hubungan pusat–daerah dalam NKRI, sehingga utamanya memerlukan penyesuaian label. Untuk Bahasa Indonesia, soal kosakata dan ejaan tetap relevan. Imbangi dengan mengevaluasi atau merefleksi informasi. Paket 1 nomor 25 sudah meminta simpulan bacaan. Paket 8 nomor 25 lebih menonjolkan sikap normatif tentang kesantunan. Jika ingin mengukur kemampuan berbahasa secara langsung, sajikan dua tanggapan tertulis dan minta peserta memilih revisi yang sesuai dengan tujuan komunikasi. [Lampiran I.F.1.a, halaman 15–16](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=15).

**TKP.** Enam label tersedia di semua paket, dengan total 181 Pelayanan Publik, 177 Jejaring Kerja, 149 Sosial Budaya, 139 Teknologi Informasi dan Komunikasi, 149 Profesionalisme, dan 150 Anti Radikalisme. Pada 139 label TIK, istilah 2026 menekankan *adaptasi terhadap perkembangan teknologi informasi dan komunikasi*. Contoh yang sudah selaras ialah Paket 2 nomor 66 tentang kolaborasi dokumen dan hak sunting. Pada anti radikalisme, periksa apakah keputusan benar-benar menyangkut pemaksaan keyakinan, kekerasan, atau penghormatan terhadap perbedaan ideologi yang sah. Pada Paket 21 nomor 82, peserta memang harus membedakan kritik kebijakan dari ancaman. Beberapa label lainnya perlu dikoreksi sebagaimana bagian 4. [Lampiran I.F.1.c, halaman 17–18](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=17).

## 3. Nomor yang disarankan untuk revisi per paket

Nomor adalah nomor urut yang tampil kepada peserta. Tiga kolom pertama setelah nomor paket menunjukkan **140 butir TIU** yang disarankan ditulis ulang atau dipindah ke latihan tambahan, yaitu 79 analogi verbal dan 61 figural. Itu sekitar **19,0% dari 735 soal TIU**. Ini estimasi pekerjaan untuk simulasi yang menargetkan cakupan 2026. Cacat kunci yang ditemukan secara terpisah ada pada bagian 4. Kolom gambar yang dipertahankan berurutan **serial / analogi gambar / matriks**. Kolom kecukupan data merupakan kelompok telaah tersendiri.

| Paket | Analogi verbal → induktif | Beda kelompok | Lipat / kubus | Figural yang sesuai (jumlah S/A/M) | Kecukupan data (nomor) |
| --- | --- | --- | --- | --- | --- |
| 1 | 39–42 | 62, 64 | — | 1 / 2 / 1 | — |
| 2 | 31–34 | 60, 64 | — | 1 / 2 / 1 | — |
| 3 | 31–34 | 62, 65 | — | 1 / 2 / 1 | — |
| 4 | 34–37 | 62, 64 | — | 1 / 2 / 1 | 57–58 |
| 5 | 31–34 | 63–64 | 60, 65 | 1 / 0 / 1 | 49 |
| 6 | 34–37 | 60, 63 | — | 1 / 2 / 1 | 56–57 |
| 7 | 38–40 | 58, 60 | 61, 63 | 2 / 1 / 2 | 48 |
| 8 | 33–36 | 57, 61, 65 | 64 | 2 / 1 / 2 | 41–42 |
| 9 | 31–34 | 58, 60 | 63 | 3 / 1 / 2 | 50 |
| 10 | 34–36 | 62, 65 | 59 | 2 / 1 / 3 | 42 |
| 11 | 38–41 | 60, 63 | 65 | 2 / 1 / 2 | 48–49 |
| 12 | 34–36 | 59–60, 62 | 63 | 2 / 1 / 2 | 56 |
| 13 | 33–36 | 58, 60 | 61 | 3 / 1 / 2 | 45 |
| 14 | 34–36 | 61, 63 | 58 | 2 / 1 / 3 | 41–42 |
| 15 | 31–33 | 59, 65 | 61 | 2 / 2 / 2 | 50 |
| 16 | 35–38 | 57–58, 60 | 62, 64 | 2 / 0 / 2 | 56 |
| 17 | 31–34 | 62, 64 | — | 2 / 2 / 2 | 42 |
| 18 | 31–34 | 59, 64 | 58, 61 | 2 / 0 / 2 | 42–43 |
| 19 | 31–34 | 60, 62 | — | 1 / 2 / 1 | — |
| 20 | 39–42 | 64–65 | — | 1 / 2 / 1 | — |
| 21 | 39–42 | 61, 63 | — | 1 / 2 / 1 | — |

Paket 1–3 telah menerima perbaikan editorial dalam revisi sebelumnya. Paket 2 nomor 63 sekarang menggunakan analogi gambar yang relevan untuk 2026 dan dapat dipertahankan. Paket 1 nomor 62 juga memiliki jawaban yang dapat dibedakan secara visual, tetapi operasi yang diminta masih mencari anggota yang menyimpang. Dua contoh ini menunjukkan mengapa ketepatan kunci dan kesesuaian bentuk soal membutuhkan keputusan tersendiri.

## 4. Butir yang memerlukan tindakan karena substansi

**Prioritas 0.** Berikut butir tempat premis mengizinkan keadaan lain atau keputusan kunci memerlukan asumsi yang tidak dinyatakan. Lampiran I.F.1.b.1.a mensyaratkan simpulan silogisme mengikuti premis. Untuk soal analitis, kombinasi jawaban harus dapat dibedakan dengan syarat yang tersedia. Dahulukan perbaikan ini sebelum sekadar mengubah label atau deskripsi katalog.

| Paket · soal | Bukti yang membedakan | Perubahan yang disarankan |
| --- | --- | --- |
| 6 · 38 | Semua siswa terlambat mendapat peringatan. Siswa berperingatan yang tidak wajib kelas tambahan bisa saja siswa yang tepat waktu. Kunci juga menyamakan ketiadaan kewajiban dengan ketidakhadiran. | Tetapkan saksi eksistensial di kelompok siswa terlambat dan bedakan kejadian mengikuti kelas dari kewajiban mengikutinya. |
| 8 · 39 | Produk yang gagal uji *harus* dikembalikan. Produk cacat bisa belum dikembalikan meskipun kewajiban itu berlaku. Kunci menyimpulkan bahwa sejumlah produk pasti lolos. | Jika yang diuji kontraposisi, nyatakan bahwa setiap produk yang gagal benar-benar telah dikembalikan. Tegaskan himpunan produk yang sudah diuji. |
| 9 · 38 | Lulusan cepat termasuk mahasiswa disiplin. Mahasiswa disiplin yang berprestasi dan bersertifikat bisa seluruhnya berada di luar kelompok lulusan cepat. Opsi C juga mengandung potongan redaksi yang kehilangan durasi. | Hubungkan langsung sebagian lulusan cepat dengan kelompok berprestasi, atau tanyakan simpulan tentang mahasiswa disiplin. Pulihkan teks pengecoh. |
| 10 · 39 | Pelatihan memberi izin simulasi. Pegawai yang tidak mengikuti pelatihan masih bisa ikut simulasi melalui jalur lain. Premis tentang izin atasan mengatur akses pelatihan. | Nyatakan pelatihan sebagai syarat perlu masuk simulasi, atau ganti simpulan dengan implikasi yang arahnya sesuai premis. |
| 12 · 38 | Gerai N dan O sama-sama dapat hanya menjual R3, R4, dan R5. Itu memenuhi batas lokasi ketiga varian, tetapi menghasilkan seri. Premis tidak menetapkan bahwa N menjual R1 atau R2. | Berikan sedikitnya satu varian tambahan yang pasti dijual N dan batas yang membedakannya dari gerai lain. Uji seluruh penugasan yang memenuhi syarat. |
| 13 · 37 | Wilayah W berbeda dari wilayah X. Jika W hanya di S, wilayah T masih hanya mempunyai Z dan ikut seri dengan P dan Q. Pembahasan mengisi W di S sekaligus T. | Sebutkan dua wilayah W secara eksplisit atau tanyakan batas jumlah layanan yang pasti. |
| 14 · 31 | Aturan menyebut semua kelas 9 wajib ujian. Siswa yang baru akan naik kelas 9 juga bisa diwajibkan melalui aturan lain. Ketiadaan kewajiban tidak mengikuti premis. | Tambahkan pembatas “hanya kelas 9” untuk periode yang dimaksud, atau sediakan jawaban bahwa kewajiban Rania belum dapat ditentukan. |
| 17 · 38 | Mendapat gelang emas tidak memastikan pembeli memakainya. Ada opsi lain, E pada revisi yang diukur, yang langsung setara dengan premis bahwa pemakai gelang emas tidak ditolak. | Utamakan peninjauan kunci. Bila ingin menguji rangkaian tiga premis, pastikan pembeli benar-benar memakai gelang dan ganti opsi yang menyalin premis. |
| 20 · 38 | Naskah yang lolos wajib melampirkan surat. Jika surat boleh menyusul, adanya draf tanpa lampiran tidak membuktikan draf tersebut gagal. | Nyatakan bahwa setiap naskah yang dinyatakan lolos *telah* melampirkan surat pada saat keputusan. |

**Prioritas 1.** Beberapa masalah menyangkut ketepatan pembahasan, permintaan soal atau label. Usulan berikut dapat dijalankan tanpa mengubah jumlah soal per segmen.

| Paket · soal | Dampak | Usulan editorial |
| --- | --- | --- |
| 6 · 33 | Tiga kiriman yang lolos seleksi semuanya memiliki total dimensi 95 cm. Satu opsi memang memuat ketiga kiriman itu, tetapi besaran yang diminta tidak mengurutkan ketiganya secara unik. | Tanyakan himpunan kiriman yang lolos atau berikan kriteria pemecah seri yang eksplisit. |
| 8 · 40 | Pembahasan menafsirkan “tidak semua ikut” sebagai adanya peserta yang ikut sekaligus yang tidak ikut. Seluruh analis mungkin tidak ikut. Opsi berbentuk kemungkinan menutupi lompatan itu. | Berikan saksi yang positif bila diperlukan, lalu tanyakan kesimpulan yang pasti. |
| 4 · 39; 5 · 38 dan 41; 7 · 35; 11 · 36; 12 · 37–38; 13 · 37; 14 · 37 dan 39; 17 · 40 | Label Silogisme memayungi pembagian anggota, lintasan, penempatan atau penghitungan berdasarkan syarat. Ini mengaburkan diagnosis kemampuan peserta. | Petakan ke Analitis menurut operasi yang dilakukan. Selesaikan dulu masalah isi pada 12 · 38 dan 13 · 37. |
| 14 · 31; 17 · 36 | Label Analitis mencakup inferensi kategori atau himpunan yang lebih tepat dinilai sebagai silogisme. | Pindahkan sesudah pemeriksaan premis, kunci, dan opsi. |
| 3 · 81; 17 · 81 | Konflik data bantuan dan kompromi anggaran keamanan lebih langsung menguji pelayanan publik atau jejaring kerja. Ajakan protes atau perbedaan tentang anggaran belum cukup untuk mengidentifikasi pemaksaan ideologi. | Petakan ke kompetensi yang teramati atau ganti konteks jika slot dimaksudkan untuk anti radikalisme. |
| 4 · 85; 7 · 104 | Berkumpul saat jam sekolah, pendiam, atau warna pakaian tidak membuktikan pandangan ekstrem. Soal berisiko memberi bobot pada kecurigaan berbasis penampilan. | Dasarkan respons pada perilaku yang dapat diverifikasi. Bila tujuannya menangkal stereotip, nilai kemampuan menghentikan stigma tanpa membebani orang yang dituduh. |
| 6 · 100; 14 · 80; 18 · 107 | Keselamatan anak bermain, penggunaan materi digital tanpa hak akses, dan netralitas ASN saat kampanye diberi label Anti Radikalisme. Keputusan utamanya berkaitan dengan keselamatan, etika digital, dan profesionalisme. | Pindahkan atau tulis ulang. Khusus 14 · 80, topik TIK tetap dapat menguji kepatuhan etis sambil membantu tim belajar. |
| 5 · 40; 15 · 34 | Kunci memakai ketidakmungkinan masuk atau mengakses, sedangkan premis menyebut larangan atau izin. Pembaca perlu mengasumsikan kepatuhan sempurna jika dibaca sebagai kejadian fisik. | Gunakan “tidak diizinkan” secara konsisten atau nyatakan sistem benar-benar mencegah akses. |

## 5. Cara mengubah soal tanpa menurunkan mutu

**Contoh tugas induktif baru.** Tiga kantor secara bergiliran mencoba pengingat jadwal sehari sebelum pelayanan. Pada pekan uji, persentase ketidakhadiran turun di dua kantor dan hampir tetap di kantor ketiga. Ketika jam pengingat terganggu, penurunan di salah satu kantor juga mengecil. Kesimpulan mana yang paling didukung? Jawaban yang dituju menyatakan bahwa pengingat *mungkin membantu pada sebagian kondisi* dan hasilnya perlu diuji dengan mempertimbangkan perbedaan kantor dan pekan. Pengecoh dapat berupa jaminan penurunan di setiap kantor, sebab tunggal, generalisasi ke seluruh jenis layanan, atau penolakan semua bukti karena satu hasil berbeda. Pembahasan harus menjelaskan mengapa tingkat kepastian tiap klaim berbeda.

**Contoh perubahan figural.** Untuk soal yang semula meminta gambar menyimpang berdasarkan paritas penanda dan arah bentuk utama, pindahkan aturan itu ke susunan dua arah. Berikan beberapa sel contoh sehingga perubahan baris dan kolom dapat ditemukan sendiri, lalu minta peserta menentukan sel yang kosong. Setiap pengecoh sebaiknya memenuhi sebagian aturan; pastikan hanya satu yang memenuhi seluruh contoh. Pada Paket 5, 16, dan 18, salah satu slot pengganti lebih tepat dijadikan analogi gambar untuk mengisi kekosongan yang teridentifikasi.

**Urutan pengerjaan.** Koreksi dahulu sembilan butir prioritas 0 beserta pembahasannya. Berikutnya buat revisi isi per paket berdasarkan bagian 3, lalu benahi label dan metadata. Untuk setiap butir induktif, tulis observasi pendukung, batas generalisasi, dan alasan menolak masing-masing pengecoh. Untuk deduksi, cari contoh tandingan untuk setiap opsi yang diklaim pasti. Untuk figural, periksa keunikan transformasi dan keterbacaan gambar di layar kecil. Terbitkan versi paket baru setelah uji komposisi 30/35/45, bobot, dan tautan aset lulus. Ikat sesi yang sudah dimulai pada revisi lamanya.

## 6. Deskripsi katalog, aplikasi, dan formasi khusus

**Dua puluh deskripsi katalog**, Paket 1–20, masih menyebut *321/2024*. Paket 21 menggunakan deskripsi umum tanpa nomor keputusan. Perbarui klaim tahun setelah revisi isi disetujui. Selama transisi, deskripsi dapat menyatakan bahwa durasi, komposisi dan ambang mengikuti skema umum 2026, sementara materi TIU sedang diselaraskan. Di kode yang ditarik, acuan 2024 juga tampil pada [detail katalog](../../frontend/src/app/catalog/%5Bid%5D/page.tsx), [FAQ](../../frontend/src/app/faq/page.tsx) dan [tips](../../frontend/src/app/tips/page.tsx). [Deskripsi produksi](https://tocpns.my.id/api/v1/packages?limit=100).

**Bahan penyusunan masih mengarahkan penulis ke format lama.** [Blueprint](BLUEPRINT.md) mewajibkan analogi kata/kalimat dan slot ketidaksamaan. [Prompt](PROMPTS.md) mengulang komposisi tersebut. [Validator](../../scripts/validate_question_pack.py) mengenal kategori lama dan belum memiliki kategori verbal kanonis *Penalaran Induktif*. Untuk profil 2026, tambahkan kategori baru dan pemeriksaan cakupan per revisi. Pertahankan pemetaan istilah lama untuk menginterpretasi histori. Tautkan pedoman kerja ke [salinan 2026](../../2026kepmenpanrb674.md); pedoman 2024 tetap berguna untuk perbandingan sejarah.

**Aturan khusus berkaitan dengan waktu dan hasil, bukan perubahan kunci soal.** Seluruh revisi yang diperiksa menyimpan tiga ambang per segmen dan durasi umum. Jika produk menawarkan simulasi formasi khusus, pengguna perlu memilih profil yang sesuai sebelum memulai. Waktu 130 menit hanya untuk pelamar disabilitas sensorik netra yang melamar pada kebutuhan khusus penyandang disabilitas. Akses gratis atau Pro menentukan hak akses produk dan tidak mengidentifikasi formasi seleksi. [Lampiran I.F.2, halaman 18](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=18) · [Lampiran II.C, halaman 24](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=24).

| Profil hasil | Aturan SKD 2026 | Implikasi pada simulasi |
| --- | --- | --- |
| Umum | TWK ≥ 65, TIU ≥ 80 dan TKP ≥ 166 | Sesuai pada 21 revisi. Sebut hasil “memenuhi ambang simulasi kebutuhan umum”. |
| Lulusan terbaik dengan pujian dan diaspora | Kumulatif ≥ 311 dan TIU ≥ 85 | Contoh TWK 60, TIU 85, TKP 166 menghasilkan 311 dan memenuhi profil ini. Mesin ambang umum menyatakan tidak memenuhi karena TWK. |
| Penyandang disabilitas dan putra/putri Papua | Kumulatif ≥ 286 dan TIU ≥ 60 | Contoh 60 + 60 + 166 = 286 memenuhi profil ini. Tambahan waktu memiliki syarat tersendiri. |
| Olahragawan berprestasi | Ambang didasarkan pada nilai terendah pelamar dalam kebutuhan khusus tersebut | Tanpa data kelompok pelamar resmi, tampilkan skor latihan. Jangan menetapkan angka ambang tetap. |

Memenuhi ambang memberi informasi tentang hasil SKD. Seleksi resmi untuk mengikuti SKB juga memperhitungkan peringkat dan jumlah kebutuhan jabatan. Ketentuan mengenai pemakaian nilai SKD 2024 pada seleksi 2026 berlaku untuk hasil seleksi resmi. [Lampiran I.F.6, halaman 19–20](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf#page=19).

## 7. Identitas revisi yang diperiksa

Setiap baris merujuk versi konten yang digunakan saat peserta memulai ujian. Sidik SHA-256 dihitung ulang dari isi revisi dan dicocokkan dengan nilai yang tersimpan.

| Paket | Akses | ID revisi aktif | SHA-256 (16 karakter awal) |
| --- | --- | --- | --- |
| 1 | Gratis | `40e31e54-04a5-44e2-b395-d228a2184f34` | `65fdd5be88260a00` |
| 2 | Gratis | `a1fda1be-f9b4-4894-bc76-3c9212a10dc3` | `bcd30212da91c0d2` |
| 3 | Gratis | `d657394f-0789-4d55-b33d-602a3328c15b` | `65cc22f8b82e77a5` |
| 4 | Pro | `7597fa25-bc6a-4d19-be75-094f2849bc1e` | `0179c078a6fedf7d` |
| 5 | Pro | `df42b1d3-5dd2-4bc0-9eed-2ada99e41c7b` | `924069869483bb32` |
| 6 | Pro | `f8767bde-2c03-4629-9b38-2dbd319e1129` | `8caf22fd7f956d86` |
| 7 | Pro | `fecb4e8b-7b8c-40c5-98f2-d7031cd911b7` | `cb683cc98df73477` |
| 8 | Pro | `4321a050-f644-4d87-ba02-e5ccb1c3e4bf` | `67ff71393bd599b2` |
| 9 | Pro | `2c7b28b4-bf59-4638-9302-1933f31cd6c2` | `e9a7f7e2431d6080` |
| 10 | Pro | `42804693-52c6-40ce-a6b9-7d99833b27b7` | `c053af577d460e53` |
| 11 | Pro | `42c8f209-2823-4a9a-8bcc-ba62990606e1` | `aab12f165d8d6d00` |
| 12 | Pro | `63fa6cfc-95bd-45fb-882b-fe30e35f7e0c` | `87ab1f5daafd0041` |
| 13 | Pro | `96064266-9852-4ad1-a7ea-e28bcbbdd75f` | `36910d6e5cd012c4` |
| 14 | Pro | `644f0330-7671-47a5-a93b-19681282a1ac` | `68b079535e7eb44e` |
| 15 | Pro | `b9841e4e-39b4-4c5e-9e21-fcce6dfe8d93` | `40ae37f2937b3719` |
| 16 | Pro | `bbaaea82-08de-4e49-b56c-7b03fdab74a6` | `03090f06b453419f` |
| 17 | Pro | `1a0802f2-784d-403e-a1ca-d42f557d7948` | `4c2227211dad0319` |
| 18 | Pro | `01503dcf-c354-4888-b9a7-075d847a6533` | `0530f7ce772c1174` |
| 19 | Pro | `811eb866-aca1-48be-aecf-0e4451e93f7b` | `147ba21a8e711262` |
| 20 | Pro | `06f75b6e-7a74-49e1-af9a-0c3f4efbd5be` | `0409555d39713736` |
| 21 | Pro | `c814fbd5-37ab-41b6-acc6-0870bdbc48be` | `6a7524b49607214c` |

## 8. Berkas untuk melanjutkan pekerjaan

Untuk melanjutkan penyuntingan, mulai dari sembilan butir di bagian 4. Setelah itu, gunakan daftar nomor per paket di bagian 3 untuk menyesuaikan materi TIU. Revisi Paket 1–3 pada tabel di atas sudah mencakup perbaikan terdahulu. Laporan audit 440 dan 550 soal di dalam arsip menggambarkan kondisi sebelum perbaikan tersebut.

Arsip berformat 7z memuat 547 berkas. Arsip dipulihkan ke folder terpisah dan SHA-256 setiap berkas hasil pemulihan dicocokkan dengan sumber lokal. Gunakan 7-Zip dan kata sandi dari berkas lokal `.secrets/audit-paket-2026-11-29.passphrase.txt`. Saat pindah komputer, bawa kata sandi melalui saluran pribadi. [Unduh arsip audit, bank soal dan bukti revisi](arsip/audit-paket-2026-11-29.7z).

| Untuk memeriksa | Lokasi di dalam arsip |
| --- | --- |
| Perubahan sebelum dan sesudah revisi Paket 1–3, beserta bank final | `data/generated/revisi-paket-1-2-3-20261129/laporan-verifikasi.html` dan `paket-1.json` sampai `paket-3.json` di folder yang sama |
| Dua audit per butir atas Paket 1, 2, 3, 20 dan 21 | `data/generated/gen06/audit-per-soal-paket-1-2-3-21.md` (440 soal) dan `data/generated/gen06/audit-mandiri-550-soal.md` (550 soal) |
| Bank final Paket 21, berkas impor dan gambar | `data/generated/gen06/` |
| Gambar revisi Paket 1–3 dan bukti penerbitan | `tmp/bank-repair-123/media/` dan `tmp/bank-repair-123/published.json` |
| Isi 21 revisi saat audit dan pemeriksaan kesesuaian | `tmp/kepmen674-audit/live.json`, `catalog.json`, `measure.py` dan `verify.py` |
