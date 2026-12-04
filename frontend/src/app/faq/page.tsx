import type { Metadata } from "next";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import JsonLd from "@/components/JsonLd";
import { proInvitationReward, tryoutBonusRequirement } from "@/lib/referrals";
import {
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP_DISPLAY,
  whatsappHref,
} from "@/lib/contact";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "FAQ & Panduan Latihan SKD CPNS",
  description:
    "Jawaban pertanyaan umum seputar soal HOTS TWK/TIU/TKP, simulasi CAT TOCPNS, Paket Pro 365 hari, verifikasi pembayaran DOKU, dan pemulihan akun.",
  path: "/faq",
  keywords: [
    "faq tocpns",
    "panduan tryout cpns",
    "cara latihan cat skd",
    "pembayaran doku tocpns",
  ],
});

const FAQ_ITEMS: ReadonlyArray<{ question: string; answer: string; invitation?: boolean }> = [
  {
    question: "Berapa tryout yang bisa saya kerjakan gratis?",
    answer: "TO 1 gratis untuk semua peserta. Kalau kamu daftar lewat undangan, kamu juga bisa buka TO 2 setelah menyelesaikan TO 1 sesuai syarat. Kamu bisa buka TO 2 dengan 1 teman aktif dan TO 3 dengan total 2 teman aktif. Totalnya sampai 330 soal gratis.",
    invitation: true,
  },
  {
    question: "Kapan teman dihitung aktif?",
    answer: `Temanmu harus daftar lewat link atau kodemu, lalu menyelesaikan TO 1. ${tryoutBonusRequirement}`,
    invitation: true,
  },
  {
    question: "Apa bonus undangan untuk peserta Pro?",
    answer: proInvitationReward,
    invitation: true,
  },
  {
    question: "Apa yang dimaksud soal HOTS di TOCPNS?",
    answer:
      "Soal HOTS (Higher Order Thinking Skills) melatih penalaran, misalnya dengan meminta kamu membandingkan data atau menimbang pilihan. Latihan juga mencakup soal pengetahuan dan penerapan.",
  },
  {
    question: "Bagaimana cara mulai latihan?",
    answer:
      "Pilih paket pada katalog, masuk ke akun, lalu baca persiapan dan tekan Mulai ujian. Timer baru dimulai setelah sesi dibuat.",
  },
  {
    question: "Apa yang termasuk dalam Paket Pro?",
    answer:
      "Semua paket soal peserta yang terbit dan siap selama masa aktif (365 hari sejak pembayaran terverifikasi). Tidak ada tagihan berulang otomatis. Jadwal dan aturan percobaan tryout terjadwal tetap berlaku.",
  },
  {
    question: "Bagaimana jika koneksi terputus saat ujian?",
    answer:
      "Pilihan yang belum mendapat konfirmasi ditandai sebagai tertunda dan dicoba lagi ketika koneksi pulih. Waktu tetap berjalan di server. Setelah waktu habis, kamu akan melihat hasil berdasarkan jawaban yang sudah diterima dan pemberitahuan jika ada pilihan terakhir dari tab ini yang belum tercatat.",
  },
  {
    question: "Apakah hasil latihan berarti lulus seleksi resmi?",
    answer:
      "Simulasi memakai acuan kebutuhan umum SKD CPNS 2026 dari KepmenPANRB Nomor 674 Tahun 2026 (TWK 65 · TIU 80 · TKP 166). Untuk seleksi resmi, ikuti aturan tahun dan formasi yang kamu lamar.",
  },
  {
    question: "Di mana pembahasan dan analisis kelemahan topik tersedia?",
    answer:
      "Buka Riwayat, pilih sesi yang selesai, lalu tekan Pembahasan. Untuk melihat tren nilai dan sub-topik yang perlu diperkuat, buka halaman Statistik & Topik dari Beranda atau Riwayat. Hasil latihan sendiri tetap dapat dibaca sesudah masa Pro berakhir.",
  },
  {
    question: "Bagaimana pembayaran diverifikasi dan bagaimana jika tertunda?",
    answer:
      "Status transaksi diperiksa langsung di server melalui DOKU. Kembali dari halaman pembayaran tidak otomatis berarti transaksi berhasil. Jika status masih menunggu atau mengalami kendala, buka Riwayat Transaksi di Akun atau hubungi kami dengan menyertakan ID Transaksi (Order ID).",
  },
  {
    question: "Bagaimana jika lupa password atau kesulitan masuk akun?",
    answer:
      "Gunakan link Lupa password pada halaman Masuk untuk menerima link reset password melalui email, atau masuk menggunakan akun Google yang terdaftar. Jika masih terkendala, hubungi WhatsApp atau Email admin kami tanpa perlu masuk akun.",
  },
];

export default function Help() {
  return (
    <AppShell
      title="Ada yang ingin ditanyakan?"
      description="Panduan singkat agar latihanmu tetap lancar."
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "FAQ & Bantuan", path: "/faq" },
        ])}
      />
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />
      <div className="stack" style={{ maxWidth: 780 }}>
        {FAQ_ITEMS.map(({ question, answer, invitation }) => (
          <details className="panel" key={question}>
            <summary style={{ cursor: "pointer", fontWeight: 650 }}>
              {question}
            </summary>
            <p className="muted" style={{ marginTop: 14 }}>
              {answer}
              {invitation && <> <Link className="text-accent underline" href="/referral">Lihat cara dapat bonus.</Link></>}
            </p>
          </details>
        ))}
        <section className="panel stack">
          <div>
            <h2>Masih butuh bantuan?</h2>
            <p className="muted" style={{ marginTop: 6 }}>
              Untuk kendala soal, gunakan tombol{" "}
              <strong>Laporkan masalah soal</strong> pada halaman Pembahasan.
              Untuk kendala akun, transaksi, atau pertanyaan lain, hubungi kami
              langsung melalui WhatsApp ({SUPPORT_WHATSAPP_DISPLAY}) atau email (
              {SUPPORT_EMAIL}).
            </p>
          </div>
          <div className="inline">
            <Link href="/support" className="button">
              Kontak & Bantuan
            </Link>
            <a
              href={whatsappHref("Halo Admin TOCPNS, saya ingin bertanya...")}
              target="_blank"
              rel="noreferrer"
              className="button button-secondary"
            >
              Chat WhatsApp
            </a>
            <Link href="/account" className="button button-secondary">
              Buka akun
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
