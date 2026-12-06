"use client";
import { useResource } from "@/lib/useResource";
import { ErrorPanel } from "@/components/AppShell";
import { AdminBadge } from "@/components/admin";
import { formatDateTimeJakarta } from "@/lib/admin-format";

type Entry = {
  id: string;
  status: string;
  attempts: number;
  created_at: string;
};
type Change = {
  action: string;
  created_at: string;
  details: { before?: string; after?: string; reason?: string };
};
const labels: Record<string, string> = {
  processed: "Terverifikasi",
  pending: "Menunggu pemeriksaan",
  review: "Perlu ditinjau",
  ignored: "Invoice aplikasi lain",
  success: "Berhasil",
  failed: "Tidak berhasil",
};

export default function PaymentAudit({ id }: { id: string }) {
  const data = useResource<{ provider_events: Entry[]; audit: Change[] }>(
    `/admin/transactions/${id}/events`,
  );
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">Riwayat verifikasi</h3>
        <span className="text-xs text-muted">Webhook &amp; audit admin</span>
      </div>
      {data.loading ? (
        <div className="space-y-2">
          <div className="h-12 rounded-xl bg-surface-subtle animate-pulse" />
          <div className="h-12 rounded-xl bg-surface-subtle animate-pulse" />
        </div>
      ) : data.error ? (
        <ErrorPanel message={data.error} retry={data.reload} />
      ) : (
        <div className="space-y-2.5">
          {!data.data?.provider_events.length && !data.data?.audit.length && (
            <p className="rounded-xl border border-dashed border-line bg-surface-subtle/40 px-3.5 py-3 text-xs text-muted">
              Belum ada catatan verifikasi pada transaksi ini.
            </p>
          )}
          {data.data?.provider_events.map((event) => (
            <div
              key={event.id}
              className="rounded-xl border border-line bg-surface-subtle/50 px-3.5 py-2.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  Webhook DOKU
                </span>
                <AdminBadge
                  tone={
                    event.status === "processed"
                      ? "success"
                      : event.status === "review"
                        ? "danger"
                        : "warning"
                  }
                >
                  {labels[event.status] || event.status}
                </AdminBadge>
              </div>
              <p className="text-xs text-muted tabular-nums">
                {formatDateTimeJakarta(event.created_at)} · {event.attempts}{" "}
                pemeriksaan
              </p>
            </div>
          ))}
          {data.data?.audit.map((event, index) => (
            <div
              key={event.created_at + index}
              className="rounded-xl border border-line bg-surface-subtle/50 px-3.5 py-2.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  {event.action === "admin.payment_status"
                    ? "Pembaruan oleh admin"
                    : "Pembaruan status pembayaran"}
                </span>
                {event.details.after && (
                  <AdminBadge
                    tone={
                      event.details.after === "success"
                        ? "success"
                        : event.details.after === "failed"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {labels[event.details.after] || event.details.after}
                  </AdminBadge>
                )}
              </div>
              <p className="text-xs text-muted tabular-nums">
                {formatDateTimeJakarta(event.created_at)}
              </p>
              {event.details.reason && (
                <p className="text-xs text-ink leading-relaxed">
                  Alasan: {event.details.reason}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
