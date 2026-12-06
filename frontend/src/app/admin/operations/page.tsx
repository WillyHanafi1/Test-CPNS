"use client";

import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  HardDrive,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useResource } from "@/lib/useResource";
import { api } from "@/lib/api";
import { ErrorPanel } from "@/components/AppShell";
import {
  AdminBadge,
  AdminDialog,
  AdminPageHeader,
  AdminStatCard,
} from "@/components/admin";
import {
  formatDateTimeJakarta,
  formatTimeJakarta,
} from "@/lib/admin-format";
import type {
  AdminInfrastructureHealth,
  AdminInfrastructureJob,
} from "@/types/admin";

function formatHeartbeat(seconds: number | null | undefined): {
  status: string;
  tone: "success" | "warning" | "neutral";
  detail: string;
} {
  if (seconds === null || seconds === undefined) {
    return {
      status: "Belum terpantau",
      tone: "neutral",
      detail: "Aktifkan worker dan Beat pada rilis ini.",
    };
  }
  if (seconds < 150) {
    return {
      status: "Terhubung",
      tone: "success",
      detail: `Kabar terakhir ${seconds} detik lalu`,
    };
  }
  return {
    status: "Perlu diperiksa",
    tone: "warning",
    detail: `Kabar terakhir ${seconds} detik lalu`,
  };
}

export default function Operations() {
  const health = useResource<AdminInfrastructureHealth>(
    "/admin/analytics/infrastructure",
  );
  const queue = useResource<{ items: AdminInfrastructureJob[] }>(
    "/admin/analytics/infrastructure/queue",
  );
  const [selected, setSelected] = useState<AdminInfrastructureJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const reloadHealth = health.reload;
  const reloadQueue = queue.reload;

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        reloadHealth();
        reloadQueue();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [reloadHealth, reloadQueue]);

  const workerInfo = formatHeartbeat(
    health.data?.worker_heartbeat_age_seconds,
  );
  const paymentWorkerInfo = formatHeartbeat(
    health.data?.payment_worker_heartbeat_age_seconds,
  );
  const backupAgeHours = health.data?.host?.backup?.database?.age_hours;
  const refreshing = health.refreshing || queue.refreshing;

  const backupValue =
    health.data?.host?.backup?.database?.destination === "supabase"
      ? "Supabase privat"
      : health.data?.host?.backup?.database
        ? "Fallback lokal"
        : "Belum terpantau";

  const backupHint = health.data?.host
    ? `${health.data.host.disk_free_gib} GB disk tersedia${
        typeof backupAgeHours === "number"
          ? ` · Backup ${backupAgeHours} jam lalu`
          : ""
      }`
    : "Aktifkan timer operasi untuk status server dan backup.";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operasi"
        title="Kesehatan layanan"
        subtitle="Pantau antrean penilaian, worker, notifikasi pembayaran, dan backup."
        actions={
          <button
            type="button"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-hover disabled:opacity-50"
            disabled={refreshing}
            onClick={() => {
              health.reload();
              queue.reload();
            }}
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {refreshing ? "Memperbarui…" : "Perbarui"}
          </button>
        }
      />

      {notice && (
        <div
          role="status"
          className="rounded-2xl border border-accent-border bg-accent-soft px-4 py-3 text-sm font-medium text-accent"
        >
          {notice}
        </div>
      )}

      {health.error ? (
        <ErrorPanel message={health.error} retry={health.reload} />
      ) : (
        <>
          <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {health.data?.issues.length ? (
                  <Activity
                    className="h-5 w-5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                )}
                <h2 className="text-base font-semibold text-ink">
                  {health.loading
                    ? "Memeriksa status layanan…"
                    : health.data?.issues.length
                      ? "Ada yang perlu diperiksa"
                      : "Layanan berjalan baik"}
                </h2>
              </div>
              {!health.loading && health.data && (
                <AdminBadge
                  tone={health.data.issues.length ? "warning" : "success"}
                  dot
                >
                  {health.data.issues.length
                    ? `${health.data.issues.length} perhatian`
                    : "Sehat"}
                </AdminBadge>
              )}
            </div>
            {health.data && (
              <p className="text-xs text-muted">
                Diperbarui {formatTimeJakarta(health.data.observed_at)} ·
                pemeriksaan otomatis setiap 30 detik saat halaman terbuka.
                {health.data.last_acknowledged_answer_at
                  ? ` · Jawaban terakhir tersimpan ${formatDateTimeJakarta(health.data.last_acknowledged_answer_at)}.`
                  : ""}
              </p>
            )}
            {health.data?.issues.map((issue) => (
              <p
                key={issue.code}
                className="rounded-xl border border-warning-solid/30 bg-warning-soft px-3.5 py-2.5 text-xs font-medium text-warning"
              >
                {issue.message}
                {issue.count && issue.count > 1 ? ` (${issue.count})` : ""}
              </p>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminStatCard
              label="Hasil menunggu"
              value={health.data?.scoring.pending || 0}
              hint={
                health.data
                  ? `${
                      health.data.oldest_pending_seconds > 0
                        ? `Terlama ${Math.ceil(health.data.oldest_pending_seconds / 60)} menit`
                        : "Tidak ada antrean tertahan"
                    }${
                      (health.data.overdue_ongoing_sessions ?? 0) > 0
                        ? ` · ${health.data.overdue_ongoing_sessions} sesi lewat tenggat`
                        : ""
                    }`
                  : undefined
              }
              icon={Clock}
              tone={
                (health.data?.scoring.pending || 0) > 0 ? "warning" : "success"
              }
              loading={health.loading}
            />
            <AdminStatCard
              label="Pembayaran perlu ditinjau"
              value={health.data?.payment_events.review || 0}
              hint="Buka halaman transaksi untuk verifikasi"
              icon={CreditCard}
              tone={
                (health.data?.payment_events.review || 0) > 0
                  ? "danger"
                  : "neutral"
              }
              href="/admin/transactions"
              loading={health.loading}
            />
            <AdminStatCard
              label="Worker & penjadwal"
              value={workerInfo.status}
              hint={`${workerInfo.detail}${
                health.data?.payment_worker_heartbeat_age_seconds !== undefined
                  ? ` · Pembayaran: ${paymentWorkerInfo.status}`
                  : ""
              }`}
              icon={Cpu}
              tone={workerInfo.tone}
              loading={health.loading}
            />
            <AdminStatCard
              label="Backup penting"
              value={backupValue}
              hint={backupHint}
              icon={HardDrive}
              tone={
                backupValue === "Supabase privat"
                  ? "success"
                  : backupValue === "Fallback lokal"
                    ? "warning"
                    : "neutral"
              }
              loading={health.loading}
            />
          </div>
        </>
      )}

      <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Proses yang belum selesai
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Antrean skoring ujian atau notifikasi pembayaran yang tertahan
            </p>
          </div>
          {queue.data && (
            <AdminBadge
              tone={queue.data.items.length > 0 ? "warning" : "neutral"}
            >
              {queue.data.items.length} antrean
            </AdminBadge>
          )}
        </div>

        {queue.loading ? (
          <div className="space-y-2.5">
            <div className="h-16 rounded-xl bg-surface-subtle animate-pulse" />
            <div className="h-16 rounded-xl bg-surface-subtle animate-pulse" />
          </div>
        ) : queue.error ? (
          <ErrorPanel message={queue.error} retry={queue.reload} />
        ) : !queue.data?.items.length ? (
          <p className="rounded-xl border border-dashed border-line bg-surface-subtle/40 p-6 text-center text-sm text-muted">
            Tidak ada pekerjaan tertahan.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {queue.data.items.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-semibold text-ink">
                      {job.kind === "scoring"
                        ? "Hasil latihan"
                        : "Notifikasi pembayaran"}
                    </strong>
                    <AdminBadge
                      tone={
                        job.status === "failed"
                          ? "danger"
                          : job.status === "review"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {job.status === "review"
                        ? "Perlu ditinjau"
                        : job.status === "failed"
                          ? "Terhenti"
                          : "Menunggu"}
                    </AdminBadge>
                  </div>
                  <p className="text-xs text-muted tabular-nums">
                    {formatDateTimeJakarta(job.created_at)} · {job.attempts}{" "}
                    kali diperiksa
                  </p>
                  <p className="font-mono text-[11px] text-muted break-all">
                    ID: {job.id}
                  </p>
                  {job.last_error && (
                    <details className="mt-1.5">
                      <summary className="cursor-pointer text-xs font-medium text-muted hover:text-ink">
                        Detail pemeriksaan
                      </summary>
                      <pre className="mt-1.5 max-h-40 overflow-auto rounded-xl border border-line bg-surface-subtle p-3 font-mono text-xs text-ink break-all whitespace-pre-wrap">
                        {job.last_error}
                      </pre>
                    </details>
                  )}
                </div>
                <button
                  type="button"
                  className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-hover self-start"
                  onClick={() => {
                    setError("");
                    setSelected(job);
                  }}
                >
                  Periksa ulang
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <AdminDialog
          label="Periksa ulang pekerjaan"
          title="Periksa ulang pekerjaan?"
          subtitle={`ID: ${selected.id}`}
          size="sm"
          onClose={() => !busy && setSelected(null)}
          footer={
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setSelected(null)}
                className="inline-flex h-9 items-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-hover"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!selected) return;
                  setBusy(true);
                  setError("");
                  try {
                    const result = await api<{ message: string }>(
                      `/admin/analytics/infrastructure/retry/${selected.kind}/${selected.id}`,
                      { method: "POST" },
                    );
                    setNotice(result.message);
                    toast.success(result.message);
                    setSelected(null);
                    health.reload();
                    queue.reload();
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Gagal menjadwalkan pemeriksaan ulang. Coba lagi.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent-solid px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {busy && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {busy ? "Menjadwalkan…" : "Jadwalkan pemeriksaan"}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-sm text-muted leading-relaxed">
              Pekerjaan yang sama akan dijadwalkan ulang. Hasil dan akses Pro
              yang sudah diberikan tetap dilindungi dari pemrosesan ganda.
            </p>
            {error && <ErrorPanel message={error} />}
          </div>
        </AdminDialog>
      )}
    </div>
  );
}
