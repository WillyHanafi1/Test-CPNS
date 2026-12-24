import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Compass, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

const PAGE_PATH = "/panduan/jebakan-skor-1-tkp-cpns";
const PUBLISHED_DATE = "2026-12-24T20:00:00+07:00";
const MODIFIED_DATE = "2026-12-24T20:00:00+07:00";

export const metadata: Metadata = buildPageMetadata({
  title:
    "Cara Bedakan Skor 5 dan 4 TKP CPNS 2026 & Hindari Jebakan Skor 1",
  description:
    "Trik nilai TKP di atas 190: Kompas A-S-S-P bedakan Skor 5 vs 4, tabel 6 domain TKP vs jebakan Skor 1, aturan dilema ganda, dan 5 studi kasus HOTS lengkap 5→1.",
  path: PAGE_PATH,
  type: "article",
  ogImagePath: `${PAGE_PATH}/opengraph-image`,
  publishedTime: PUBLISHED_DATE,
  modifiedTime: MODIFIED_DATE,
  keywords: [
    "cara bedakan skor 5 dan 4 tkp cpns 2026",
    "jebakan skor 1 tkp",
    "trik nilai tkp di atas 190",
    "kompas assp tkp cpns",
    "6 domain tkp kepmenpanrb 674 2026",
    "contoh soal tkp hots skor 5 sampai 1",
  ],
});

const ASSP_PILLARS = [
  {
    code: "A",
    title: "Aktif-Solutif (Inisiatif Tuntas)",
    skor5:
      "Langsung mengambil langkah konkret yang menuntaskan akar masalah tanpa melempar tanggung jawab.",
    skor4:
      "Sopan dan peduli, tetapi baru sebatas mengimbau, mencatat keluhan, atau menunggu arahan pihak lain.",
  },
  {
    code: "S",
    title: "SOP & Etika Birokrasi",
    skor5:
      "Menjaga kepatuhan prosedur, keamanan data, dan integritas jabatan sembari tetap membantu warga mencari jalur sah tercepat.",
    skor4:
      "Patuh aturan secara kaku tanpa empati/pendampingan, atau memberi bantuan informal tanpa pijakan prosedur yang jelas.",
  },
  {
    code: "S",
    title: "Sinergis & Inklusif",
    skor5:
      "Merangkul rekan lintas unit, atasan, dan masyarakat lintas latar belakang melalui komunikasi persuasif, terbuka, dan objektif.",
    skor4:
      "Mau bekerja sama dengan tim terdekat, namun belum menjembatani perbedaan atau masih memilih bekerja sendiri agar cepat selesai.",
  },
  {
    code: "P",
    title: "Pro-Layanan Publik & Sistemik",
    skor5:
      "Menempatkan kepentingan masyarakat dan keberlanjutan sistem di atas kenyamanan pribadi agar masalah serupa tidak terulang.",
    skor4:
      "Menyelesaikan insiden sesaat secara baik, tetapi belum menyertakan evaluasi proses atau koordinasi pencegahan.",
  },
] as const;

const SIX_DOMAIN_ROWS = [
  {
    domain: "Pelayanan Publik",
    skor5:
      "Responsif, empatik, adil tanpa diskriminasi, tetap patuh SOP, serta memberi kepastian solusi dan pendampingan konkret kepada warga.",
    skor4:
      "Ramah dan menjelaskan aturan dengan benar, tetapi menghentikan bantuan setelah menolak berkas atau meminta warga mengurus sendiri tanpa panduan.",
    jebakan1:
      "Melanggar SOP/menerima imbalan demi 'cepat membantu', mendahulukan kenalan, menyalahkan pemohon secara emosional, atau mengabaikan antrean.",
  },
  {
    domain: "Jejaring Kerja",
    skor5:
      "Membangun kolaborasi lintas unit/mitra secara proaktif, berbagi informasi transparan, dan menyelaraskan target bersama secara konstruktif.",
    skor4:
      "Kooperatif saat diminta bantuan oleh unit lain, tetapi kurang berinisiatif menjaga komunikasi atau hanya fokus pada bagian kerjanya sendiri.",
    jebakan1:
      "Bekerja eksklusif/silo, menahan data penting, memicu konflik terbuka dengan mitra, atau menyalahkan divisi lain di hadapan publik/pimpinan.",
  },
  {
    domain: "Sosial Budaya",
    skor5:
      "Menghormati keberagaman adat, agama, dan kebiasaan kerja; proaktif menjembatani miskomunikasi agar seluruh pihak merasa dihargai.",
    skor4:
      "Bersikap toleran secara pasif (tidak mengganggu kelompok lain), namun menghindar saat terjadi gesekan budaya di lingkungan kerja.",
    jebakan1:
      "Menilai rendah budaya/tradisi lokal, memaksakan standar pribadi, menyebarkan stereotip, atau memihak kelompok homogen tertentu.",
  },
  {
    domain: "Teknologi Informasi & Komunikasi (TIK)",
    skor5:
      "Cepat mengadaptasi sistem digital resmi instansi, menjaga keamanan data/privasi, dan aktif membantu rekan yang belum mahir bertransisi.",
    skor4:
      "Mau menggunakan aplikasi baru untuk tugas pribadinya secara benar, tetapi enggan membimbing tim atau belum memanfaatkan fitur otomatisasi.",
    jebakan1:
      "Menolak digitalisasi dengan dalih cara lama lebih nyaman, atau mengunggah dokumen rahasia dinas ke layanan pribadi/publik demi mengejar kecepatan.",
  },
  {
    domain: "Profesionalisme",
    skor5:
      "Menuntaskan target sesuai standar mutu dan tenggat, transparan saat ada kendala, serta menjaga integritas meski di bawah tekanan.",
    skor4:
      "Berusaha menyelesaikan pekerjaan tepat waktu, tetapi kurang koordinasi saat beban menumpuk atau sekadar melaporkan kendala tanpa opsi solusi.",
    jebakan1:
      "Meninggalkan tugas kritis tanpa serah terima, memanipulasi laporan demi terlihat selesai, atau menunda pekerjaan hingga merugikan pelayanan.",
  },
  {
    domain: "Anti Radikalisme",
    skor5:
      "Tegas menolak intoleransi, ujaran kebencian, dan paham anti-Pancasila/NKRI; mengklarifikasi secara elegan berdasar fakta serta melapor lewat jalur resmi bila terindikasi terorganisasi.",
    skor4:
      "Tidak ikut menyebarkan konten provokatif dan menegur secara ringan, tetapi belum memberikan pelurusan atau langkah pencegahan sesuai mekanisme instansi.",
    jebakan1:
      "Membenarkan ajakan eksklusif/intoleran atas nama kebebasan berpendapat, diam membiarkan propaganda radikal menyebar di grup dinas, atau main hakim sendiri dengan kekerasan verbal.",
  },
] as const;

const DILEMMA_RULES = [
  {
    title: "1. Cepat Melayani vs Patuh SOP",
    rule: "Kepatuhan SOP tidak boleh dilanggar, tetapi tidak boleh dijadikan alasan bersikap dingin.",
    action:
      "Pilih opsi yang menolak jalan pintas ilegal secara sopan, menjelaskan kekurangan berkas dengan bahasa mudah, dan langsung memandu alternatif sah tercepat (misal verifikasi digital resmi atau jadwal prioritas sesuai ketentuan).",
    avoid:
      "Hindari opsi 'meloloskan berkas kurang demi kasihan' (sering bernilai 1 atau 2 karena melanggar integritas & prosedur).",
  },
  {
    title: "2. Urusan Keluarga Mendadak vs Tugas Dinas Kritis",
    rule: "Jangan kabur tanpa serah terima, dan jangan pula menutup-nutupi kondisi darurat.",
    action:
      "Prioritaskan keselamatan tugas dinas kritis lewat koordinasi cepat dengan atasan dan serah terima terstruktur kepada rekan yang berwenang sebelum mengurus izin resmi.",
    avoid:
      "Hindari opsi 'langsung pulang dan mengabari belakangan' atau 'meminta rekan memalsukan presensi/tanda tangan'.",
  },
  {
    title: "3. Atasan Keliru / Melanggar Etika vs Loyalitas Hierarki",
    rule: "Loyalitas ASN tertuju pada konstitusi, aturan, dan kepentingan publik—bukan pada kesalahan pribadi atasan.",
    action:
      "Pilih opsi yang menyampaikan koreksi berbasis data/regulasi secara santun dan tertutup (empat mata), serta menolak keterlibatan dalam pelanggaran integritas secara tegas tanpa mempermalukan di forum umum.",
    avoid:
      "Hindari opsi 'tetap menjalankan perintah melanggar aturan demi loyalitas' maupun 'membongkar aib atasan ke media sosial'.",
  },
  {
    title: "4. Inovasi Digital vs Keamanan Data & Kesiapan Tim",
    rule: "Inovasi TIK hanya bernilai 5 jika aman secara regulasi dan inklusif bagi seluruh tim.",
    action:
      "Gunakan kanal/aplikasi resmi berstandar keamanan instansi, susun panduan ringkas, dan dampingi rekan senior yang mengalami kesulitan adaptasi.",
    avoid:
      "Hindari opsi 'memakai aplikasi gratis pribadi untuk data sensitif warga agar cepat selesai' atau 'mengerjakan semua sendiri sambil membiarkan tim tertinggal'.",
  },
] as const;

interface TkpOption {
  label: string;
  score: 5 | 4 | 3 | 2 | 1;
  text: string;
  rationale: string;
}

interface TkpCase {
  number: number;
  domain: string;
  dilemma: string;
  scenario: string;
  options: readonly TkpOption[];
}

const TKP_CASES: readonly TkpCase[] = [
  {
    number: 1,
    domain: "Pelayanan Publik",
    dilemma: "Cepat Melayani vs Patuh SOP",
    scenario:
      "Sepuluh menit sebelum loket pelayanan kependudukan tutup, seorang warga lansia datang dari desa terpencil untuk mengurus dokumen penting. Saat diperiksa, satu dokumen persyaratan wajib belum terbawa, sementara beliau memohon agar berkas tetap diproses hari ini karena ongkos perjalanan cukup mahal.",
    options: [
      {
        label: "A",
        score: 4,
        text: "Menjelaskan dengan ramah bahwa berkas belum dapat diproses karena syarat wajib belum lengkap, lalu meminta beliau kembali besok dengan membawa dokumen tersebut.",
        rationale:
          "Skor 4: Sopan dan patuh SOP, tetapi belum menawarkan solusi pendampingan aktif untuk meringankan hambatan jarak dan waktu pemohon.",
      },
      {
        label: "B",
        score: 5,
        text: "Menjelaskan ketentuan syarat dengan empatik, membantu mengecek apakah dokumen tersebut tersedia di arsip digital terintegrasi atau dapat dikirim keluarga secara sah sesuai prosedur verifikasi, serta mencatat nomor kontak untuk memandu kelanjutan layanan.",
        rationale:
          "Skor 5: Memenuhi keempat pilar A-S-S-P—tetap taat SOP, proaktif mencarikan jalur sah tercepat, empatik, dan tuntas memberi kepastian.",
      },
      {
        label: "C",
        score: 3,
        text: "Meminta petugas keamanan membantu menjelaskan daftar persyaratan di papan informasi karena jam layanan loket sudah hampir berakhir.",
        rationale:
          "Skor 3: Tidak melanggar SOP, tetapi melemparkan tanggung jawab komunikasi pelayanan kepada pihak lain.",
      },
      {
        label: "D",
        score: 2,
        text: "Menolak berkas secara singkat dan mengingatkan agar lain kali membaca persyaratan di situs web sebelum datang ke kantor.",
        rationale:
          "Skor 2: Kaku, minim empati terhadap kondisi warga lansia, dan tidak mencerminkan orientasi pelayanan prima.",
      },
      {
        label: "E",
        score: 1,
        text: "Tetap meloloskan dan menerbitkan dokumen hari ini atas dasar kemanusiaan tanpa kelengkapan syarat wajib, asalkan beliau berjanji mengirim fotonya nanti.",
        rationale:
          "Jebakan Skor 1: Terlihat 'baik hati', tetapi melanggar SOP inti dan membuka risiko penyalahgunaan administrasi negara.",
      },
    ],
  },
  {
    number: 2,
    domain: "Profesionalisme",
    dilemma: "Urusan Keluarga Mendadak vs Tugas Dinas Kritis",
    scenario:
      "Anda ditugaskan menjadi penyaji utama data realisasi anggaran pada rapat evaluasi pimpinan pukul 14.00. Pada pukul 12.15, Anda menerima kabar bahwa orang tua Anda harus segera dibawa ke IGD rumah sakit, sementara bahan paparan final masih tersisa satu bagian verifikasi angka.",
    options: [
      {
        label: "A",
        score: 3,
        text: "Tetap mengikuti rapat sampai selesai tanpa memberi tahu atasan mengenai kondisi orang tua agar terlihat tangguh dan profesional.",
        rationale:
          "Skor 3: Menjaga kehadiran rapat, tetapi tidak komunikatif atas kondisi darurat yang berisiko mengganggu konsentrasi dan kualitas paparan.",
      },
      {
        label: "B",
        score: 2,
        text: "Mengirim file draf mentah ke grup rapat lalu langsung menuju rumah sakit tanpa mengonfirmasi kesiapan pengganti penyaji.",
        rationale:
          "Skor 2: Tidak memastikan serah terima berjalan aman sehingga berpotensi mengacaukan rapat evaluasi pimpinan.",
      },
      {
        label: "C",
        score: 1,
        text: "Langsung mematikan ponsel kantor dan berangkat ke rumah sakit, lalu baru menjelaskan situasinya keesokan hari setelah rapat selesai.",
        rationale:
          "Jebakan Skor 1: Meninggalkan tanggung jawab kritis tanpa komunikasi dan tanpa mitigasi sama sekali.",
      },
      {
        label: "D",
        score: 5,
        text: "Segera melapor kepada atasan secara transparan, menyelesaikan verifikasi ringkas bagian akhir atau melakukan serah terima terstruktur beserta catatan poin kunci kepada rekan tim yang kompeten, lalu mengurus izin resmi untuk mendampingi orang tua.",
        rationale:
          "Skor 5: Menyeimbangkan profesionalisme, akuntabilitas serah terima, koordinasi pimpinan, dan penanganan darurat keluarga secara beretika.",
      },
      {
        label: "E",
        score: 4,
        text: "Meminta izin kepada atasan untuk pergi ke rumah sakit dan menyerahkan seluruh berkas paparan kepada rekan satu tim agar ia mempelajari sisanya sebelum rapat.",
        rationale:
          "Skor 4: Sudah berkoordinasi dan mendelegasikan, tetapi kurang tuntas karena tidak menyertakan verifikasi/catatan kunci agar pengganti siap penuh.",
      },
    ],
  },
  {
    number: 3,
    domain: "Teknologi Informasi & Komunikasi (TIK)",
    dilemma: "Inovasi Digital vs Keamanan Data & Kesiapan Tim",
    scenario:
      "Instansi Anda baru menerapkan aplikasi persuratan dan arsip digital resmi. Dua rekan senior di unit Anda masih kesulitan mengoperasikannya sehingga proses disposisi melambat, sementara atasan meminta seluruh laporan masuk sore ini.",
    options: [
      {
        label: "A",
        score: 5,
        text: "Menggunakan aplikasi resmi sesuai protokol keamanan data, menyisihkan waktu untuk membimbing kedua rekan senior dengan panduan langkah ringkas, dan berkoordinasi agar pembagian input sore ini tetap tepat waktu.",
        rationale:
          "Skor 5: Menggabungkan adaptasi TIK, kepatuhan keamanan data, kepedulian kolaboratif, dan ketuntasan target tim.",
      },
      {
        label: "B",
        score: 4,
        text: "Menyelesaikan seluruh bagian tugas Anda di aplikasi resmi terlebih dahulu, lalu membagikan tautan video tutorial resmi dari pusat TI kepada kedua rekan senior.",
        rationale:
          "Skor 4: Tertib menggunakan sistem resmi dan berbagi sumber belajar, namun belum memberi pendampingan aktif saat tenggat mendesak.",
      },
      {
        label: "C",
        score: 3,
        text: "Mengambil alih seluruh pekerjaan input kedua rekan senior setiap hari agar laporan unit selalu cepat selesai tanpa perlu melatih mereka.",
        rationale:
          "Skor 3: Cepat untuk jangka pendek, tetapi tidak membangun kemandirian tim dan menciptakan ketergantungan sistemik.",
      },
      {
        label: "D",
        score: 2,
        text: "Mengusulkan kepada atasan agar unit Anda kembali memakai pencatatan manual sementara waktu sampai seluruh pegawai terbiasa sendiri.",
        rationale:
          "Skor 2: Resisten terhadap transformasi digital instansi dan menunda pemecahan masalah adaptasi.",
      },
      {
        label: "E",
        score: 1,
        text: "Memindahkan sementara seluruh dokumen dinas berisi data pegawai dan warga ke layanan berbagi berkas akun pribadi gratis agar semua rekan lebih mudah mengeditnya.",
        rationale:
          "Jebakan Skor 1: Terdengar praktis dan 'solutif', tetapi melanggar keras keamanan informasi dan kerahasiaan data negara.",
      },
    ],
  },
  {
    number: 4,
    domain: "Jejaring Kerja & Sosial Budaya",
    dilemma: "Perbedaan Gaya Kerja & Latar Budaya Lintas Unit",
    scenario:
      "Anda ditunjuk memimpin tim lintas bidang yang terdiri atas pegawai dari latar budaya dan kebiasaan komunikasi berbeda untuk menyukseskan pekan layanan publik. Pada rapat kedua, muncul ketegangan karena satu kelompok terbiasa menyampaikan kritik sangat lugas, sedangkan kelompok lain merasa tersinggung karena terbiasa dengan gaya bahasa halus.",
    options: [
      {
        label: "A",
        score: 4,
        text: "Menenangkan forum dan mengingatkan seluruh peserta agar fokus pada daftar tugas masing-masing tanpa membawa perasaan pribadi ke dalam rapat.",
        rationale:
          "Skor 4: Menjaga fokus rapat, tetapi belum menjembatani pemahaman lintas gaya komunikasi sehingga potensi gesekan bisa muncul lagi.",
      },
      {
        label: "B",
        score: 3,
        text: "Memisahkan pembagian kerja kedua kelompok ke subtim terpisah agar mereka tidak perlu sering berinteraksi langsung.",
        rationale:
          "Skor 3: Menghindari konflik sesaat, tetapi melemahkan sinergi jejaring kerja dan tidak menyelesaikan akar perbedaan budaya.",
      },
      {
        label: "C",
        score: 2,
        text: "Meminta kelompok yang berbicara lugas untuk sepenuhnya mengubah cara bicaranya karena dinilai mengganggu keharmonisan rapat.",
        rationale:
          "Skor 2: Bersikap sepihak terhadap satu gaya komunikasi dan berisiko membuat sebagian anggota merasa dihakimi.",
      },
      {
        label: "D",
        score: 1,
        text: "Membiarkan perdebatan berlangsung agar mereka belajar sendiri menyesuaikan diri, sambil mempertimbangkan mengganti anggota yang terlalu sensitif.",
        rationale:
          "Jebakan Skor 1: Pasif membiarkan perpecahan tim sekaligus menunjukkan sikap tidak inklusif terhadap keberagaman karakter.",
      },
      {
        label: "E",
        score: 5,
        text: "Memfasilitasi dialog singkat yang saling menghargai, menyepakati aturan komunikasi konstruktif berbasis data bersama seluruh anggota, lalu mengarahkan kembali sinergi menuju target pekan layanan publik.",
        rationale:
          "Skor 5: Inklusif, objektif, merangkul kedua latar budaya, dan membangun kesepakatan kerja kolaboratif yang berkelanjutan.",
      },
    ],
  },
  {
    number: 5,
    domain: "Anti Radikalisme",
    dilemma: "Menyikapi Konten Intoleran & Anti-NKRI di Grup Internal",
    scenario:
      "Di grup percakapan tidak resmi pegawai unit kerja, seorang rekan kerja berulang kali meneruskan pesan berantai berisi ujaran kebencian terhadap kelompok agama tertentu serta ajakan tidak mematuhi simbol dan kebijakan negara yang sah. Beberapa anggota grup memilih diam karena sungkan.",
    options: [
      {
        label: "A",
        score: 4,
        text: "Menghubungi rekan tersebut secara pribadi untuk mengingatkan agar tidak membagikan konten sensitif di grup pegawai karena bisa mengganggu suasana kerja.",
        rationale:
          "Skor 4: Sudah berani menegur secara santun, tetapi belum meluruskan disinformasi/intoleransi di grup serta belum menimbang eskalasi bila berulang.",
      },
      {
        label: "B",
        score: 3,
        text: "Keluar dari grup percakapan tersebut agar tidak ikut terlibat dalam penyebaran konten yang bertentangan dengan nilai kebangsaan.",
        rationale:
          "Skor 3: Menjaga diri sendiri dari paparan, tetapi tidak mengambil peran pencegahan di lingkungan kerja ASN.",
      },
      {
        label: "C",
        score: 5,
        text: "Menyampaikan klarifikasi secara santun, objektif, dan tegas di grup mengenai komitmen ASN terhadap Pancasila, NKRI, dan toleransi, mengajak rekan tersebut berdiskusi secara konstruktif, serta melaporkan lewat jalur resmi pimpinan/PPK bila perilaku provokatif terus berulang.",
        rationale:
          "Skor 5: Tegas menjaga ideologi negara tanpa kekerasan verbal, memberi edukasi publik di grup agar norma jelas, dan siap menempuh mekanisme resmi bila terindikasi berlanjut.",
      },
      {
        label: "D",
        score: 2,
        text: "Membalas pesan rekan tersebut di grup dengan kata-kata keras dan melabelinya sebagai musuh negara di depan seluruh anggota agar langsung jera.",
        rationale:
          "Skor 2: Niat membela negara baik, tetapi cara represif dan mempermalukan justru memicu polarisasi dan melanggar etika komunikasi ASN.",
      },
      {
        label: "E",
        score: 1,
        text: "Membiarkan saja dan menganggap hal tersebut sebagai bentuk kebebasan berpendapat pribadi selama yang bersangkutan tetap menyelesaikan pekerjaan rutinnya.",
        rationale:
          "Jebakan Skor 1: Menormalisasi paham intoleran dan penolakan terhadap negara yang sah—bertentangan langsung dengan sumpah dan integritas ASN.",
      },
    ],
  },
];

const TKP_FAQS = [
  {
    question:
      "Berapa banyak poin yang hilang setiap kali terkena jebakan Skor 1 di TKP?",
    answer:
      "Setiap kali memilih opsi bernilai 1 alih-alih nilai 5, Anda langsung kehilangan 4 poin pada satu nomor saja—hampir setara salah menjawab 1 soal TWK atau TIU (5 poin). Jika terjadi hanya pada 5 dari 45 soal, Anda sudah membuang 20 poin bersih yang dapat menjatuhkan skor TKP dari 200+ menjadi sekitar 180.",
  },
  {
    question:
      "Apakah opsi TKP yang paling panjang selalu mendapat Skor 5?",
    answer:
      "Tidak. Panjang kalimat tidak menjamin Skor 5. Pada soal TKP HOTS CPNS 2026, banyak opsi jebakan ditulis panjang agar terlihat bijaksana—misalnya panjang lebar menjelaskan alasan 'meloloskan berkas kurang demi kemanusiaan' atau 'memakai layanan pribadi agar cepat'—padahal melanggar SOP dan bernilai 1 atau 2. Uji selalu dengan Kompas A-S-S-P, bukan panjang teks.",
  },
  {
    question:
      "Berapa target skor TKP yang aman agar kompetitif masuk kuota 3× formasi SKB?",
    answer:
      "Ambang batas resmi jalur umum KepmenPANRB 674/2026 adalah 166 (dari maksimal 225). Namun untuk bersaing aman di peringkat 3× formasi instansi ketat, targetkan minimal 192–200+, atau rata-rata 4,3–4,5 poin per soal (sekitar 20–25 soal Skor 5, sisanya Skor 4, dan nol Skor 1–2).",
  },
  {
    question:
      "Bagaimana strategi mengatur waktu 45 soal TKP agar tidak terburu-buru di akhir ujian?",
    answer:
      "Alokasikan 30–35 menit khusus untuk 45 soal TKP (sekitar 40–45 detik per soal) dan banyak peserta menempatkan TKP di awal atau tengah ujian saat stamina membaca masih prima. Baca pertanyaan terakhir terlebih dahulu untuk mengenali domainnya, eliminasi segera opsi ekstrem (Skor 1–2), lalu bandingkan dua kandidat terkuat (Skor 5 vs Skor 4) menggunakan Kompas A-S-S-P.",
  },
] as const;

function scoreBadgeClass(score: 5 | 4 | 3 | 2 | 1): string {
  if (score === 5) return "badge badge-green";
  if (score === 4) return "badge";
  if (score === 3) return "badge badge-neutral";
  if (score === 2) return "badge badge-amber";
  return "badge badge-danger";
}

export default function JebakanSkor1TkpCpnsPage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TKP", path: "/panduan/cara-cepat-tkp" },
    { name: "Bedakan Skor 5 vs 4 & Jebakan Skor 1 TKP", path: PAGE_PATH },
  ];

  return (
    <AppShell
      title="Cara Bedakan Skor 5 dan 4 TKP CPNS 2026 & Hindari Jebakan Skor 1"
      description="Panduan praktis menembus nilai TKP di atas 190 dengan Kompas A-S-S-P, tabel 6 domain resmi KepmenPANRB 674/2026, aturan prioritas dilema ganda, dan 5 studi kasus HOTS lengkap peringkat 5 sampai 1."
      action={
        <Link href="/panduan/latihan-tkp" className="button button-small">
          Latihan TKP Gratis
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline:
            "Cara Bedakan Skor 5 dan 4 TKP CPNS 2026 & Hindari Jebakan Skor 1",
          description:
            "Strategi nilai TKP di atas 190: Kompas A-S-S-P, perbandingan Skor 5, Skor 4, dan Jebakan Skor 1 pada 6 domain TKP, aturan dilema ganda, serta 5 studi kasus HOTS.",
          path: PAGE_PATH,
          imagePath: `${PAGE_PATH}/opengraph-image`,
          datePublished: PUBLISHED_DATE,
          dateModified: MODIFIED_DATE,
          about: [
            "Tes Karakteristik Pribadi (TKP) CPNS 2026",
            "Kompas A-S-S-P Skor 5 vs Skor 4",
            "Jebakan Skor 1 TKP HOTS",
            "6 Domain TKP KepmenPANRB 674/2026",
          ],
        })}
      />
      <JsonLd data={buildFaqJsonLd(TKP_FAQS)} />

      <Breadcrumbs items={breadcrumbs} />
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Dipublikasikan{" "}
        <time dateTime={PUBLISHED_DATE}>24 Desember 2026</time> · Acuan domain:
        6 Aspek TKP KepmenPANRB Nomor 674 Tahun 2026 (45 soal · maks 225 poin ·
        ambang batas umum 166)
      </p>

      <nav
        aria-label="Daftar isi strategi TKP"
        className="inline"
        style={{ gap: 8, marginBottom: 20 }}
      >
        {[
          { href: "#dampak-skor-1", label: "Mengapa Skor 1 Fatal" },
          { href: "#kompas-assp", label: "Kompas A-S-S-P" },
          { href: "#tabel-6-domain", label: "Tabel 6 Domain TKP" },
          { href: "#dilema-ganda", label: "Prioritas Dilema Ganda" },
          { href: "#studi-kasus-tkp", label: "5 Kasus HOTS (5→1)" },
          { href: "#faq-tkp", label: "FAQ" },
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
          aria-labelledby="dampak-skor-1"
          style={{ gap: 14 }}
        >
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                RINGKASAN CEPAT · MATEMATIKA SKOR TKP
              </p>
              <h2 id="dampak-skor-1">
                Mengapa 1 Jebakan Skor 1 TKP Lebih Mahal dari Dugaan Peserta?
              </h2>
            </div>
            <span className="badge badge-danger">1 Jebakan = -4 Poin</span>
          </div>
          <p style={{ margin: 0, fontSize: 15.5 }}>
            Setiap kali Anda memilih opsi <strong>Skor 1</strong> alih-alih{" "}
            <strong>Skor 5</strong> di TKP, Anda langsung kehilangan{" "}
            <strong>4 poin bersih</strong>—nyaris setara salah menjawab satu
            soal penuh TWK atau TIU (5 poin) yang jauh lebih menguras tenaga.
            Karena TKP memegang bobot terbesar dalam SKD (45 soal, maksimal{" "}
            <strong>225 poin</strong> atau 40,9% dari total 550) sekaligus
            menjadi <strong>penentu pertama saat nilai total seri</strong> pada
            peringkat 3× formasi BKN, memangkas jebakan Skor 1–2 dan konsisten
            memenangkan selisih Skor 5 atas Skor 4 adalah jalur paling stabil
            untuk menembus nilai TKP di atas 190–200.
          </p>

          <div className="score-grid" style={{ margin: "6px 0 0" }}>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Ambang Batas</span>
              <strong>166</strong>
              <span className="muted" style={{ display: "block", fontSize: 12 }}>
                Rata-rata 3,69 poin/soal
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Target Kompetitif</span>
              <strong>192+</strong>
              <span className="muted" style={{ display: "block", fontSize: 12 }}>
                Rata-rata 4,27 poin/soal
              </span>
            </div>
            <div style={{ paddingRight: 12 }}>
              <span className="eyebrow">Target Aman Ketat</span>
              <strong>200+</strong>
              <span className="muted" style={{ display: "block", fontSize: 12 }}>
                Rata-rata 4,44 poin/soal
              </span>
            </div>
            <div>
              <span className="eyebrow">Batas Maksimal</span>
              <strong>225</strong>
              <span className="muted" style={{ display: "block", fontSize: 12 }}>
                45 soal × 5 poin · Tie-break #1
              </span>
            </div>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="kompas-assp">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KERANGKA KEPUTUSAN · SKOR 5 VS SKOR 4
              </p>
              <h2 id="kompas-assp">
                Kompas A-S-S-P: Membedakan Opsi Skor 5 dari Opsi Skor 4
              </h2>
            </div>
            <span className="badge">
              <Compass size={13} aria-hidden="true" /> 4 Pilar Skor 5
            </span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Pada soal TKP HOTS, mengeliminasi Skor 1 dan 2 biasanya cepat—yang
            sering menyedot waktu adalah memilih antara dua opsi yang sama-sama
            terdengar positif (Skor 5 vs Skor 4). Gunakan uji cepat{" "}
            <strong>A-S-S-P</strong>: opsi Skor 5 hampir selalu memenuhi
            keempat pilar sekaligus, sedangkan opsi Skor 4 biasanya berhenti di
            tengah jalan pada satu atau dua pilar.
          </p>

          <div className="operations-grid">
            {ASSP_PILLARS.map((pillar, idx) => (
              <div
                key={`${pillar.code}-${idx}`}
                style={{
                  background: "var(--surface-subtle)",
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div className="inline" style={{ gap: 8 }}>
                  <span className="badge badge-green">{pillar.code}</span>
                  <h3 style={{ fontSize: 15, margin: 0 }}>{pillar.title}</h3>
                </div>
                <p style={{ margin: 0, fontSize: 13.5 }}>
                  <strong>Skor 5:</strong> {pillar.skor5}
                </p>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  <strong>Skor 4:</strong> {pillar.skor4}
                </p>
              </div>
            ))}
          </div>

          <div className="notice" style={{ alignItems: "flex-start" }}>
            <ShieldCheck size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <strong>Rumus Penentu Saat Ragu Antara 2 Opsi Bagus:</strong>{" "}
              Tanyakan, &ldquo;Opsi mana yang <em>langsung membereskan masalah secara sah</em>{" "}
              tanpa menunda, tanpa melempar tanggung jawab, dan tanpa melanggar
              SOP?&rdquo; Opsi yang punya <strong>tindakan konkret + mekanisme sah</strong>{" "}
              hampir selalu unggul 1 poin atas opsi yang baru bersifat normatif
              atau pasif.
            </div>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="tabel-6-domain">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                KEPMENPANRB 674/2026 · 6 ASPEK TKP
              </p>
              <h2 id="tabel-6-domain">
                Tabel Perbandingan 6 Domain TKP: Skor 5 vs Skor 4 vs Jebakan
                Skor 1
              </h2>
            </div>
            <span className="badge badge-green">6 Domain Lengkap</span>
          </div>

          <div
            role="region"
            aria-label="Tabel perbandingan 6 domain TKP Skor 5, Skor 4, dan Jebakan Skor 1"
            tabIndex={0}
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 680,
                borderCollapse: "collapse",
                fontSize: 14,
              }}
            >
              <caption className="sr-only">
                Karakteristik opsi Skor 5, Skor 4, dan Jebakan Skor 1 pada enam
                domain resmi TKP CPNS 2026
              </caption>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                  }}
                >
                  <th scope="col" style={{ padding: "10px 12px", width: "17%" }}>
                    Domain TKP
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", width: "28%" }}>
                    Ciri Khas Skor 5 (Ideal ASN)
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", width: "27%" }}>
                    Ciri Khas Skor 4 (Baik tapi Kurang Tuntas)
                  </th>
                  <th scope="col" style={{ padding: "10px 12px", width: "28%" }}>
                    Jebakan Skor 1 (Fatal / -4 Poin)
                  </th>
                </tr>
              </thead>
              <tbody>
                {SIX_DOMAIN_ROWS.map((row) => (
                  <tr
                    key={row.domain}
                    style={{
                      borderBottom: "1px solid var(--line)",
                      verticalAlign: "top",
                    }}
                  >
                    <td style={{ padding: "10px 12px", fontWeight: 650 }}>
                      {row.domain}
                    </td>
                    <td style={{ padding: "10px 12px" }}>{row.skor5}</td>
                    <td style={{ padding: "10px 12px" }} className="muted">
                      {row.skor4}
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        color: "var(--danger)",
                      }}
                    >
                      {row.jebakan1}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="dilema-ganda">
          <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                BENTURAN NILAI HOTS · PRIORITAS KEPUTUSAN
              </p>
              <h2 id="dilema-ganda">
                Aturan Prioritas 4 Dilema Ganda Paling Sering Keluar
              </h2>
            </div>
            <span className="badge badge-amber">Waspada Opsi &ldquo;Terlihat Baik&rdquo;</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Jebakan Skor 1 paling berbahaya bukanlah opsi yang jelas-jelas
            kasar, melainkan opsi yang terdengar penuh empati atau cepat
            tanggap tetapi diam-diam melanggar integritas, SOP, atau keamanan
            data. Pegang empat aturan prioritas berikut:
          </p>

          <div className="stack" style={{ gap: 14 }}>
            {DILEMMA_RULES.map((item) => (
              <div
                key={item.title}
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: 18,
                  background: "var(--surface-subtle)",
                }}
              >
                <h3 style={{ fontSize: 16, marginBottom: 6 }}>{item.title}</h3>
                <p style={{ margin: "0 0 8px", fontSize: 14 }}>
                  <strong>Prinsip Utama:</strong> {item.rule}
                </p>
                <p
                  style={{
                    margin: "0 0 8px",
                    fontSize: 13.5,
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <Check
                    size={16}
                    aria-hidden="true"
                    style={{
                      color: "var(--success)",
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  />
                  <span>{item.action}</span>
                </p>
                <p
                  className="muted"
                  style={{
                    margin: 0,
                    fontSize: 13,
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                    color: "var(--danger)",
                  }}
                >
                  <AlertTriangle
                    size={15}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: 2 }}
                  />
                  <span>{item.avoid}</span>
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="stack" aria-labelledby="studi-kasus-tkp">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              BEDAH TANGGA SKOR · PERINGKAT 5 SAMPAI 1
            </p>
            <h2 id="studi-kasus-tkp">
              5 Studi Kasus TKP HOTS Lengkap dengan Peringkat Skor 5→1
            </h2>
          </div>

          {TKP_CASES.map((item) => {
            const rankedOptions = [...item.options].sort(
              (a, b) => b.score - a.score,
            );
            return (
              <article
                key={item.number}
                className="panel stack"
                style={{ gap: 16 }}
              >
                <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
                  <span className="badge">
                    Kasus #{item.number} · {item.domain}
                  </span>
                  <span className="badge badge-neutral">{item.dilemma}</span>
                </div>

                <p style={{ margin: 0, fontWeight: 550 }}>{item.scenario}</p>

                <div className="stack" style={{ gap: 10 }}>
                  {rankedOptions.map((opt) => (
                    <div
                      key={opt.label}
                      style={{
                        padding: "12px 14px",
                        borderRadius: 10,
                        border:
                          opt.score === 5
                            ? "1px solid var(--success)"
                            : opt.score === 1
                              ? "1px solid var(--danger)"
                              : "1px solid var(--line)",
                        background:
                          opt.score === 5
                            ? "var(--success-soft)"
                            : opt.score === 1
                              ? "var(--danger-soft)"
                              : "var(--surface-subtle)",
                      }}
                    >
                      <div
                        className="between"
                        style={{ alignItems: "flex-start", gap: 10 }}
                      >
                        <p style={{ margin: 0, fontSize: 14 }}>
                          <strong>Opsi {opt.label}.</strong> {opt.text}
                        </p>
                        <span
                          className={scoreBadgeClass(opt.score)}
                          style={{ flexShrink: 0 }}
                        >
                          Skor {opt.score}
                        </span>
                      </div>
                      <p
                        className="muted"
                        style={{
                          margin: "6px 0 0",
                          fontSize: 13,
                          color:
                            opt.score === 5
                              ? "var(--success)"
                              : opt.score === 1
                                ? "var(--danger)"
                                : undefined,
                        }}
                      >
                        {opt.rationale}
                      </p>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </section>

        <section className="stack" aria-labelledby="faq-tkp">
          <h2 id="faq-tkp">
            Pertanyaan Umum Seputar Skor 5 dan Jebakan Skor 1 TKP
          </h2>
          {TKP_FAQS.map(({ question, answer }) => (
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

        <section className="panel stack" aria-labelledby="lanjutan-tkp">
          <h2 id="lanjutan-tkp">Lanjutkan Latihan TKP &amp; Strategi Skor Aman</h2>
          <p className="muted" style={{ margin: 0 }}>
            Latih insting membedakan Skor 5 vs Skor 4 langsung pada skenario
            interaktif per domain, lalu cek bagaimana tambahan 10–15 poin TKP
            mendorong peluang lolos peringkat 3× formasi SKB.
          </p>
          <div className="inline">
            <Link
              className="button button-small button-secondary"
              href="/panduan/latihan-tkp"
            >
              Latihan 30 Skenario TKP{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/cara-cepat-tkp"
            >
              Panduan Cara Cepat TKP{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              className="button button-small button-secondary"
              href="/panduan/skor-aman-skd-cpns"
            >
              Riset Skor Aman 3× Formasi{" "}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 540 }}>
            <h2>Cek apakah skor TKP-mu sudah stabil di atas 190</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Kerjakan simulasi CAT 110 soal (termasuk 45 soal TKP HOTS) dalam
              100 menit di TOCPNS dan evaluasi langsung distribusi jawaban Skor
              5, 4, 3, 2, dan 1 milikmu.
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
