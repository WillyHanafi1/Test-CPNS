import type { Metadata } from "next";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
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

type FaqItem = {
  question: string;
  answer: string;
  invitation?: boolean;
};

const FAQ_SECTIONS: ReadonlyArray<{
  id: string;
  title: string;
  items: ReadonlyArray<FaqItem>;
}> = [
  {
    id: "gratis-referral",
    title: "Latihan Gratis & Referral",
    items: [
      {
        question: "Berapa tryout yang bisa saya kerjakan gratis?",
        answer:
          "TO 1 gratis untuk semua peserta. Kalau kamu daftar lewat undangan, kamu juga bisa buka TO 2 setelah menyelesaikan TO 1 sesuai syarat. Kamu bisa buka TO 2 dengan 1 teman aktif dan TO 3 dengan total 2 teman aktif. Totalnya sampai 330 soal gratis.",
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
    ],
  },
  {
    id: "simulasi-cat",
    title: "Simulasi CAT & Penilaian",
    items: [
      {
        question: "Apa yang dimaksud soal HOTS di TOCPNS?",
        answer:
          "Soal HOTS (Higher Order Thinking Skills) melatih penalaran, misalnya dengan meminta kamu membandingkan data atau menimbang pilihan. Latihan juga mencakup soal pengetahuan dan penerapan.",
      },
      {
        question: "Bagaimana cara mulai latihan?",
        answer:
          "Pilih paket pada halaman Paket Soal, masuk ke akun, lalu baca persiapan dan tekan Mulai ujian. Timer baru dimulai setelah sesi dibuat.",
      },
      {
        question: "Apakah hasil latihan berarti lulus seleksi resmi?",
        answer:
          "Simulasi memakai acuan kebutuhan umum SKD CPNS 2026 dari KepmenPANRB Nomor 674 Tahun 2026 (TWK 65 · TIU 80 · TKP 166). Untuk seleksi resmi, ikuti aturan tahun dan formasi yang kamu lamar.",
      },
      {
        question: "Di mana pembahasan dan analisis kelemahan topik tersedia?",
        answer:
          "Buka Riwayat, pilih tryout yang sudah selesai, lalu tekan Pembahasan. Di Statistik & Topik, kamu bisa melihat perkembangan skor dan topik yang perlu dilatih lagi. Hasil latihannya tetap bisa kamu buka setelah Pro berakhir.",
      },
    ],
  },
  {
    id: "pro-pembayaran",
    title: "Paket Pro & Pembayaran",
    items: [
      {
        question: "Apa yang termasuk dalam Paket Pro?",
        answer:
          "Kamu bisa mengerjakan semua paket yang sudah terbit selama 365 hari setelah pembayaran dikonfirmasi. Bayar sekali. Untuk tryout terjadwal, ikuti jadwal dan aturan paketnya.",
      },
      {
        question: "Bagaimana pembayaran diverifikasi dan bagaimana jika tertunda?",
        answer:
          "Kami mencocokkan pembayaran dengan catatan DOKU. Kalau statusnya masih menunggu, cek Riwayat Transaksi di Akun. Jika butuh bantuan, hubungi admin dan sertakan ID transaksi (Order ID).",
      },
    ],
  },
  {
    id: "akun-teknis",
    title: "Akun & Teknis",
    items: [
      {
        question: "Bagaimana jika koneksi terputus saat ujian?",
        answer:
          "Waktu ujian tetap berjalan. Jawaban yang belum terkirim ditandai dan dikirim ulang saat koneksi kembali. Hasil dihitung dari jawaban yang sudah tersimpan. Kamu akan diberi tahu jika ada jawaban yang belum tercatat.",
      },
      {
        question: "Bagaimana jika lupa password atau kesulitan masuk akun?",
        answer:
          "Pilih Lupa password di halaman Masuk untuk mendapat link lewat email, atau gunakan akun Google yang sudah terdaftar. Kalau masih sulit masuk, hubungi admin lewat WhatsApp atau email.",
      },
    ],
  },
];

const FAQ_ITEMS: ReadonlyArray<FaqItem> = FAQ_SECTIONS.flatMap(
  (section) => section.items,
);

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
        <Breadcrumbs
          items={[
            { name: "Beranda", path: "/" },
            { name: "FAQ & Bantuan", path: "/faq" },
          ]}
        />
        {FAQ_SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="stack"
            style={{ gap: 12 }}
          >
            <h2 style={{ fontSize: 18 }}>{section.title}</h2>
            {section.items.map(({ question, answer, invitation }) => (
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
                  {invitation && (
                    <>
                      {" "}
                      <Link className="markdown-link" href="/referral">
                        Lihat cara dapat bonus.
                      </Link>
                    </>
                  )}
                </p>
              </details>
            ))}
          </section>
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
            <Link href="/catalog" className="button button-secondary">
              Lihat Paket Soal
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
