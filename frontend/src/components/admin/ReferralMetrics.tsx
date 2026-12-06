"use client";

import { useResource } from "@/lib/useResource";
import { ErrorPanel } from "@/components/AppShell";
import { AdminBadge } from "@/components/admin";

type Funnel = {
  registered: number;
  qualified: number;
  finishers: number;
  sharers: number;
  activated_by_finishers: number;
  new_participants: number;
  upgrades: number;
  referred_upgrades: number;
  unlocks: number;
  rejections: Record<string, number>;
};

function rate(numerator: number, denominator: number) {
  return denominator
    ? (numerator / denominator).toLocaleString("id-ID", {
        style: "percent",
        maximumFractionDigits: 1,
      })
    : "—";
}

export default function ReferralMetrics({ days }: { days: number }) {
  const { data, error, loading, reload } = useResource<Funnel>(
    `/admin/analytics/referrals?days=${days}`,
  );
  const metrics = data && [
    [
      "Peserta yang berbagi link",
      rate(data.sharers, data.finishers),
      `${data.sharers} dari ${data.finishers} peserta yang pertama kali menyelesaikan TO 1`,
    ],
    [
      "Aktivasi undangan",
      rate(data.qualified, data.registered),
      `${data.qualified} dari ${data.registered} pendaftar lewat undangan`,
    ],
    [
      "K-factor",
      data.finishers
        ? (data.activated_by_finishers / data.finishers).toLocaleString(
            "id-ID",
            { maximumFractionDigits: 2 },
          )
        : "—",
      "Rata-rata teman aktif per peserta yang baru menyelesaikan TO 1",
    ],
    [
      "Konversi ke Pro",
      rate(data.upgrades, data.new_participants),
      `${data.upgrades} pembeli dari ${data.new_participants} pendaftar baru`,
    ],
  ];

  return (
    <section
      className="rounded-2xl border border-line bg-surface p-5 space-y-4"
      aria-labelledby="referral-metrics-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            className="text-base font-semibold text-ink"
            id="referral-metrics-title"
          >
            Statistik Referral
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Performa undangan dan konversi dalam {days} hari terakhir
          </p>
        </div>
        <AdminBadge tone="accent">{days} hari terakhir</AdminBadge>
      </div>

      {error ? (
        <ErrorPanel message={error} retry={reload} />
      ) : loading || !data || !metrics ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-surface-subtle animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map(([label, value, detail]) => (
              <div
                key={label}
                className="rounded-xl border border-line bg-surface-subtle/50 p-4 space-y-1"
              >
                <dt className="text-xs font-medium text-muted">{label}</dt>
                <dd className="text-2xl font-semibold text-ink tabular-nums">
                  {value}
                </dd>
                <dd className="text-xs text-muted leading-relaxed">{detail}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted tabular-nums">
            <strong className="text-ink">{data.unlocks}</strong> bonus paket
            terbuka ·{" "}
            <strong className="text-ink">{data.referred_upgrades}</strong>{" "}
            pembeli Pro lewat undangan
          </p>
          {Object.keys(data.rejections).length > 0 && (
            <details className="rounded-xl border border-line bg-surface-subtle/40 px-3.5 py-2.5 text-xs">
              <summary className="cursor-pointer font-semibold text-ink">
                Alasan penolakan undangan
              </summary>
              <ul className="mt-2 space-y-1 list-disc pl-4 text-muted">
                {Object.entries(data.rejections).map(([reason, count]) => (
                  <li key={reason}>
                    <span className="font-mono text-ink">{reason}</span> (
                    {count})
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
