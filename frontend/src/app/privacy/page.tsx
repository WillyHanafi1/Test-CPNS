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
    title: "Kebijakan Privasi",
    description: donationsEnabled()
      ? "Penjelasan mengenai data yang dikumpulkan, penyimpanan sesi latihan, visibilitas leaderboard dan donasi, serta perlindungan privasi di TOCPNS."
      : "Penjelasan mengenai data yang dikumpulkan, penyimpanan sesi latihan, visibilitas leaderboard, serta perlindungan privasi di TOCPNS.",
    path: "/privacy",
  });
}

export default function PrivacyPage() {
  const enabled = donationsEnabled();
  return (
    <AppShell
      title="Kebijakan Privasi"
      description="Kami hanya mengumpulkan data yang benar-benar diperlukan untuk menjalankan simulasi dan mencatat progres belajarmu."
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Kebijakan Privasi", path: "/privacy" },
        ])}
      />
      <Breadcrumbs
        items={[
          { name: "Beranda", path: "/" },
          { name: "Kebijakan Privasi", path: "/privacy" },
        ]}
      />
      <p className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
        Terakhir diperbarui: {dateLabel(CONTENT_DATES.privacy)}
      </p>
      <div className="stack" style={{ maxWidth: 820 }}>
        <section className="panel stack">
          <h2>1. Data yang kami kumpulkan</h2>
          <p className="muted">
            Saat kamu membuat akun dan berlatih di TOCPNS, kami menyimpan:
          </p>
          <ul className="prose-list muted">
            <li>
              <strong>Data profil dasar:</strong> nama tampilan, alamat email,
              password yang di-hash dengan bcrypt (atau identitas email
              terverifikasi saat masuk dengan Google), serta nomor telepon dan
              target instansi jika kamu mengisinya secara opsional di halaman
              Akun.
            </li>
            <li>
              <strong>Data latihan</strong> mencakup waktu mulai dan selesai sesi,
              durasi soal dan daftar soal tampil di tab yang terlihat, urutan kunjungan,
              pilihan dan perubahan jawaban, tanda ragu, skor TWK/TIU/TKP,
              serta laporan koreksi soal atau masukan yang kamu kirimkan.
            </li>
            <li>
              <strong>Data transaksi:</strong> ID pesanan (
              <code>order_id</code>), nominal, jenis transaksi
              {enabled ? " (Pro atau donasi)" : ""}, waktu dan status verifikasi
              pembayaran dari penyedia pembayaran resmi (DOKU). Kami tidak
              menyimpan nomor kartu kredit/debit atau kredensial perbankanmu di
              server kami.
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
            mengirimkan tautan pemulihan password saat kamu memintanya.
            Analisis cara mengerjakan soal hanya ditampilkan di akunmu dan
            tidak memengaruhi nilai atau peringkat.
          </p>
          <p className="muted">
            Statistik gabungan membantu pengelola menilai kualitas soal.
            Pembanding di pembahasan memakai minimal 20 peserta lain pada versi paket yang sama.
            Untuk memeriksa kecepatan tampilan, kami menghitung waktu perpindahan
            menurut cara navigasi dan waktu hingga skor tampil. Kami menghitung
            tampilan prioritas serta pembukaan pembahasan biasa dan prioritas.
            Server menyimpan hitungan gabungan ini tanpa
            identitas, nomor soal atau jawaban selama tujuh hari sejak pembaruan terakhir.
          </p>
        </section>

        <section className="panel stack">
          <h2>
            3. Visibilitas pada Leaderboard{enabled ? " & papan dukungan" : ""}
          </h2>
          <p className="muted">
            Kami menjaga agar alamat email dan nomor teleponmu tidak pernah
            ditampilkan ke publik:
          </p>
          <ul className="prose-list muted">
            <li>
              <strong>Leaderboard:</strong> peserta yang masuk dapat melihat
              nama tampilan ringkas dan skor percobaan pertama pada versi paket
              yang sama.
            </li>
            {enabled && (
              <li>
                <strong>
                  Papan dukungan (
                  <Link className="markdown-link" href="/donasi">
                    /donasi
                  </Link>
                  ):
                </strong>{" "}
                kamu bebas memilih untuk menampilkan nama profil atau tampil
                sebagai <strong>Anonim</strong> saat mengirim dukungan, dan
                pilihan tersebut dapat diubah kapan saja melalui riwayat
                transaksi di halaman Akun. Nominal dan pesan tetap tampil di
                papan publik saat nama disembunyikan. Hindari menyertakan data
                pribadi dalam pesan.
              </li>
            )}
          </ul>
        </section>

        <section className="panel stack">
          <h2>4. Cookie &amp; penyimpanan lokal</h2>
          <p className="muted">
            TOCPNS menggunakan <em>HttpOnly Cookie</em> untuk menjaga keamanan
            sesi masuk, serta penyimpanan lokal browser (
            <code>localStorage</code> dan <code>sessionStorage</code>) untuk
            menyimpan pilihan tema tampilan (Terang / Gelap / Sistem) dan
            cadangan sementara antrean jawaban ujian ketika koneksi terputus.
            Catatan aktivitas soal yang menunggu sinkronisasi disimpan
            sementara di tab ujian.
            Cadangan jawaban lokal otomatis dibersihkan saat kamu keluar dari
            akun.
          </p>
        </section>

        <section className="panel stack">
          <h2>5. Penyimpanan &amp; pengelolaan data</h2>
          <p className="muted">
            Kami menyimpan profil dan riwayat latihan agar kamu bisa memakai
            akun dan melihat perkembanganmu. Durasi, urutan aksi dan pilihan
            disimpan bersama riwayat sesi sampai riwayat tersebut dihapus.
            Kami menyimpan cadangan data
            terenkripsi untuk memulihkan layanan jika perlu. Setelah akun
            ditutup, kami mungkin masih menyimpan catatan transaksi untuk
            pembukuan atau penyelesaian sengketa.
          </p>
          <p className="muted">
            Kamu dapat memperbarui nama lengkap, nomor telepon, dan target
            instansi melalui halaman <strong>Akun</strong>. Untuk meminta akses,
            koreksi, atau penghapusan data, hubungi kami melalui{" "}
            <a
              className="markdown-link"
              href={mailtoHref("Permintaan data TOCPNS")}
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            atau WhatsApp{" "}
            <a
              className="markdown-link"
              href={whatsappHref(
                "Halo Admin TOCPNS, saya ingin mengajukan pertanyaan terkait privasi data akun...",
              )}
              target="_blank"
              rel="noreferrer"
            >
              {SUPPORT_WHATSAPP_DISPLAY}
            </a>
            . Kami akan memverifikasi kepemilikan akun dan mengabari hasil serta
            data yang masih perlu dipertahankan.
          </p>
          <div className="inline">
            <Link className="button" href="/support">
              Kontak &amp; Bantuan
            </Link>
            <Link className="button button-secondary" href="/terms">
              Ketentuan Layanan
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
