import type { Metadata } from "next";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata(
  "Halaman Tidak Ditemukan",
);

export default function NotFound() {
  return (
    <AppShell
      title="Halaman tidak ditemukan."
      description="Alamat ini mungkin sudah berubah. Kamu bisa melanjutkan dari paket soal atau kembali ke beranda."
    >
      <section className="panel stack" style={{ maxWidth: 640 }}>
        <p className="eyebrow">ERROR 404</p>
        <p className="muted">
          Tautan yang kamu buka tidak tersedia atau sudah dipindahkan. Gunakan
          tautan di bawah ini untuk melanjutkan latihan.
        </p>
        <div className="inline">
          <Link className="button" href="/catalog">
            Lihat Paket Soal
          </Link>
          <Link className="button button-secondary" href="/">
            Kembali ke Beranda
          </Link>
          <Link className="button button-secondary" href="/faq">
            Bantuan
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
