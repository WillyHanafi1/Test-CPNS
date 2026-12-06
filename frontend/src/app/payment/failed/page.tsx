"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell, { Loading } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { recalledPayment } from "@/lib/api";
import { whatsappHref } from "@/lib/contact";

function FailedContent() {
  const params = useSearchParams();
  const { user } = useAuth();
  const orderId =
    params.get("order_id") || (user ? recalledPayment(user.id) : "");

  return (
    <AppShell title="Pembayaran belum selesai">
      <section className="panel stack" style={{ maxWidth: 620 }}>
        <span className="badge badge-danger" style={{ alignSelf: "flex-start" }}>
          Belum selesai
        </span>
        <p className="muted">
          Cek status pesanan atau riwayat transaksi sebelum membayar ulang agar
          tidak terjadi pembayaran ganda.
        </p>
        {orderId && (
          <p className="muted transaction-id" style={{ fontSize: 13 }}>
            ID Transaksi: <strong>{orderId}</strong>
          </p>
        )}
        <div className="inline">
          {user && orderId ? (
            <Link
              className="button"
              href={`/payment/success?order_id=${encodeURIComponent(orderId)}`}
            >
              Cek status pesanan
            </Link>
          ) : user ? (
            <Link className="button" href="/account">
              Buka riwayat transaksi
            </Link>
          ) : (
            <Link className="button" href="/login?next=/account">
              Masuk untuk cek riwayat
            </Link>
          )}
          <Link className="button button-secondary" href="/catalog/upgrade">
            Coba bayar lagi
          </Link>
          {user && orderId && (
            <Link className="button button-secondary" href="/account">
              Riwayat transaksi
            </Link>
          )}
        </div>
        <p className="muted" style={{ fontSize: 13 }}>
          Butuh bantuan cepat?{" "}
          <a
            className="markdown-link"
            href={whatsappHref(
              orderId
                ? `Halo Admin TOCPNS, saya mengalami kendala saat membayar pesanan ${orderId}.`
                : "Halo Admin TOCPNS, saya mengalami kendala saat membayar.",
            )}
            target="_blank"
            rel="noreferrer"
          >
            Chat WhatsApp Admin
          </a>{" "}
          atau buka{" "}
          <Link className="markdown-link" href="/support">
            Kontak &amp; Bantuan
          </Link>
          .
        </p>
        <Link className="markdown-link" href="/catalog">
          ← Kembali ke Paket Soal
        </Link>
      </section>
    </AppShell>
  );
}

export default function Failed() {
  return (
    <Suspense
      fallback={
        <AppShell title="Pembayaran belum selesai">
          <Loading />
        </AppShell>
      }
    >
      <FailedContent />
    </Suspense>
  );
}
