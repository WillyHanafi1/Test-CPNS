import type { Metadata } from "next";
import { donationsEnabled } from "@/lib/donation-feature";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import {
  mailtoHref,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP_DISPLAY,
  whatsappHref,
} from "@/lib/contact";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  CONTENT_DATES,
} from "@/lib/seo";
import { dateLabel } from "@/lib/api";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildPageMetadata({
    title: "Ketentuan Layanan",
    description: donationsEnabled()
      ? "Syarat dan ketentuan penggunaan platform latihan simulasi CAT CPNS, keanggotaan Pro, donasi, dan kebijakan transaksi di TOCPNS."
      : "Syarat dan ketentuan penggunaan platform latihan simulasi CAT CPNS, keanggotaan Pro, dan kebijakan transaksi di TOCPNS.",
    path: "/terms",
  });
}

export default function TermsPage() {
  const enabled = donationsEnabled();
  return (
    <AppShell
      title="Ketentuan Layanan"
      description="Aturan dasar yang sederhana dan transparan agar ruang belajar tetap nyaman bagi semua peserta."
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Ketentuan Layanan", path: "/terms" },
        ])}
      />
      <Breadcrumbs
        items={[
          { name: "Beranda", path: "/" },
          { name: "Ketentuan Layanan", path: "/terms" },
        ]}
      />
      <p className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
        Terakhir diperbarui: {dateLabel(CONTENT_DATES.legal)}
      </p>
      <div className="stack" style={{ maxWidth: 820 }}>
        <section className="panel stack">
          <h2>1. Ruang lingkup &amp; independensi layanan</h2>
          <p className="muted">
            TOCPNS menyediakan layanan simulasi Computer Assisted Test (CAT),
            rekapitulasi nilai, analisis topik latihan, dan pembahasan soal
            untuk membantu persiapan mandiri peserta seleksi CPNS.
          </p>
          <p className="muted">
            <strong>Pernyataan non-afiliasi:</strong> TOCPNS adalah platform
            edukasi independen dan <strong>bukan</strong> bagian dari Badan
            Kepegawaian Negara (BKN), Kementerian PANRB, maupun instansi
            pemerintah mana pun. Nilai dan status ambang batas pada aplikasi
            merupakan indikator latihan dan bukan hasil seleksi resmi.
          </p>
        </section>

        <section className="panel stack">
          <h2>2. Akun peserta &amp; penggunaan wajar</h2>
          <p className="muted">
            Setiap akun ditujukan untuk penggunaan pribadi satu peserta. Demi
            menjaga kelancaran server bersama, peserta diharapkan tidak
            menyebarkan kredensial akun secara massal, tidak melakukan ekstraksi
            otomatis (<em>scraping</em>) terhadap bank soal, serta tidak
            mengganggu jalannya sesi simulasi peserta lain.
          </p>
        </section>

        <section className="panel stack">
          <h2>3. Keanggotaan Pro &amp; pembayaran</h2>
          <p className="muted">
            Keanggotaan Pro membuka seluruh paket latihan Pro yang telah terbit
            dan siap selama masa aktif yang tertera saat pembelian (standar{" "}
            <strong>365 hari</strong> sejak pembayaran terverifikasi di server).
          </p>
          <ul className="prose-list muted">
            <li>
              Pembayaran bersifat <strong>satu kali per masa aktif</strong>{" "}
              melalui DOKU—tidak ada pemotongan atau perpanjangan otomatis
              bulanan/tahunan.
            </li>
            <li>
              Paket tryout terjadwal tetap mengikuti jadwal pembukaan dan aturan
              percobaan yang berlaku pada paket tersebut.
            </li>
            <li>
              Setelah masa aktif Pro berakhir, hasil dan pembahasan dari sesi
              latihan milik sendiri yang sudah selesai tetap dapat dibaca
              melalui halaman Riwayat.
            </li>
          </ul>
        </section>

        {enabled && (
          <section className="panel stack">
            <h2>4. Dukungan &amp; donasi sukarela</h2>
            <p className="muted">
              Halaman Donasi disediakan bagi pengguna yang ingin membantu biaya
              pemeliharaan server dan pengembangan platform secara sukarela.
              Donasi terpisah dari pembelian Keanggotaan Pro dan tidak
              diperlukan untuk mengakses fitur yang sudah menjadi hak akunmu.
            </p>
          </section>
        )}

        <section className="panel stack">
          <h2>
            {enabled ? 5 : 4}. Kebijakan kendala transaksi &amp; pengembalian
            dana
          </h2>
          <p className="muted">
            Jika terjadi pembayaran ganda atau saldo sudah terpotong tetapi
            status pembayaran belum terkonfirmasi, silakan hubungi kontak resmi
            kami dengan menyertakan <strong>ID transaksi (Order ID)</strong>,
            waktu pembayaran, dan bukti bayar yang telah menyamarkan informasi
            sensitif. Tim kami akan memeriksa catatan DOKU dan mengabari tindak
            lanjut akses atau pengembalian kelebihan bayar sesuai ketentuan
            metode pembayaranmu.
          </p>
        </section>

        <section className="panel stack">
          <h2>{enabled ? 6 : 5}. Kontak resmi</h2>
          <p className="muted">
            Jika kamu memiliki pertanyaan mengenai ketentuan ini atau mengalami
            kendala selama menggunakan TOCPNS, silakan hubungi kami melalui:
          </p>
          <p className="muted">
            WhatsApp:{" "}
            <a
              className="markdown-link"
              href={whatsappHref(
                "Halo Admin TOCPNS, saya ingin bertanya mengenai ketentuan layanan...",
              )}
              target="_blank"
              rel="noreferrer"
            >
              {SUPPORT_WHATSAPP_DISPLAY}
            </a>{" "}
            · Email:{" "}
            <a
              className="markdown-link"
              href={mailtoHref("Pertanyaan Ketentuan Layanan TOCPNS")}
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
          <div className="inline">
            <Link className="button" href="/support">
              Kontak &amp; Bantuan
            </Link>
            <Link className="button button-secondary" href="/privacy">
              Kebijakan Privasi
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
