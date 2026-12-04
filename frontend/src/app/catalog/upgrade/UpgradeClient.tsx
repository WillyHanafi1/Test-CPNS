"use client";
import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import AppShell, { Loading, ErrorPanel } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { api, dateLabel, rememberPayment } from "@/lib/api";
import type { MembershipOffer } from "@/components/HomeProPrice";

export default function UpgradeClient({
  initialOffer = null,
}: {
  initialOffer?: MembershipOffer | null;
}) {
  const { user } = useAuth();
  const { data: fetchedOffer, error, loading, reload } =
    useResource<MembershipOffer>("/membership/offer");
  const data = fetchedOffer ?? initialOffer;
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState("");
  const isEarlyBird =
    Boolean(data?.is_early_bird) &&
    typeof data?.normal_price === "number" &&
    data.normal_price > data.price;
  const targetPackages = data?.target_packages ?? 60;
  const hasQris =
    data?.preferred_payment_method === "QRIS" ||
    Boolean(data?.payment_methods?.includes("QRIS"));
  return (
    <AppShell
      title="Upgrade ke Paket Pro"
      description="Buka akses semua paket soal Pro yang tersedia, lengkap dengan hasil dan pembahasan."
    >
      {loading && !data ? (
        <Loading />
      ) : (error && !data) || !data ? (
        <ErrorPanel message={error} retry={reload} />
      ) : (
        <div className="two-column">
          <section className="panel stack">
            <h2>Fokus pada latihanmu.</h2>
            <ul className="check-list">
              {[
                `Akses semua paket soal Pro yang terbit dan siap dikerjakan, termasuk paket baru yang dirilis hingga target ${targetPackages} paket selama masa aktif.`,
                "Pembahasan lengkap tersedia setelah latihan selesai.",
                "Latihan mandiri dapat diulang tanpa batas; acara terjadwal mengikuti aturannya.",
                "Evaluasi tren skor dan sub-topik kelemahan untuk latihan yang lebih terarah.",
                "Hasil dan pembahasan sesi sendiri tetap dapat dibaca setelah masa Pro berakhir.",
              ].map((t) => (
                <li key={t}>
                  <Check size={19} />
                  {t}
                </li>
              ))}
            </ul>
            <p className="muted">
              Rp50.000 sekali bayar untuk {data.duration_days} hari. Peserta Pro juga mendapat
              tambahan 30 hari untuk setiap tiga teman aktif dari undangan saat Pro,
              hingga 90 hari per tahun.
            </p>
            <Link className="muted" href="/catalog">
              Lihat paket yang tersedia →
            </Link>
            <Link className="muted" href="/referral">Pelajari bonus undangan</Link>
          </section>
          <aside className="panel stack">
            <h2 className="sr-only">Ringkasan harga Paket Pro</h2>
            <div className="inline" style={{ gap: 8 }}>
              <span className="badge">PRO</span>
              {isEarlyBird && data.price_label && (
                <span className="badge badge-amber">{data.price_label}</span>
              )}
            </div>
            <div>
              {isEarlyBird && typeof data.normal_price === "number" && (
                <p
                  className="muted"
                  style={{
                    fontSize: 15,
                    textDecoration: "line-through",
                    marginBottom: 2,
                  }}
                >
                  Harga normal Rp {data.normal_price.toLocaleString("id-ID")}
                </p>
              )}
              <p
                style={{
                  fontSize: 40,
                  lineHeight: 1.1,
                  fontWeight: 700,
                  margin: 0,
                }}
              >
                Rp {data.price.toLocaleString("id-ID")}
              </p>
            </div>
            <p className="muted">
              Sekali bayar untuk 1 tahun ({data.duration_days} hari) · tanpa
              auto-debit.
            </p>
            {isEarlyBird && (
              <p className="muted" style={{ fontSize: 13 }}>
                Harga {data.price_label || "Early Bird"} mencakup seluruh paket
                baru yang dirilis bertahap hingga {targetPackages} paket selama
                masa aktifmu.
              </p>
            )}
            {hasQris && (
              <div className="notice" style={{ fontSize: 13 }}>
                Pembayaran tersedia via{" "}
                <strong>QRIS (disarankan — cepat &amp; instan)</strong>
                {data.payment_methods && data.payment_methods.length > 1
                  ? " serta Virtual Account melalui DOKU."
                  : " melalui DOKU."}
              </div>
            )}
            {data.environment !== "production" && (
              <div className="notice notice-warning">
                Mode sandbox. Pembayaran ini adalah simulasi dan bukan
                pembayaran sungguhan.
              </div>
            )}
            {user?.is_pro && (
              <p className="notice">
                Paket Pro kamu aktif{" "}
                {user.pro_expires_at
                  ? `sampai ${dateLabel(user.pro_expires_at)}`
                  : "tanpa batas waktu"}
                .
              </p>
            )}
            {payError && <ErrorPanel message={payError} />}
            {!user ? (
              <Link className="button" href="/login?next=/catalog/upgrade">
                Masuk untuk melanjutkan
              </Link>
            ) : !user.pro_expires_at && user.is_pro ? (
              <Link className="button" href="/catalog">
                Buka paket soal
              </Link>
            ) : (
              <button
                className="button"
                disabled={busy || !data.checkout_available}
                onClick={async () => {
                  setBusy(true);
                  setPayError("");
                  try {
                    const d = await api<{
                      redirect_url: string;
                      order_id: string;
                    }>(
                      `/transactions/upgrade-pro?callback_url=${encodeURIComponent(window.location.origin + "/payment/success")}`,
                      { method: "POST" },
                    );
                    rememberPayment(d.order_id, user.id);
                    window.location.assign(d.redirect_url);
                  } catch (e) {
                    setPayError(
                      e instanceof Error
                        ? e.message
                        : "Pembayaran belum dapat dimulai.",
                    );
                    setBusy(false);
                  }
                }}
              >
                {busy
                  ? "Menyiapkan pembayaran…"
                  : !data.checkout_available
                    ? "Pembayaran belum tersedia"
                    : user.is_pro
                      ? "Perpanjang Pro"
                      : "Lanjutkan ke pembayaran"}
              </button>
            )}
            <p className="muted" style={{ fontSize: 13 }}>
              Aktivasi mengikuti verifikasi pembayaran di server. Paket
              terjadwal tetap mengikuti jadwalnya. Baca{" "}
              <Link href="/terms" style={{ color: "var(--accent)" }}>
                ketentuan layanan
              </Link>{" "}
              atau{" "}
              <Link href="/support" style={{ color: "var(--accent)" }}>
                hubungi bantuan
              </Link>{" "}
              jika ada pertanyaan.
            </p>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
