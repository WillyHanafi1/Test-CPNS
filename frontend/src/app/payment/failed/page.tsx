"use client";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { whatsappHref } from "@/lib/contact";
export default function Failed() {
  return (
    <AppShell
      title="Pembayaran belum selesai"
    >
      <section className="panel stack" style={{ maxWidth: 620 }}>
        <p className="muted">
          Cek riwayat transaksi sebelum bayar lagi agar tidak bayar dua kali.
        </p>
        <div className="inline">
          <Link className="button" href="/account">
            Buka riwayat transaksi
          </Link>
          <Link className="button button-secondary" href="/support">
            Kontak & bantuan
          </Link>
          <a
            className="button button-secondary"
            href={whatsappHref(
              "Halo Admin TOCPNS, saya mengalami kendala saat membayar.",
            )}
            target="_blank"
            rel="noreferrer"
          >
            Chat WhatsApp
          </a>
        </div>
        <Link className="muted" href="/catalog">
          ← Kembali ke paket soal
        </Link>
      </section>
    </AppShell>
  );
}
