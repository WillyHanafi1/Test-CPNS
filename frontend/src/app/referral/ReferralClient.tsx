"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, MessageCircle } from "lucide-react";
import AppShell, { ErrorPanel, Loading } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { api } from "@/lib/api";
import type { ReferralSummary } from "@/lib/referrals";
import styles from "./referral.module.css";

const statusLabels = { qualified: "Aktif", pending: "Menunggu TO 1 selesai", rejected: "Tidak memenuhi syarat" };

function ShareInvitation({ summary }: { summary: ReferralSummary }) {
  const [message, setMessage] = useState("");
  const track = (channel: "copy" | "whatsapp") =>
    void api("/referrals/share", { method: "POST", body: JSON.stringify({ channel }) }).catch(() => {});
  const whatsapp = new URL("https://wa.me/");
  whatsapp.searchParams.set("text", `Yuk latihan SKD bareng di TOCPNS. Daftar lewat tautanku, lalu selesaikan TO 1 untuk membuka TO 2 gratis. ${summary.share_url}`);
  return (
    <section className="panel stack">
      <h2>Undanganmu</h2>
      <label className="field">Tautan pribadi
        <input className="input" readOnly value={summary.share_url} onFocus={(e) => e.target.select()} />
      </label>
      <div className="inline">
        <button type="button" className="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(summary.share_url);
            setMessage("Tautan disalin."); track("copy");
          } catch { setMessage("Pilih tautan di atas, lalu salin dari perangkatmu."); }
        }}><Copy size={16} aria-hidden="true" /> Salin tautan</button>
        <a className="button button-secondary" href={whatsapp.toString()} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp")}>
          <MessageCircle size={16} aria-hidden="true" /> Bagikan ke WhatsApp
        </a>
      </div>
      {message && <p role="status">{message}</p>}
      <p className="muted">Untuk pendaftaran di perangkat lain, gunakan kode <strong>{summary.code}</strong>.</p>
    </section>
  );
}

export default function ReferralClient() {
  const { user, loading } = useAuth();
  const { data, error, reload } = useResource<ReferralSummary>("/referrals/me", user?.role === "participant");
  const eligibility = "Teman baru mendaftar lewat tautanmu, lalu menyelesaikan TO 1 dengan minimal 55 jawaban dan waktu pengerjaan sedikitnya 10 menit.";
  return (
    <AppShell title="Ajak teman" description={data?.enabled ? eligibility : undefined}>
      {loading ? <Loading /> : !user ? (
        <section className="panel stack">
          <h2>Latihan gratis bersama teman</h2>
          <p>TO 1 gratis untuk semua peserta. Masuk untuk memeriksa ketersediaan undangan dan bonus di akunmu.</p>
          <div className="inline"><Link className="button" href="/register?next=/referral">Daftar gratis</Link>
            <Link className="button button-secondary" href="/login?next=/referral">Masuk</Link></div>
        </section>
      ) : user.role !== "participant" ? <p className="notice">Program undangan tersedia untuk akun peserta.</p>
      : error ? <ErrorPanel message={error} retry={reload} /> : !data ? <Loading label="Memuat undangan…" /> : (
        <div className={styles.content}>
          {data.enabled ? <ShareInvitation summary={data} /> : (
            <section className="panel stack">
              <h2>Undangan baru sedang dijeda</h2>
              <p>Kamu tetap bisa melihat progres dan mengerjakan paket yang sudah terbuka.</p>
              <Link className="button button-secondary" href="/catalog">Lihat paket saya</Link>
            </section>
          )}
          <section className="panel stack">
            <h2>{data.is_pro ? "Bonus masa aktif Pro" : "Paket bonusmu"}</h2>
            {data.is_pro ? <>
              <p><strong>{data.pro_bonus_days_this_year} dari 90 hari</strong> bonus diperoleh tahun ini.</p>
              <progress className={styles.progress} max={90} value={data.pro_bonus_days_this_year} aria-label="Hari bonus Pro tahun ini" />
              <p className="muted">
                {data.pro_bonus_days_this_year >= 90
                  ? "Batas tambahan masa aktif tahun ini sudah tercapai."
                  : `${(data.qualified_pro_count_total ?? 0) % 3} dari 3 teman aktif menuju tambahan 30 hari berikutnya.`}
              </p>
              <p className="muted">{data.qualified_pro_count_this_year} teman dari undangan saat kamu Pro sudah aktif tahun ini. Batas bonus adalah 90 hari per tahun kalender WIB.</p>
            </> : <>
              <p><strong>{data.qualified_count}</strong> teman aktif · {data.pending_count} menunggu</p>
              <progress className={styles.progress} max={data.thresholds[1]} value={Math.min(data.qualified_count, data.thresholds[1])} aria-label="Teman aktif menuju TO 3" />
              <ul className={styles.rewards}>
                <li><span>TO 1</span><span className="badge badge-green">Gratis</span></li>
                {data.thresholds.map((count, index) => {
                  const packageId = index === 0 ? data.bonus_package_id : data.third_package_id;
                  const open = packageId && data.unlocked_package_ids.includes(packageId);
                  return <li key={count}><span>TO {index + 2}</span>
                    {open ? <span className="badge badge-green"><Check size={14} /> Terbuka</span> : <span className="muted">{count} teman aktif</span>}</li>;
                })}
              </ul>
            </>}
          </section>
          <section className={`panel stack ${styles.history}`}>
            <div className="between"><h2>Status undangan</h2><button type="button" className="button button-small button-secondary" onClick={reload}>Perbarui</button></div>
            {data.friends.length ? <ul className={styles.rewards}>
              {data.friends.map((friend, index) => <li key={index}>
                <span>{friend.name || "Peserta"}</span>
                <span className={friend.status === "qualified" ? "badge badge-green" : "muted"}>{statusLabels[friend.status]}</span>
              </li>)}
            </ul> : <p className="muted">Belum ada teman yang mendaftar melalui undanganmu.</p>}
          </section>
        </div>
      )}
    </AppShell>
  );
}
