import type { Metadata } from "next";
import { donationsEnabled } from "@/lib/donation-feature";

import Link from "next/link";
import AppShell from "@/components/AppShell";
import JsonLd from "@/components/JsonLd";
import {
  mailtoHref,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP_DISPLAY,
} from "@/lib/contact";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildPageMetadata({
  title: "Kebijakan Privasi",
  description:
    donationsEnabled() ? "Penjelasan mengenai data yang dikumpulkan, penyimpanan sesi latihan, visibilitas peringkat dan donasi, serta perlindungan privasi di TOCPNS." : "Penjelasan mengenai data yang dikumpulkan, penyimpanan sesi latihan, visibilitas peringkat, serta perlindungan privasi di TOCPNS.",
  path: "/privacy",
  });
}

export default function PrivacyPage() {
  const enabled = donationsEnabled();
  return (
    <AppShell
      title="Kebijakan privasi"
      description="Kami hanya mengumpulkan data yang benar-benar diperlukan untuk menjalankan simulasi dan mencatat progres belajarmu."
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Kebijakan Privasi", path: "/privacy" },
        ])}
      />
      <div className="stack" style={{ maxWidth: 820 }}>
        <section className="panel stack">
          <h2>1. Data yang kami kumpulkan</h2>
          <p className="muted">
            Saat kamu membuat akun dan berlatih di TOCPNS, kami menyimpan:
          </p>
          <ul className="check-list muted">
            <li>
              <span>
                • <strong>Data profil dasar:</strong> nama tampilan, alamat
                email, kata sandi yang di-hash dengan bcrypt (atau identitas
                email terverifikasi saat masuk dengan Google), serta nomor
                telepon dan target instansi jika kamu mengisinya secara opsional
                di halaman Akun.
              </span>
            </li>
            <li>
              <span>
                • <strong>Data latihan:</strong> waktu mulai dan selesai sesi,
                pilihan jawaban, skor TWK/TIU/TKP, serta laporan koreksi soal
                atau masukan yang kamu kirimkan.
              </span>
            </li>
            <li>
              <span>
                • <strong>Data transaksi:</strong> ID pesanan (`order_id`),
                nominal, jenis transaksi{enabled ? " (Pro atau donasi)" : ""}, waktu dan status
                verifikasi pembayaran dari penyedia pembayaran resmi (DOKU).
                Kami tidak menyimpan nomor kartu kredit/debit atau kredensial
                perbankanmu di server kami.
              </span>
            </li>
          </ul>
        </section>

        <section className="panel stack">
          <h2>2. Bagaimana data digunakan</h2>
          <p className="muted">
            Data tersebut digunakan semata-mata untuk menyediakan pengalaman
            simulasi CAT, menyimpan jawaban selama ujian berlangsung,
            menampilkan hasil dan pembahasan, menyajikan analisis perkembangan
            topik belajarmu, memverifikasi masa aktif keanggotaan Pro, serta
            mengirimkan tautan pemulihan kata sandi saat kamu memintanya.
          </p>
        </section>

        <section className="panel stack">
          <h2>3. Visibilitas pada peringkat{enabled ? " & papan donasi" : ""}</h2>
          <p className="muted">
            Kami menjaga agar alamat email dan nomor teleponmu tidak pernah
            ditampilkan ke publik:
          </p>
          <ul className="check-list muted">
            <li>
              <span>
                • <strong>Peringkat latihan:</strong> peserta yang masuk dapat
                melihat nama samaran dan skor pada versi paket yang sama.
              </span>
            </li>
            {enabled && (
          <li>
              <span>
                • <strong>Papan dukungan (`/donasi`):</strong> kamu bebas
                memilih untuk menampilkan nama profil atau tampil sebagai{" "}
                <strong>Anonim</strong> saat mengirim dukungan, dan pilihan
                tersebut dapat diubah kapan saja melalui riwayat transaksi di
                halaman Akun. Nominal dan pesan tetap tampil di papan publik
                saat nama disembunyikan. Hindari menyertakan data pribadi dalam
                pesan.
              </span>
            </li>
        )}
          </ul>
        </section>

        <section className="panel stack">
          <h2>4. Cookie & penyimpanan lokal</h2>
          <p className="muted">
            TOCPNS menggunakan <em>HttpOnly Cookie</em> untuk menjaga keamanan
            sesi masuk, serta penyimpanan lokal browser (`localStorage` dan
            `sessionStorage`) untuk menyimpan pilihan tema tampilan (Terang /
            Gelap / Sistem) dan cadangan sementara antrean jawaban ujian ketika
            koneksi terputus. Cadangan jawaban lokal otomatis dibersihkan saat
            kamu keluar dari akun.
          </p>
        </section>

        <section className="panel stack">
          <h2>5. Penyimpanan & pengelolaan data</h2>
          <p className="muted">
            Kami menyimpan profil dan riwayat latihan agar kamu bisa memakai
            akun dan melihat perkembanganmu. Kami menyimpan cadangan data
            terenkripsi untuk memulihkan layanan jika perlu. Setelah akun
            ditutup, kami mungkin masih menyimpan catatan transaksi untuk
            pembukuan atau penyelesaian sengketa.
          </p>
          <p className="muted">
            Kamu dapat memperbarui nama lengkap, nomor telepon, dan target
            instansi melalui halaman <strong>Akun</strong>. Untuk meminta akses,
            koreksi, atau penghapusan data, hubungi kami melalui{" "}
            <a href={mailtoHref("Permintaan data TOCPNS")}>{SUPPORT_EMAIL}</a>{" "}
            atau WhatsApp <strong>{SUPPORT_WHATSAPP_DISPLAY}</strong>. Kami akan
            memverifikasi kepemilikan akun dan mengabari hasil serta data yang
            masih perlu dipertahankan.
          </p>
          <div className="inline">
            <Link className="button" href="/account">
              Kelola profil akun
            </Link>
            <Link className="button button-secondary" href="/support">
              Kontak & dukungan
            </Link>
            <Link className="button button-secondary" href="/terms">
              Ketentuan layanan
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
