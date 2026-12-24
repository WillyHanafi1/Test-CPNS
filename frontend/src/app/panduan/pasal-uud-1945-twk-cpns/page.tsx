import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Scale, ShieldAlert } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

const PAGE_PATH = "/panduan/pasal-uud-1945-twk-cpns";
const PUBLISHED_DATE = "2026-12-24T20:00:00+07:00";
const MODIFIED_DATE = "2026-12-24T20:00:00+07:00";

export const metadata: Metadata = buildPageMetadata({
  title:
    "Pasal UUD 1945 yang Sering Keluar di TWK CPNS 2026 & Anti-Jebakan KECUALI",
  description:
    "Rangkuman pasal kunci UUD 1945 CPNS 2026 (Amandemen I–IV): tabel lembaga negara, MA vs MK, HAM Pasal 28I, pasangan pasal tertukar, trik soal KECUALI, dan 5 HOTS.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: PUBLISHED_DATE,
  modifiedTime: MODIFIED_DATE,
  keywords: [
    "pasal uud 1945 yang sering keluar di twk cpns",
    "rangkuman pasal kunci uud 1945 cpns 2026",
    "jebakan soal kecuali twk",
    "perbedaan wewenang ma dan mk cpns",
    "grasi rehabilitasi amnesti abolisi pasal 14",
    "non derogable rights pasal 28i uud 1945",
  ],
});

interface ArticleRow {
  pasal: string;
  inti: string;
  amandemen: string;
  sudutHots: string;
}

const CLUSTER_1_ROWS: readonly ArticleRow[] = [
  {
    pasal: "Pasal 1 (1)–(3)",
    inti: "NKRI berbentuk Republik (1); kedaulatan di tangan rakyat dan dilaksanakan menurut UUD (2); Indonesia adalah negara hukum (3).",
    amandemen: "Asli (1); Amandemen III (2–3)",
    sudutHots:
      "Sering dipancing dengan kalimat lama sebelum perubahan ('dilaksanakan sepenuhnya oleh MPR').",
  },
  {
    pasal: "Pasal 2 (1) & Pasal 3 (1)–(3)",
    inti: "MPR terdiri atas anggota DPR dan DPD hasil pemilu; berwenang mengubah dan menetapkan UUD, melantik Presiden/Wapres, serta memberhentikan Presiden/Wapres menurut UUD.",
    amandemen: "Amandemen IV (2(1)); Amandemen III (3)",
    sudutHots:
      "MPR bukan lagi lembaga tertinggi yang memilih Presiden atau menetapkan GBHN.",
  },
  {
    pasal: "Pasal 6A (1)–(2)",
    inti: "Presiden dan Wakil Presiden dipilih dalam satu pasangan secara langsung oleh rakyat; diusulkan oleh partai politik atau gabungan partai politik peserta pemilu.",
    amandemen: "Amandemen III",
    sudutHots:
      "Membedakan mekanisme pengusulan pasangan calon (parpol/gabungan parpol) dari pemilihan langsung rakyat.",
  },
  {
    pasal: "Pasal 7",
    inti: "Masa jabatan Presiden dan Wapres 5 tahun, dan sesudahnya dapat dipilih kembali dalam jabatan yang sama hanya untuk satu kali masa jabatan.",
    amandemen: "Amandemen I",
    sudutHots:
      "Pembatasan maksimal dua periode merupakan tonggak reformasi konstitusi pada Amandemen I.",
  },
  {
    pasal: "Pasal 7A & 7B",
    inti: "Pemberhentian Presiden/Wapres oleh MPR atas usul DPR bila terbukti pengkhianatan negara, korupsi, penyuapan, pidana berat, perbuatan tercela, atau tidak lagi memenuhi syarat—wajib melalui putusan MK terlebih dahulu.",
    amandemen: "Amandemen III",
    sudutHots:
      "Uji alur pemakzulan tiga tahap: usul DPR → pemeriksaan & putusan MK → keputusan akhir MPR.",
  },
  {
    pasal: "Pasal 7C",
    inti: "Presiden tidak dapat membekukan dan/atau membubarkan Dewan Perwakilan Rakyat.",
    amandemen: "Amandemen III",
    sudutHots:
      "Ciri khas sistem presidensial Indonesia guna mencegah dominasi eksekutif atas legislatif.",
  },
  {
    pasal: "Pasal 11 (1) & Pasal 12",
    inti: "Dengan persetujuan DPR, Presiden menyatakan perang, membuat perdamaian, dan perjanjian dengan negara lain (11(1)); Presiden menyatakan keadaan bahaya yang syarat dan akibatnya diatur UU (12).",
    amandemen: "Amandemen IV (11(1)); Asli (12)",
    sudutHots:
      "Bandingkan kata kunci 'persetujuan DPR' (Pasal 11) vs 'pertimbangan DPR' (Pasal 13(2) & 14(2)).",
  },
  {
    pasal: "Pasal 13 (1)–(2)",
    inti: "Presiden mengangkat duta dan konsul (1); dalam mengangkat duta, Presiden memperhatikan pertimbangan DPR (2).",
    amandemen: "Asli (1); Amandemen I (2)",
    sudutHots:
      "Pengangkatan duta memerlukan pertimbangan DPR, bukan persetujuan MA atau MPR.",
  },
  {
    pasal: "Pasal 14 (1)–(2)",
    inti: "Presiden memberi grasi dan rehabilitasi dengan memperhatikan pertimbangan MA (1); memberi amnesti dan abolisi dengan memperhatikan pertimbangan DPR (2).",
    amandemen: "Amandemen I",
    sudutHots:
      "Pasangan paling sering ditukar antara pertimbangan MA (yudikatif) dan pertimbangan DPR (legislatif).",
  },
];

const CLUSTER_2_ROWS: readonly ArticleRow[] = [
  {
    pasal: "Pasal 20 (1), (2), (5)",
    inti: "DPR memegang kekuasaan membentuk UU (1); setiap RUU dibahas DPR dan Presiden untuk persetujuan bersama (2); bila RUU yang disetujui bersama tidak disahkan Presiden dalam 30 hari, RUU sah menjadi UU dan wajib diundangkan (5).",
    amandemen: "Amandemen I (1–2); Amandemen II (5)",
    sudutHots:
      "Angka 30 hari pada ayat (5) kerap diganti pengecoh menjadi 14 hari atau 60 hari.",
  },
  {
    pasal: "Pasal 20A (1)–(2)",
    inti: "DPR memiliki fungsi legislasi, anggaran, dan pengawasan (1), serta hak interpelasi, hak angket, dan hak menyatakan pendapat (2).",
    amandemen: "Amandemen II",
    sudutHots:
      "Membedakan ketiga hak DPR dalam studi kasus pengawasan kebijakan pemerintah.",
  },
  {
    pasal: "Pasal 22 (1)–(2)",
    inti: "Dalam hal ihwal kegentingan yang memaksa, Presiden berhak menetapkan Perppu (1), yang harus mendapat persetujuan DPR dalam persidangan berikut (2).",
    amandemen: "Naskah Asli",
    sudutHots:
      "Perppu bukan ditetapkan DPR dan tidak berlaku permanen tanpa persetujuan DPR di sidang berikutnya.",
  },
  {
    pasal: "Pasal 22D (1) & (3)",
    inti: "DPD dapat mengajukan RUU terkait otonomi daerah, hubungan pusat-daerah, pemekaran daerah, pengelolaan SDA, dan perimbangan keuangan pusat-daerah (1), serta mengawasi pelaksanaan UU terkait (3).",
    amandemen: "Amandemen III",
    sudutHots:
      "DPD tidak ikut mengesahkan UU atau memutus RUU pertahanan/agama; lingkupnya khusus kedaerahan.",
  },
  {
    pasal: "Pasal 22E (1), (2), (5)",
    inti: "Pemilu dilaksanakan secara LUBER JURDIL setiap 5 tahun (1) untuk memilih DPR, DPD, Presiden/Wapres, dan DPRD (2); diselenggarakan KPU yang bersifat nasional, tetap, dan mandiri (5).",
    amandemen: "Amandemen III",
    sudutHots:
      "Tiga sifat konstitusional penyelenggara pemilu: nasional, tetap, dan mandiri (bukan ad hoc).",
  },
  {
    pasal: "Pasal 23 (1)–(3)",
    inti: "APBN ditetapkan tiap tahun dengan UU (1); RUU APBN diajukan Presiden dibahas bersama DPR dengan memperhatikan pertimbangan DPD (2); jika ditolak DPR, Pemerintah menjalankan APBN tahun sebelumnya (3).",
    amandemen: "Amandemen III",
    sudutHots:
      "Jika RUU APBN ditolak DPR, pemerintah tidak boleh mengeluarkan Perppu APBN—wajib pakai APBN tahun lalu.",
  },
  {
    pasal: "Pasal 23E (1)–(2)",
    inti: "BPK yang bebas dan mandiri memeriksa pengelolaan dan tanggung jawab keuangan negara (1); hasil pemeriksaan diserahkan kepada DPR, DPD, dan DPRD sesuai kewenangannya (2).",
    amandemen: "Amandemen III",
    sudutHots:
      "BPK melapor ke lembaga perwakilan (DPR/DPD/DPRD), bukan ke Presiden atau Kementerian Keuangan.",
  },
];

const CLUSTER_3_ROWS: readonly ArticleRow[] = [
  {
    pasal: "Pasal 24 (1)–(2)",
    inti: "Kekuasaan kehakiman merdeka untuk menegakkan hukum dan keadilan (1); dilakukan oleh Mahkamah Agung beserta 4 lingkungan peradilan di bawahnya (umum, agama, militer, TUN) dan sebuah Mahkamah Konstitusi (2).",
    amandemen: "Amandemen III",
    sudutHots:
      "Komisi Yudisial bukan pelaksana kekuasaan peradilan/pemutus perkara, melainkan pengawas perilaku hakim & pengusul hakim agung.",
  },
  {
    pasal: "Pasal 24A (1)",
    inti: "Mahkamah Agung berwenang mengadili pada tingkat kasasi, menguji peraturan perundang-undangan di bawah UU terhadap UU, serta wewenang lainnya yang diberikan UU.",
    amandemen: "Amandemen III",
    sudutHots:
      "Objek uji materiil MA adalah aturan di bawah UU (PP, Perpres, Permen, Perda) terhadap UU.",
  },
  {
    pasal: "Pasal 24B (1)",
    inti: "Komisi Yudisial bersifat mandiri, berwenang mengusulkan pengangkatan hakim agung serta menjaga dan menegakkan kehormatan, keluhuran martabat, dan perilaku hakim.",
    amandemen: "Amandemen III",
    sudutHots:
      "KY mengusulkan calon hakim agung (bukan mengangkat sendiri dan bukan memutus sengketa hukum).",
  },
  {
    pasal: "Pasal 24C (1)–(2)",
    inti: "Mahkamah Konstitusi berwenang: (a) menguji UU terhadap UUD, (b) memutus sengketa kewenangan lembaga negara, (c) memutus pembubaran partai politik, (d) memutus perselisihan hasil pemilu (1); serta wajib memutus pendapat DPR soal dugaan pelanggaran Presiden/Wapres (2).",
    amandemen: "Amandemen III",
    sudutHots:
      "Hafalkan formula 4 wewenang + 1 kewajiban MK; segala uji PP/Perda atau kasasi masuk ranah MA.",
  },
];

const CLUSTER_4_ROWS: readonly ArticleRow[] = [
  {
    pasal: "Pasal 27 (1)–(3)",
    inti: "Persamaan kedudukan dalam hukum dan pemerintahan (1); hak atas pekerjaan dan penghidupan yang layak (2); setiap warga negara berhak dan wajib ikut serta dalam upaya pembelaan negara (3).",
    amandemen: "Asli (1–2); Amandemen II (3)",
    sudutHots:
      "Ayat (3) tentang bela negara sering dipertukarkan dengan Pasal 30 ayat (1) tentang pertahanan & keamanan.",
  },
  {
    pasal: "Pasal 28A–28H & 28J",
    inti: "Jaminan hak hidup (28A), perlindungan anak (28B(2)), pendidikan/iptek (28C(1)), kepastian hukum adil (28D(1)), kebebasan beragama & berserikat (28E), komunikasi/informasi (28F), rasa aman (28G), kesehatan/sejahtera (28H), serta kewajiban menghormati HAM orang lain dan tunduk pada pembatasan UU (28J).",
    amandemen: "Amandemen II",
    sudutHots:
      "Pasal 28J(2) menegaskan kebebasan di negara demokratis tetap dibatasi UU demi hak orang lain dan ketertiban umum.",
  },
  {
    pasal: "Pasal 28I (1) & (4)",
    inti: "7 hak yang tidak dapat dikurangi dalam keadaan apa pun (non-derogable rights): hak hidup, tidak disiksa, kemerdekaan pikiran & hati nurani, beragama, tidak diperbudak, diakui sebagai pribadi di hadapan hukum, dan tidak dituntut berdasar hukum berlaku surut (1); pemenuhan HAM tanggung jawab negara terutama pemerintah (4).",
    amandemen: "Amandemen II",
    sudutHots:
      "Favorit soal KECUALI: kebebasan berpendapat di muka umum atau hak memilih pekerjaan tidak masuk daftar 7 hak ini.",
  },
  {
    pasal: "Pasal 30 (1)–(4)",
    inti: "Hak dan kewajiban warga negara dalam usaha pertahanan dan keamanan negara (1); melalui Sishankamrata dengan TNI & Polri sebagai kekuatan utama dan rakyat sebagai kekuatan pendukung (2); TNI menjaga kedaulatan & keutuhan negara (3); Polri menjaga kamtibmas, melindungi, mengayomi, melayani, dan menegakkan hukum (4).",
    amandemen: "Amandemen II",
    sudutHots:
      "Cermati peran TNI (pertahanan/kedaulatan) vs Polri (kamtibmas/penegakan hukum) serta posisi rakyat sebagai kekuatan pendukung.",
  },
  {
    pasal: "Pasal 31 (1), (2), (4)",
    inti: "Setiap warga negara berhak mendapat pendidikan (1), wajib mengikuti pendidikan dasar yang dibiayai pemerintah (2), dan negara memprioritaskan anggaran pendidikan minimal 20% dari APBN dan APBD (4).",
    amandemen: "Amandemen IV",
    sudutHots:
      "Pengecoh sering mengganti batas 20% menjadi 15% atau 25%, atau hanya menyebut APBN tanpa APBD.",
  },
  {
    pasal: "Pasal 33 (1)–(4)",
    inti: "Usaha bersama berdasar asas kekeluargaan (1); cabang produksi penting bagi hajat hidup orang banyak dikuasai negara (2); bumi, air, dan kekayaan alam untuk sebesar-besar kemakmuran rakyat (3); demokrasi ekonomi berprinsip kebersamaan, efisiensi berkeadilan, berkelanjutan, berwawasan lingkungan, dan kemandirian (4).",
    amandemen: "Asli (1–3); Amandemen IV (4)",
    sudutHots:
      "Ayat (4) hasil Amandemen IV kerap diuji lewat kasus kebijakan ekonomi ramah lingkungan & efisiensi berkeadilan.",
  },
  {
    pasal: "Pasal 34 (1)–(3)",
    inti: "Fakir miskin dan anak terlantar dipelihara negara (1); pengembangan sistem jaminan sosial & pemberdayaan masyarakat lemah/tidak mampu (2); tanggung jawab negara menyediakan fasilitas pelayanan kesehatan dan pelayanan umum yang layak (3).",
    amandemen: "Asli (1); Amandemen IV (2–3)",
    sudutHots:
      "Program jaminan kesehatan/sosial nasional (BPJS) dan fasilitas publik layak berakar langsung pada Pasal 34 ayat (2)–(3).",
  },
];

const SWAP_TRAP_ROWS = [
  {
    pasangan: "Grasi & Rehabilitasi vs Amnesti & Abolisi",
    pihakA:
      "Pasal 14 ayat (1): Presiden memberi grasi (pengampunan/pengurangan pidana) dan rehabilitasi (pemulihan nama baik) dengan memperhatikan pertimbangan Mahkamah Agung.",
    pihakB:
      "Pasal 14 ayat (2): Presiden memberi amnesti (pengampunan umum/penghapusan akibat hukum pidana) dan abolisi (penghentian proses penuntutan) dengan memperhatikan pertimbangan DPR.",
    jembatan:
      "GRA-MA (Grasi & Rehabilitasi → MA, terkait putusan pengadilan) vs AMAB-DPR (Amnesti & Abolisi → DPR, bernuansa politik/publik).",
  },
  {
    pasangan: "Uji Materiil MA vs Uji Materiil MK",
    pihakA:
      "Pasal 24A ayat (1): Mahkamah Agung menguji peraturan perundang-undangan di bawah UU (PP, Perpres, Permen, Perda) terhadap UU, serta mengadili tingkat kasasi.",
    pihakB:
      "Pasal 24C ayat (1): Mahkamah Konstitusi menguji Undang-Undang (UU) terhadap UUD 1945, plus sengketa kewenangan lembaga negara, pembubaran parpol, dan PHPU.",
    jembatan:
      "Lihat batu ujinya: diuji terhadap UUD → MK; diuji terhadap UU (peraturan di bawah UU) → MA.",
  },
  {
    pasangan: "Bela Negara (Pasal 27(3)) vs Hankam (Pasal 30(1))",
    pihakA:
      "Pasal 27 ayat (3): Hak & kewajiban ikut serta dalam upaya pembelaan negara. Cakupannya luas, mencakup kontribusi sipil, profesi, antikorupsi, pendidikan, dan cinta tanah air.",
    pihakB:
      "Pasal 30 ayat (1)–(2): Hak & kewajiban ikut serta dalam usaha pertahanan dan keamanan negara melalui Sishankamrata (TNI & Polri kekuatan utama, rakyat kekuatan pendukung).",
    jembatan:
      "Kata kunci 'pembelaan negara' → Pasal 27(3); kata kunci 'pertahanan dan keamanan / Sishankamrata' → Pasal 30(1)–(2).",
  },
  {
    pasangan: "Hak Interpelasi vs Angket vs Menyatakan Pendapat",
    pihakA:
      "Pasal 20A ayat (2): Interpelasi = meminta keterangan pemerintah atas kebijakan penting & strategis; Angket = melakukan penyelidikan atas pelaksanaan UU/kebijakan yang diduga melanggar aturan.",
    pihakB:
      "Pasal 20A ayat (2): Menyatakan Pendapat = sikap resmi DPR atas kebijakan pemerintah, kejadian luar biasa, tindak lanjut interpelasi/angket, atau dugaan pelanggaran Presiden/Wapres.",
    jembatan:
      "Tanya keterangan → Interpelasi; Selidiki dugaan pelanggaran → Angket; Sikap politik resmi/pintu pemakzulan → Menyatakan Pendapat.",
  },
] as const;

const KECUALI_PROTOCOL = [
  {
    step: "1. Kunci Kata Negatif Sebelum Membaca Opsi",
    detail:
      "Begitu melihat kata KECUALI, BUKAN, TIDAK TEPAT, atau TIDAK SESUAI di kalimat tanya, beri tanda mental merah dan ubah tujuan pencarian menjadi 'cari 1 pernyataan salah atau di luar cakupan', bukan 'cari pernyataan yang terdengar bagus'.",
  },
  {
    step: "2. Gunakan Metode Eliminasi 4-Benar (Tandai ✓ / ✗)",
    detail:
      "Jangan langsung memilih opsi pertama yang terasa janggal. Cek kelima opsi satu per satu secara berurutan: pastikan benar-benar ada empat opsi yang valid secara konstitusi sehingga satu opsi tersisa terisolasi mutlak.",
  },
  {
    step: "3. Waspadai Jebakan 'Benar di Pasal Lain'",
    detail:
      "Pembuat soal HOTS sering menaruh pernyataan yang 100% benar menurut UUD 1945 (misalnya wewenang MA menguji Perda terhadap UU), tetapi menjadi jawaban KECUALI karena pertanyaan menanyakan wewenang MK.",
  },
  {
    step: "4. Audit Kata Mutlak & Angka Batas",
    detail:
      "Periksa perubahan halus pada kata penghubung atau angka: 'persetujuan' ditukar menjadi 'pertimbangan', 'minimal 20% APBN dan APBD' dipotong menjadi 'APBN saja', atau '30 hari' pada Pasal 20(5) diganti menjadi '14 hari'.",
  },
] as const;

interface HotsExample {
  number: number;
  tag: string;
  question: string;
  options: readonly { label: string; text: string; isCorrect: boolean; reason: string }[];
  takeaway: string;
}

const HOTS_EXAMPLES: readonly HotsExample[] = [
  {
    number: 1,
    tag: "Pasal 14(1)–(2) · Pertukaran Lembaga Pertimbangan",
    question:
      "Untuk meredakan konflik sosial yang telah berdamai di sebuah wilayah, Presiden berencana menghentikan proses penuntutan pidana yang masih berjalan terhadap sejumlah aktivis lokal serta memberikan pengampunan umum guna menghapus akibat hukum pidananya. Berdasarkan UUD NRI Tahun 1945, kewenangan konstitusional dan lembaga yang wajib diperhatikan pertimbangannya oleh Presiden secara berturut-turut adalah...",
    options: [
      {
        label: "A",
        text: "Grasi dan amnesti dengan memperhatikan pertimbangan Mahkamah Agung",
        isCorrect: false,
        reason:
          "Keliru: penghentian penuntutan yang masih berjalan adalah abolisi (bukan grasi), dan amnesti memerlukan pertimbangan DPR, bukan MA.",
      },
      {
        label: "B",
        text: "Abolisi dan amnesti dengan memperhatikan pertimbangan Dewan Perwakilan Rakyat",
        isCorrect: true,
        reason:
          "Benar: menghentikan proses penuntutan adalah abolisi dan pengampunan umum yang menghapus akibat hukum pidana adalah amnesti; keduanya diatur Pasal 14 ayat (2) dengan pertimbangan DPR.",
      },
      {
        label: "C",
        text: "Abolisi dan rehabilitasi dengan memperhatikan pertimbangan Mahkamah Agung",
        isCorrect: false,
        reason:
          "Keliru: rehabilitasi adalah pemulihan nama baik (Pasal 14 ayat (1), pertimbangan MA), sedangkan pengampunan umum adalah amnesti.",
      },
      {
        label: "D",
        text: "Rehabilitasi dan grasi dengan memperhatikan pertimbangan Dewan Perwakilan Rakyat",
        isCorrect: false,
        reason:
          "Keliru ganda: definisi tindakannya tidak cocok dan lembaga pertimbangan grasi/rehabilitasi seharusnya Mahkamah Agung.",
      },
      {
        label: "E",
        text: "Amnesti dan abolisi dengan persetujuan Majelis Permusyawaratan Rakyat",
        isCorrect: false,
        reason:
          "Keliru: urutan definisi terbalik, tidak melibatkan MPR, dan frasa Pasal 14 ayat (2) adalah 'memperhatikan pertimbangan DPR'.",
      },
    ],
    takeaway:
      "Terapkan jembatan GRA-MA (Pasal 14(1)) vs AMAB-DPR (Pasal 14(2)) dan pastikan urutan istilah mengikuti urutan cerita soal.",
  },
  {
    number: 2,
    tag: "Jebakan KECUALI · Kewenangan MK (Pasal 24C) vs MA (Pasal 24A)",
    question:
      "Sesuai Pasal 24C ayat (1) dan ayat (2) UUD NRI Tahun 1945 hasil Amandemen III, berikut ini merupakan wewenang dan kewajiban konstitusional Mahkamah Konstitusi, KECUALI...",
    options: [
      {
        label: "A",
        text: "Menguji undang-undang terhadap Undang-Undang Dasar Negara Republik Indonesia Tahun 1945",
        isCorrect: false,
        reason:
          "Termasuk wewenang MK pada Pasal 24C ayat (1), sehingga bukan jawaban untuk soal KECUALI.",
      },
      {
        label: "B",
        text: "Memutus sengketa kewenangan lembaga negara yang kewenangannya diberikan oleh UUD",
        isCorrect: false,
        reason:
          "Termasuk wewenang MK pada Pasal 24C ayat (1).",
      },
      {
        label: "C",
        text: "Menguji peraturan daerah atau peraturan pemerintah yang diduga bertentangan dengan undang-undang",
        isCorrect: true,
        reason:
          "Benar (ini pengecualiannya): menguji peraturan perundang-undangan di bawah UU terhadap UU adalah wewenang Mahkamah Agung sesuai Pasal 24A ayat (1), bukan MK.",
      },
      {
        label: "D",
        text: "Memutus perselisihan tentang hasil pemilihan umum dan pembubaran partai politik",
        isCorrect: false,
        reason:
          "Keduanya merupakan wewenang sah MK dalam Pasal 24C ayat (1).",
      },
      {
        label: "E",
        text: "Memberikan putusan atas pendapat DPR mengenai dugaan pelanggaran oleh Presiden dan/atau Wakil Presiden",
        isCorrect: false,
        reason:
          "Merupakan kewajiban konstitusional MK sesuai Pasal 24C ayat (2) dan alur Pasal 7B.",
      },
    ],
    takeaway:
      "Opsi C adalah pernyataan yang benar di konstitusi, namun milik Pasal 24A (MA). Inilah pola jebakan 'benar di pasal lain' pada soal KECUALI.",
  },
  {
    number: 3,
    tag: "Jebakan BUKAN · 7 Non-Derogable Rights (Pasal 28I ayat 1)",
    question:
      "Dalam kondisi darurat negara sekalipun, UUD NRI Tahun 1945 Pasal 28I ayat (1) menetapkan hak asasi manusia yang tidak dapat dikurangi dalam keadaan apa pun (non-derogable rights). Hak berikut ini yang BUKAN termasuk dalam daftar eksplisit Pasal 28I ayat (1) adalah...",
    options: [
      {
        label: "A",
        text: "Hak untuk tidak disiksa dan hak untuk tidak diperbudak",
        isCorrect: false,
        reason:
          "Keduanya tercantum eksplisit dalam 7 hak Pasal 28I ayat (1).",
      },
      {
        label: "B",
        text: "Hak kemerdekaan pikiran dan hati nurani serta hak beragama",
        isCorrect: false,
        reason:
          "Keduanya tercantum eksplisit dalam Pasal 28I ayat (1).",
      },
      {
        label: "C",
        text: "Hak untuk diakui sebagai pribadi di hadapan hukum",
        isCorrect: false,
        reason:
          "Tercantum eksplisit sebagai salah satu non-derogable rights Pasal 28I ayat (1).",
      },
      {
        label: "D",
        text: "Hak untuk tidak dituntut atas dasar hukum yang berlaku surut",
        isCorrect: false,
        reason:
          "Asas non-retroaktif ini tercantum eksplisit sebagai hak ketujuh dalam Pasal 28I ayat (1).",
      },
      {
        label: "E",
        text: "Hak atas kebebasan berserikat, berkumpul, dan mengeluarkan pendapat di muka umum",
        isCorrect: true,
        reason:
          "Benar (ini yang BUKAN): kebebasan berserikat, berkumpul, dan mengeluarkan pendapat diatur di Pasal 28E ayat (3) dan dapat dibatasi dengan UU demi ketertiban umum serta hak orang lain sesuai Pasal 28J ayat (2).",
      },
    ],
    takeaway:
      "Hafalkan tepat 7 hak Pasal 28I(1): hidup, tidak disiksa, pikiran & hati nurani, beragama, tidak diperbudak, diakui pribadi di hadapan hukum, dan tidak dituntut hukum surut.",
  },
  {
    number: 4,
    tag: "Checks & Balances · Pasal 7A–7C & Hak DPR Pasal 20A(2)",
    question:
      "Ketika muncul dugaan kuat bahwa suatu kebijakan strategis kementerian bertentangan dengan undang-undang dan berpotensi merugikan keuangan negara, DPR membentuk panitia khusus untuk melakukan penyelidikan mendalam dan memanggil pejabat terkait. Hak DPR yang sedang digunakan beserta batas konstitusional relasi Presiden–DPR adalah...",
    options: [
      {
        label: "A",
        text: "Hak interpelasi; Presiden berwenang membekukan DPR sementara bila penyelidikan menghambat pemerintahan",
        isCorrect: false,
        reason:
          "Keliru ganda: penyelidikan dugaan pelanggaran UU adalah hak angket (bukan interpelasi), dan Pasal 7C tegas melarang Presiden membekukan/membubarkan DPR.",
      },
      {
        label: "B",
        text: "Hak angket; Presiden tidak dapat membekukan dan/atau membubarkan DPR sesuai Pasal 7C",
        isCorrect: true,
        reason:
          "Benar: penyelidikan terhadap pelaksanaan UU/kebijakan yang diduga bertentangan dengan aturan adalah hak angket (Pasal 20A ayat (2)), dan Pasal 7C menjamin Presiden tidak dapat membekukan atau membubarkan DPR.",
      },
      {
        label: "C",
        text: "Hak menyatakan pendapat; DPR dapat langsung memberhentikan Presiden tanpa melibatkan Mahkamah Konstitusi",
        isCorrect: false,
        reason:
          "Keliru: pembentukan pansus penyelidikan adalah hak angket, dan pemakzulan Presiden wajib melalui putusan MK lalu keputusan MPR (Pasal 7A–7B).",
      },
      {
        label: "D",
        text: "Hak angket; hasil penyelidikan DPR otomatis membatalkan peraturan menteri tanpa melalui Mahkamah Agung",
        isCorrect: false,
        reason:
          "Keliru: pengujian dan pembatalan peraturan di bawah UU terhadap UU merupakan wewenang Mahkamah Agung (Pasal 24A ayat (1)).",
      },
      {
        label: "E",
        text: "Hak imunitas; seluruh hasil pemeriksaan keuangan negara wajib diserahkan BPK langsung kepada Presiden",
        isCorrect: false,
        reason:
          "Keliru: bukan hak imunitas, dan menurut Pasal 23E ayat (2) hasil pemeriksaan BPK diserahkan kepada DPR, DPD, dan DPRD.",
      },
    ],
    takeaway:
      "Gabungkan penguasaan kata kunci hak DPR (Pasal 20A(2)) dengan garis batas checks and balances (Pasal 7A–7C).",
  },
  {
    number: 5,
    tag: "Pembedaan Pasal 27(3) Bela Negara vs Pasal 30(1)–(2) Sishankamrata",
    question:
      "Seorang analis data ASN di pemerintah daerah menolak tawaran gratifikasi dari vendor pengadaan, lalu secara sukarela melatih warga desa mengenai keamanan siber dan kewaspadaan hoaks pemilu. Dalam kerangka UUD NRI Tahun 1945, tindakan tersebut paling tepat mencerminkan pengamalan...",
    options: [
      {
        label: "A",
        text: "Pasal 30 ayat (3) mengenai tugas Tentara Nasional Indonesia mempertahankan kedaulatan negara",
        isCorrect: false,
        reason:
          "Keliru: Pasal 30 ayat (3) secara spesifik mengatur tugas TNI (AD, AL, AU) sebagai alat negara di bidang pertahanan.",
      },
      {
        label: "B",
        text: "Pasal 30 ayat (4) mengenai tugas Kepolisian Negara Republik Indonesia menegakkan hukum",
        isCorrect: false,
        reason:
          "Keliru: Pasal 30 ayat (4) mengatur kewenangan Polri menjaga kamtibmas, melindungi, mengayomi, melayani, dan menegakkan hukum.",
      },
      {
        label: "C",
        text: "Pasal 30 ayat (2) karena warga sipil berkedudukan sebagai kekuatan utama Sishankamrata",
        isCorrect: false,
        reason:
          "Keliru fatal: menurut Pasal 30 ayat (2), kekuatan utama Sishankamrata adalah TNI dan Polri, sedangkan rakyat adalah kekuatan pendukung.",
      },
      {
        label: "D",
        text: "Pasal 27 ayat (3) mengenai hak dan kewajiban setiap warga negara dalam upaya pembelaan negara secara nonfisik",
        isCorrect: true,
        reason:
          "Benar: menjaga integritas antikorupsi dan meningkatkan ketahanan informasi masyarakat merupakan wujud nyata upaya pembelaan negara nonfisik sesuai profesi dalam Pasal 27 ayat (3).",
      },
      {
        label: "E",
        text: "Pasal 23 ayat (3) mengenai kewajiban pemerintah menjalankan APBN tahun sebelumnya",
        isCorrect: false,
        reason:
          "Keliru: Pasal 23 ayat (3) membahas mekanisme APBN bila RUU APBN tidak disetujui DPR, tidak relevan dengan studi kasus.",
      },
    ],
    takeaway:
      "Bila skenario menonjolkan pengabdian profesi sipil, integritas, dan ketahanan nonfisik, arahkan ke Pasal 27 ayat (3). Jika menyinggung Sishankamrata, ingat bahwa TNI & Polri adalah kekuatan utama dan rakyat kekuatan pendukung (Pasal 30 ayat (2)).",
  },
];

const UUD_FAQS = [
  {
    question:
      "Apakah soal TWK CPNS 2026 masih menanyakan hafalan nomor pasal UUD 1945 secara mentah?",
    answer:
      "Sebagian kecil masih menguji nomor pasal kunci (seperti Pasal 14, 24A/24C, 27(3), 28I(1), 30, 31(4), dan 33), namun mayoritas soal TWK CPNS berbentuk studi kasus HOTS. Artinya, peserta tidak cukup hafal angka pasal—tetapi wajib memahami substansi, batas kewenangan antarlembaga, dan perbedaan pasangan pasal yang mirip.",
  },
  {
    question:
      "Bagaimana cara cepat membedakan wewenang Mahkamah Agung (MA) dan Mahkamah Konstitusi (MK)?",
    answer:
      "Gunakan patokan batu uji peraturan: Mahkamah Konstitusi (Pasal 24C ayat (1)) menguji Undang-Undang terhadap UUD 1945, sedangkan Mahkamah Agung (Pasal 24A ayat (1)) menguji peraturan perundang-undangan di bawah UU (PP, Perpres, Permen, Perda) terhadap UU serta mengadili kasasi. Di luar uji materiil, MK memutus sengketa lembaga negara, pembubaran parpol, PHPU, dan wajib memutus pendapat DPR soal dugaan pelanggaran Presiden/Wapres.",
  },
  {
    question:
      "Mengapa soal TWK bertipe KECUALI atau BUKAN sering menjebak meski sudah hafal materi?",
    answer:
      "Karena peserta membaca cepat di bawah tekanan timer 100 menit lalu secara refleks mengklik opsi pertama yang terdengar benar dan positif. Pembuat soal juga sering menyisipkan pernyataan yang benar menurut pasal lain—misalnya wewenang MA dimasukkan ke daftar wewenang MK—sehingga eliminasi keempat opsi benar terlebih dahulu jauh lebih aman.",
  },
  {
    question:
      "Apa perbedaan mendasar antara Pasal 27 ayat (3) dan Pasal 30 ayat (1) UUD 1945?",
    answer:
      "Pasal 27 ayat (3) mengatur hak dan kewajiban warga negara dalam upaya pembelaan negara yang spektrumnya luas (termasuk pengabdian profesi, antikorupsi, menjaga persatuan, dan bela negara nonfisik). Sementara Pasal 30 ayat (1) dan (2) mengatur hak dan kewajiban dalam usaha pertahanan dan keamanan negara melalui Sishankamrata, dengan TNI dan Polri sebagai kekuatan utama serta rakyat sebagai kekuatan pendukung.",
  },
] as const;

function renderArticleTable(
  caption: string,
  ariaLabel: string,
  rows: readonly ArticleRow[],
) {
  return (
    <div
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
      style={{ overflowX: "auto" }}
    >
      <table
        style={{
          width: "100%",
          minWidth: 640,
          borderCollapse: "collapse",
          fontSize: 14,
        }}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr
            style={{
              borderBottom: "2px solid var(--line)",
              textAlign: "left",
            }}
          >
            <th scope="col" style={{ padding: "10px 12px", width: "17%" }}>
              Pasal
            </th>
            <th scope="col" style={{ padding: "10px 12px", width: "41%" }}>
              Inti Ketentuan UUD NRI 1945
            </th>
            <th scope="col" style={{ padding: "10px 12px", width: "16%" }}>
              Status Perubahan
            </th>
            <th scope="col" style={{ padding: "10px 12px", width: "26%" }}>
              Sudut Jebakan HOTS
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.pasal}
              style={{ borderBottom: "1px solid var(--line)", verticalAlign: "top" }}
            >
              <td
                style={{
                  padding: "10px 12px",
                  fontWeight: 650,
                  whiteSpace: "nowrap",
                }}
              >
                {row.pasal}
              </td>
              <td style={{ padding: "10px 12px" }}>{row.inti}</td>
              <td style={{ padding: "10px 12px" }}>
                <span className="badge badge-neutral">{row.amandemen}</span>
              </td>
              <td style={{ padding: "10px 12px" }} className="muted">
                {row.sudutHots}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PasalUud1945TwkCpnsPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TWK", path: "/panduan/cara-cepat-twk" },
    { name: "Pasal Kunci UUD 1945 TWK CPNS", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Pasal UUD 1945 yang Sering Keluar di TWK CPNS 2026"
      description="Rangkuman pasal kunci UUD NRI 1945 (Amandemen I–IV) untuk TWK CPNS 2026, daftar pasangan pasal yang paling sering ditukar, protokol anti-jebakan soal KECUALI, dan 5 pembahasan HOTS lengkap."
      action={
        <Link href="/panduan/latihan-twk" className="button button-small">
          Latihan TWK Gratis
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline:
            "Pasal UUD 1945 yang Sering Keluar di TWK CPNS 2026: Rangkuman Amandemen I–IV & Anti-Jebakan KECUALI",
          description:
            "Peta lengkap pasal kunci UUD 1945 TWK CPNS 2026, perbandingan pasangan pasal sering tertukar (MA vs MK, Grasi vs Amnesti, Pasal 27 vs 30), protokol soal KECUALI, dan 5 contoh HOTS.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: PUBLISHED_DATE,
          dateModified: MODIFIED_DATE,
          about: [
            "Pasal UUD 1945 TWK CPNS 2026",
            "Amandemen I sampai IV UUD NRI 1945",
            "Wewenang Mahkamah Agung dan Mahkamah Konstitusi",
            "Strategi Soal KECUALI TWK HOTS",
          ],
        })}
      />
      <JsonLd data={buildFaqJsonLd(UUD_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Dipublikasikan{" "}
        <time dateTime={PUBLISHED_DATE}>24 Desember 2026</time> · Rujukan
        hukum: Naskah UUD Negara Republik Indonesia Tahun 1945 (Perubahan I–IV)
        &amp; Kisi-Kisi Pilar Negara TWK SKD CPNS 2026
      </p>

      <nav
        aria-label="Daftar isi pasal UUD 1945 TWK"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#ringkasan-inti", label: "Jawaban Ringkas" },
          { href: "#klaster-1", label: "Bentuk Negara & Presiden" },
          { href: "#klaster-2", label: "DPR, DPD, Pemilu & BPK" },
          { href: "#klaster-3", label: "MA vs MK vs KY" },
          { href: "#klaster-4", label: "HAM, Bela Negara & Ekonomi" },
          { href: "#pasangan-tertukar", label: "Pasangan Sering Ditukar" },
          { href: "#protokol-kecuali", label: "Anti-Jebakan KECUALI" },
          { href: "#contoh-hots", label: "5 Contoh HOTS" },
          { href: "#faq-uud", label: "FAQ" },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="filter"
            style={{ minHeight: 36, padding: "6px 12px" }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="stack" style={{ maxWidth: 960 }}>
        <section
          className="feature-card stack"
          aria-labelledby="ringkasan-inti"
          style={{ gap: 14 }}
        >
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                RINGKASAN CEPAT · PILAR NEGARA TWK
              </p>
              <h2 id="ringkasan-inti">
                Pasal Kunci Apa yang Paling Menentukan Skor TWK CPNS 2026?
              </h2>
            </div>
            <span className="badge badge-green">Terverifikasi Amandemen I–IV</span>
          </div>
          <p style={{ margin: 0, fontSize: 15.5 }}>
            Di soal TWK CPNS 2026, pasal UUD 1945 yang paling sering diuji
            mengerucut pada <strong>empat klaster inti</strong>: kedaulatan dan
            kewenangan Presiden–MPR (Pasal 1–14), legislasi–Pemilu–keuangan
            negara (Pasal 20–23E), pemisahan wewenang MA–MK–KY (Pasal 24–24C),
            serta HAM <em>non-derogable rights</em>, bela negara, pendidikan,
            dan perekonomian (Pasal 27–34). Alih-alih menguji hafalan teks
            mentah, pola HOTS hampir selalu menukar lembaga pertimbangan
            (MA vs DPR), membenturkan batu uji peraturan (UU vs UUD), atau
            membalik logika soal lewat kata negatif <strong>KECUALI</strong>{" "}
            dan <strong>BUKAN</strong>.
          </p>
        </section>

        <section className="panel stack" aria-labelledby="klaster-1">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KLASTER 1 · BAB I–III UUD NRI 1945
              </p>
              <h2 id="klaster-1">
                Bentuk Negara, Kedaulatan, MPR &amp; Kekuasaan Presiden
              </h2>
            </div>
            <span className="badge">Pasal 1, 2–3, 6A, 7–7C, 11–14</span>
          </div>
          {renderArticleTable(
            "Rangkuman Pasal 1 sampai 14 UUD 1945 yang sering keluar di TWK CPNS",
            "Tabel Klaster 1 Pasal UUD 1945",
            CLUSTER_1_ROWS,
          )}
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Catatan tambahan Bab III: Pasal 4(1) menegaskan Presiden memegang
            kekuasaan pemerintahan menurut UUD, Pasal 10 menetapkan Presiden
            pemegang kekuasaan tertinggi AD/AL/AU, Pasal 15 mengatur pemberian
            gelar/tanda jasa dengan UU (Amandemen I), dan Pasal 16 menggantikan
            DPA dengan dewan pertimbangan Presiden (Amandemen IV).
          </p>
        </section>

        <section className="panel stack" aria-labelledby="klaster-2">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KLASTER 2 · BAB VII–VIIIA UUD NRI 1945
              </p>
              <h2 id="klaster-2">
                DPR, DPD, Pemilu (LUBER JURDIL) &amp; Keuangan Negara / BPK
              </h2>
            </div>
            <span className="badge">Pasal 20, 20A, 22, 22D, 22E, 23, 23E</span>
          </div>
          {renderArticleTable(
            "Rangkuman Pasal 20 sampai 23E UUD 1945 tentang DPR, DPD, Pemilu, APBN, dan BPK",
            "Tabel Klaster 2 Pasal UUD 1945",
            CLUSTER_2_ROWS,
          )}
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Catatan tambahan Bab VIII–VIIIA: Pasal 23D (Amandemen IV)
            mengamanatkan keberadaan bank sentral yang independen diatur dengan
            UU, dan Pasal 23F ayat (1) (Amandemen III) menyatakan anggota BPK
            dipilih oleh DPR dengan memperhatikan pertimbangan DPD lalu
            diresmikan oleh Presiden.
          </p>
        </section>

        <section className="panel stack" aria-labelledby="klaster-3">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KLASTER 3 · BAB IX UUD NRI 1945
              </p>
              <h2 id="klaster-3">
                Kekuasaan Kehakiman: Mahkamah Agung vs Mahkamah Konstitusi vs
                Komisi Yudisial
              </h2>
            </div>
            <span className="badge">Pasal 24, 24A, 24B, 24C</span>
          </div>
          {renderArticleTable(
            "Rangkuman Pasal 24 sampai 24C UUD 1945 tentang kekuasaan kehakiman MA, MK, dan KY",
            "Tabel Klaster 3 Pasal UUD 1945",
            CLUSTER_3_ROWS,
          )}
        </section>

        <section className="panel stack" aria-labelledby="klaster-4">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KLASTER 4 · BAB X–XIV UUD NRI 1945
              </p>
              <h2 id="klaster-4">
                HAM &amp; Non-Derogable Rights, Bela Negara, Pendidikan &amp;
                Perekonomian
              </h2>
            </div>
            <span className="badge">Pasal 27, 28A–28J, 30, 31, 33, 34</span>
          </div>
          {renderArticleTable(
            "Rangkuman Pasal 27 sampai 34 UUD 1945 tentang HAM, Bela Negara, Hankam, Pendidikan, dan Perekonomian",
            "Tabel Klaster 4 Pasal UUD 1945",
            CLUSTER_4_ROWS,
          )}
          <div className="notice" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              <strong>Daftar 7 Non-Derogable Rights — Pasal 28I ayat (1):</strong>{" "}
              (1) hak untuk hidup, (2) hak untuk tidak disiksa, (3) hak
              kemerdekaan pikiran dan hati nurani, (4) hak beragama, (5) hak
              untuk tidak diperbudak, (6) hak diakui sebagai pribadi di hadapan
              hukum, dan (7) hak untuk tidak dituntut atas dasar hukum yang
              berlaku surut. Selain itu, ingat Pasal 37 ayat (5) yang menegaskan
              bahwa <strong>bentuk Negara Kesatuan Republik Indonesia tidak dapat dilakukan perubahan</strong>.
            </div>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="pasangan-tertukar">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                PETA JEBAKAN KONSTITUSI · HOTS TWK
              </p>
              <h2 id="pasangan-tertukar">
                4 Pasangan Pasal yang Paling Sering Ditukar di Soal HOTS
              </h2>
            </div>
            <span className="badge badge-amber">
              <Scale size={13} aria-hidden="true" /> Wajib Hafal Pembedanya
            </span>
          </div>

          <div
            role="region"
            aria-label="Tabel Pasangan Pasal yang Sering Ditukar di Soal HOTS TWK"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 660,
                borderCollapse: "collapse",
                fontSize: 14,
              }}
            >
              <caption className="sr-only">
                Perbandingan 4 pasangan pasal UUD 1945 yang paling sering
                ditukar dalam soal HOTS TWK CPNS
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px", width: "20%" }}>
                    Pasangan Pasal
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", width: "28%" }}>
                    Sisi A (Aturan Tepat)
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", width: "28%" }}>
                    Sisi B (Aturan Pembanding)
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", width: "24%" }}>
                    Jembatan Ingatan Cepat
                  </th>
                </tr>
              </thead>
              <tbody>
                {SWAP_TRAP_ROWS.map((row) => (
                  <tr
                    key={row.pasangan}
                    style={{
                      borderBottom: "1px solid var(--line)",
                      verticalAlign: "top",
                    }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 650 }}>
                      {row.pasangan}
                    </td>
                    <td style={{ padding: "10px 12px" }}>{row.pihakA}</td>
                    <td style={{ padding: "10px 12px" }}>{row.pihakB}</td>
                    <td
                      style={{
                        padding: "10px 12px",
                        color: "var(--accent)",
                        fontWeight: 550,
                      }}
                    >
                      {row.jembatan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="protokol-kecuali">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                DISIPLIN EKSEKUSI CAT · ANTI-CEROBOH
              </p>
              <h2 id="protokol-kecuali">
                Protokol Anti-Jebakan Kata KECUALI, BUKAN &amp; TIDAK TEPAT
              </h2>
            </div>
            <span className="badge badge-danger">
              <ShieldAlert size={13} aria-hidden="true" /> Sering Menghanguskan 5 Poin
            </span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Banyak peserta gagal mencapai skor TWK tinggi bukan karena tidak
            tahu materinya, melainkan karena terkecoh oleh kata pembalik di
            akhir kalimat tanya. Terapkan 4 langkah mekanis ini setiap kali
            menemui soal negatif:
          </p>
          <div className="operations-grid">
            {KECUALI_PROTOCOL.map((item) => (
              <div
                key={item.step}
                style={{
                  background: "var(--surface-subtle)",
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <h3 style={{ fontSize: 15, marginBottom: 6 }}>{item.step}</h3>
                <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
          <div className="notice notice-warning" style={{ alignItems: "flex-start" }}>
            <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <strong>Aturan 3 Detik Sebelum Klik Next:</strong> Baca ulang
              hanya 6 kata terakhir dari pokok soal (misal: &ldquo;...yang{" "}
              <em>bukan</em> merupakan wewenang MK adalah...&rdquo;). Pastikan
              pilihanmu benar-benar menjawab arah pertanyaan, bukan kebalikannya.
            </div>
          </div>
        </section>

        <section className="stack" aria-labelledby="contoh-hots">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              BEDAH SOAL LENGKAP · ANALISIS OPSI A–E
            </p>
            <h2 id="contoh-hots">
              5 Contoh Soal HOTS TWK UUD 1945 &amp; Pembahasan Tiap Opsi
            </h2>
          </div>

          {HOTS_EXAMPLES.map((example) => (
            <article
              key={example.number}
              className="panel stack"
              style={{ gap: 16 }}
            >
              <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                <span className="badge">Contoh HOTS #{example.number}</span>
                <span className="badge badge-neutral">{example.tag}</span>
              </div>
              <p style={{ margin: 0, fontWeight: 550 }}>{example.question}</p>

              <div className="stack" style={{ gap: 10 }}>
                {example.options.map((opt) => (
                  <div
                    key={opt.label}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 10,
                      border: opt.isCorrect
                        ? "1px solid var(--success)"
                        : "1px solid var(--line)",
                      background: opt.isCorrect
                        ? "var(--success-soft)"
                        : "var(--surface-subtle)",
                    }}
                  >
                    <div
                      className="between"
                      style={{ alignItems: "flex-start", gap: 10 }}
                    >
                      <p style={{ margin: 0, fontSize: 14 }}>
                        <strong>{opt.label}.</strong> {opt.text}
                      </p>
                      <span
                        className={
                          opt.isCorrect
                            ? "badge badge-green"
                            : "badge badge-neutral"
                        }
                        style={{ flexShrink: 0 }}
                      >
                        {opt.isCorrect ? "Kunci (+5)" : "Pengecoh"}
                      </span>
                    </div>
                    <p
                      className="muted"
                      style={{
                        margin: "6px 0 0",
                        fontSize: 13,
                        color: opt.isCorrect ? "var(--success)" : undefined,
                      }}
                    >
                      {opt.reason}
                    </p>
                  </div>
                ))}
              </div>

              <div
                style={{
                  borderTop: "1px solid var(--line)",
                  paddingTop: 12,
                  fontSize: 13.5,
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                }}
              >
                <Check
                  size={16}
                  aria-hidden="true"
                  style={{ color: "var(--success)", flexShrink: 0, marginTop: 3 }}
                />
                <span>
                  <strong>Inti Pola:</strong> {example.takeaway}
                </span>
              </div>
            </article>
          ))}
        </section>

        <section className="stack" aria-labelledby="faq-uud">
          <h2 id="faq-uud">
            Pertanyaan Umum Seputar Pasal UUD 1945 di TWK CPNS
          </h2>
          {UUD_FAQS.map(({ question, answer }) => (
            <details className="panel" key={question} style={{ padding: 0 }}>
              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 650,
                  padding: "20px 24px",
                }}
              >
                {question}
              </summary>
              <p
                className="muted"
                style={{ padding: "0 24px 20px", marginTop: 0 }}
              >
                {answer}
              </p>
            </details>
          ))}
        </section>

        <section className="panel stack" aria-labelledby="lanjutan-twk">
          <h2 id="lanjutan-twk">Perkuat Skor TWK Lewat Materi &amp; Latihan Terkait</h2>
          <p className="muted" style={{ margin: 0 }}>
            Pasal UUD 1945 adalah fondasi subtes Pilar Negara. Lanjutkan dengan
            latihan studi kasus TWK, strategi pengerjaan cepat, dan pemetaan
            kisi-kisi SKD resmi agar skormu stabil di atas 95–105.
          </p>
          <div className="inline">
            <Link
              className="button button-small button-secondary"
              href="/panduan/latihan-twk"
            >
              Latihan TWK per Submateri{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/cara-cepat-twk"
            >
              Panduan Cara Cepat TWK{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/kisi-kisi-skd-twk-tiu-tkp"
            >
              Kisi-Kisi Resmi SKD{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Uji ketepatan pasalamu di simulasi CAT 100 menit</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Latih ketahanan membaca soal HOTS TWK, TIU, dan TKP sekaligus
              menggunakan timer CAT BKN di TOCPNS—lengkap dengan pembahasan
              pasal dan evaluasi per submateri.
            </p>
          </div>
          <div className="inline" style={{ flexWrap: "wrap" }}>
            <Link className="button" href="/simulasi-gratis">
              Mulai Simulasi Gratis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button-secondary" href="/catalog">
              Lihat Katalog Paket SKD
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
