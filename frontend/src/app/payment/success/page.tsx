"use client";

import { useDonationsEnabled } from "@/context/DonationFeatureContext";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import AppShell, { Loading, ErrorPanel } from "@/components/AppShell";
import { useResource } from "@/lib/useResource";
import { useAuth } from "@/context/AuthContext";
import { dateLabel, dateTimeLabel, recalledPayment } from "@/lib/api";
import { safeDokuCheckoutUrl } from "@/lib/donations";
import { whatsappHref } from "@/lib/contact";

function Status() {
  const donationsEnabled = useDonationsEnabled();
  const params = useSearchParams();
  const router = useRouter();
  const { user, loading: authLoading, refreshSession } = useAuth();
  const [slow, setSlow] = useState(false);

  const paramOrder = params.get("order_id") || "";
  const order = paramOrder || (user ? recalledPayment(user.id) : "");

  useEffect(() => {
    if (!authLoading && !user)
      router.replace(
        `/login?next=${encodeURIComponent("/payment/success" + (order ? "?order_id=" + order : ""))}`,
      );
  }, [authLoading, user, order, router]);

  const { data, error, loading, reload } = useResource<{
    status: string;
    is_pro: boolean;
    expires_at: string | null;
    order_id: string;
    transaction_type: string;
    amount: number;
    payment_url: string | null;
    payment_expires_at: string | null;
  }>(`/transactions/status/${encodeURIComponent(order)}`, !!order && !!user);

  useEffect(() => {
    if (data?.status === "success") {
      refreshSession().catch(() => {});
      return;
    }
    if (data?.status !== "pending" || slow) return;
    const started = Date.now();
    const t = setInterval(() => {
      if (Date.now() - started > 120000) setSlow(true);
      else reload();
    }, 3000);
    return () => clearInterval(t);
  }, [data?.status, reload, slow, refreshSession]);

  const isSuccess = data?.status === "success";
  const isPending = data?.status === "pending";
  const isFailed = Boolean(data && !isSuccess && !isPending);
  const checkoutHref = isPending ? safeDokuCheckoutUrl(data?.payment_url) : null;
  const retryHref =
    donationsEnabled && data?.transaction_type === "donation"
      ? "/donasi"
      : "/catalog/upgrade";

  return (
    <AppShell title="Status pembayaran">
      {authLoading || (loading && !data) ? (
        <Loading label="Mengecek pembayaran…" />
      ) : error ? (
        <ErrorPanel message={error} retry={reload} />
      ) : !order ? (
        <section className="panel stack">
          <h2>Pilih transaksi dari riwayatmu</h2>
          <p className="muted">
            Buka riwayat transaksi untuk mengecek pembayaran.
          </p>
          <div className="inline">
            <Link className="button" href="/account">
              Buka riwayat transaksi
            </Link>
            <Link className="button button-secondary" href="/support">
              Kontak & dukungan
            </Link>
          </div>
        </section>
      ) : (
        <section className="panel stack" style={{ maxWidth: 650 }}>
          <ol className="payment-steps" aria-label="Progres pembayaran">
            <li>✓ Pesanan dibuat</li>
            <li aria-current={isPending ? "step" : undefined}>
              2. Pembayaran
            </li>
            <li aria-current={isSuccess || isFailed ? "step" : undefined}>
              {isFailed ? "3. Belum berhasil" : "3. Terverifikasi"}
            </li>
          </ol>
          <span
            className={`badge ${
              isSuccess
                ? "badge-green"
                : isPending
                  ? "badge-amber"
                  : "badge-danger"
            }`}
          >
            {isSuccess
              ? "Terverifikasi"
              : isPending
                ? "Menunggu"
                : "Belum berhasil"}
          </span>
          <h2>
            {isSuccess
              ? donationsEnabled && data.transaction_type === "donation"
                ? "Terima kasih atas dukunganmu."
                : "Pembayaran berhasil"
              : isPending
                ? "Pembayaran masih menunggu konfirmasi."
                : "Pembayaran belum berhasil."}
          </h2>
          <p className="muted">
            {isSuccess
              ? donationsEnabled && data.transaction_type === "donation"
                ? "Dukunganmu sudah tercatat. Terima kasih telah membantu ruang latihan ini tetap berjalan."
                : data.transaction_type === "pro_upgrade" && data.is_pro
                  ? `Pro aktif ${data.expires_at ? "sampai " + dateLabel(data.expires_at) : "tanpa batas waktu"}.`
                  : "Cek detail transaksi dan aksesmu di halaman Akun."
              : isPending
                ? "Kamu bisa cek status terbaru atau lanjut bayar dari riwayat transaksi."
                : "Pesanan ini tidak berhasil diselesaikan atau telah kedaluwarsa. Kamu bisa membuat transaksi baru atau cek riwayat transaksi."}
          </p>
          {data?.amount && (
            <p>
              <strong>Rp {data.amount.toLocaleString("id-ID")}</strong> ·{" "}
              {data.transaction_type === "donation"
                ? donationsEnabled
                  ? "Dukungan komunitas"
                  : "Transaksi terdahulu"
                : "Paket Pro"}
            </p>
          )}
          {isPending && data?.payment_expires_at && (
            <p className="muted" style={{ fontSize: 13 }}>
              Batas waktu pembayaran:{" "}
              <strong>{dateTimeLabel(data.payment_expires_at)}</strong>
            </p>
          )}
          {isPending && !slow && (
            <p className="muted" style={{ fontSize: 13 }} role="status">
              Memeriksa konfirmasi otomatis setiap beberapa detik…
            </p>
          )}
          {slow && isPending && (
            <p className="notice" role="status">
              Konfirmasi masih berlangsung. Cek lagi dari riwayat transaksi di
              Akun sebelum kamu membayar ulang.
            </p>
          )}
          <p className="muted transaction-id" style={{ fontSize: 13 }}>
            ID: {order}
          </p>
          <div className="inline">
            {checkoutHref && (
              <a className="button" href={checkoutHref} rel="noreferrer">
                Lanjutkan pembayaran
              </a>
            )}
            {isSuccess ? (
              <>
                <Link
                  className="button"
                  href={
                    donationsEnabled && data.transaction_type === "donation"
                      ? "/donasi"
                      : "/catalog"
                  }
                >
                  {donationsEnabled && data.transaction_type === "donation"
                    ? "Lihat dukungan komunitas"
                    : "Buka Paket Soal"}
                </Link>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => window.print()}
                >
                  Cetak bukti
                </button>
              </>
            ) : isFailed ? (
              <>
                <Link className="button" href={retryHref}>
                  Coba bayar lagi
                </Link>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    setSlow(false);
                    reload();
                  }}
                >
                  Periksa lagi
                </button>
              </>
            ) : (
              <button
                type="button"
                className={checkoutHref ? "button button-secondary" : "button"}
                onClick={() => {
                  setSlow(false);
                  reload();
                }}
              >
                Periksa lagi
              </button>
            )}
            <Link className="button button-secondary" href="/account">
              Riwayat transaksi
            </Link>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            Ada kendala verifikasi?{" "}
            <a
              href={whatsappHref(
                `Halo Admin TOCPNS, mohon bantu periksa transaksi saya dengan ID: ${order}`,
              )}
              target="_blank"
              rel="noreferrer"
              className="markdown-link"
            >
              Chat WhatsApp Admin
            </a>{" "}
            atau buka{" "}
            <Link href="/support" className="markdown-link">
              halaman bantuan
            </Link>
            .
          </p>
        </section>
      )}
    </AppShell>
  );
}

export default function Payment() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Loading />
        </AppShell>
      }
    >
      <Status />
    </Suspense>
  );
}
