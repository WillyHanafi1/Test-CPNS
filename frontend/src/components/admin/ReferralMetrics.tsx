"use client";

import { useResource } from "@/lib/useResource";

type Funnel = {
  registered: number; qualified: number; finishers: number; sharers: number;
  activated_by_finishers: number; new_participants: number; upgrades: number;
  referred_upgrades: number; unlocks: number; rejections: Record<string, number>;
};

function rate(numerator: number, denominator: number) {
  return denominator ? (numerator / denominator).toLocaleString("id-ID", { style: "percent", maximumFractionDigits: 1 }) : "—";
}

export default function ReferralMetrics({ days }: { days: number }) {
  const { data, error, reload } = useResource<Funnel>(`/admin/analytics/referrals?days=${days}`);
  const metrics = data && [
    ["Peserta membagikan tautan", rate(data.sharers, data.finishers), `${data.sharers} dari ${data.finishers} peserta yang pertama kali menyelesaikan TO 1`],
    ["Aktivasi undangan", rate(data.qualified, data.registered), `${data.qualified} dari ${data.registered} pendaftar lewat undangan`],
    ["Faktor viral", data.finishers ? (data.activated_by_finishers / data.finishers).toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "—", "Teman aktif per peserta setelah pertama menyelesaikan TO 1"],
    ["Konversi ke Pro", rate(data.upgrades, data.new_participants), `${data.upgrades} pembeli dari ${data.new_participants} pendaftar baru`],
  ];
  return <section className="rounded-2xl border border-line bg-surface p-5" aria-labelledby="referral-metrics-title">
    <h2 className="text-lg font-semibold text-ink" id="referral-metrics-title">Statistik undangan</h2>
    {error ? <button type="button" onClick={reload}>Muat ulang statistik undangan</button> : !data || !metrics ? <p>Memuat statistik…</p> : <>
      <dl className="my-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value, detail]) =>
        <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="text-xl font-semibold">{value}</dd><dd className="text-xs text-muted">{detail}</dd></div>
      )}</dl>
      <p className="text-sm text-muted">{data.unlocks} akses paket diberikan · {data.referred_upgrades} pembeli Pro melalui undangan.</p>
      {Object.keys(data.rejections).length > 0 && <details className="mt-3 text-sm">
        <summary>Alasan penolakan undangan</summary>
        <ul>{Object.entries(data.rejections).map(([reason, count]) => <li key={reason}>{reason} ({count})</li>)}</ul>
      </details>}
    </>}
  </section>;
}
