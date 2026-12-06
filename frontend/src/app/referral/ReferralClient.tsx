"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, MessageCircle, Send } from "lucide-react";
import AppShell, { ErrorPanel, Loading } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { api, dateLabel } from "@/lib/api";
import { invitationTitle, proInvitationReward, tryoutBonusRequirement, type ReferralSummary } from "@/lib/referrals";
import styles from "./referral.module.css";

const statusLabels = {
  qualified: "Aktif",
  pending: "Belum memenuhi syarat TO 1",
  rejected: "Undangan tidak memenuhi syarat",
};

function PackageRewards({ summary }: { summary?: ReferralSummary }) {
  const [first, second] = summary?.thresholds ?? [1, 2];
  const unlocked = summary?.unlocked_package_ids ?? [];
  const rewards = [
    {
      title: "TO 1",
      description: "Gratis untuk semua peserta.",
      open: Boolean(summary?.base_package_id),
      href: summary?.base_package_id ? `/catalog/${summary.base_package_id}` : null,
      showBadge: false,
    },
    {
      title: "TO 2",
      description: `Daftar lewat undangan dan selesaikan TO 1 sesuai syarat. Kamu juga bisa buka TO 2 dengan ${first} teman aktif.`,
      open: Boolean(
        summary?.bonus_package_id && unlocked.includes(summary.bonus_package_id),
      ),
      href:
        summary?.bonus_package_id && unlocked.includes(summary.bonus_package_id)
          ? `/catalog/${summary.bonus_package_id}`
          : null,
      showBadge: true,
    },
    {
      title: "TO 3",
      description: `Perlu total ${second} teman aktif.`,
      open: Boolean(
        summary?.third_package_id && unlocked.includes(summary.third_package_id),
      ),
      href:
        summary?.third_package_id && unlocked.includes(summary.third_package_id)
          ? `/catalog/${summary.third_package_id}`
          : null,
      showBadge: true,
    },
  ];
  return (
    <ul className={styles.packages}>
      {rewards.map(({ title, description, open, href, showBadge }) => (
        <li key={title}>
          <strong className={styles.packageName}>{title}</strong>
          <span>
            {summary?.enabled === false && title !== "TO 1"
              ? open
                ? "Bisa dikerjakan"
                : "Belum terbuka"
              : description}
          </span>
          {(showBadge && open) || href ? (
            <div className="inline" style={{ gap: 10 }}>
              {showBadge && open && (
                <span className="badge badge-green">
                  <Check size={14} aria-hidden="true" /> Terbuka
                </span>
              )}
              {href && (
                <Link className="markdown-link" href={href} style={{ fontSize: 13 }}>
                  Kerjakan {title} →
                </Link>
              )}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function BonusExplainer({ wide = false }: { wide?: boolean }) {
  return (
    <section className={`panel ${styles.card}${wide ? ` ${styles.fullWidth}` : ""}`}>
      <h2>Kapan teman dihitung aktif?</h2>
      <p>Temanmu daftar lewat link atau kodemu, lalu menyelesaikan TO 1. {tryoutBonusRequirement}</p>
      <p className="muted">Teman yang memenuhi syarat juga dapat TO 2 gratis.</p>
    </section>
  );
}

function ShareInvitation({ summary }: { summary: ReferralSummary }) {
  const [message, setMessage] = useState("");
  const track = (channel: "copy" | "whatsapp" | "telegram") =>
    void api("/referrals/share", { method: "POST", body: JSON.stringify({ channel }) }).catch(() => {});
  const shareText = `Yuk latihan SKD bareng di TOCPNS! Daftar lewat link ini dan buka TO 2 gratis setelah memenuhi syarat di TO 1.`;
  const whatsapp = new URL("https://wa.me/");
  whatsapp.searchParams.set("text", `${shareText} ${summary.share_url}`);
  const telegram = new URL("https://t.me/share/url");
  telegram.searchParams.set("url", summary.share_url);
  telegram.searchParams.set("text", shareText);
  return (
    <section className={`panel ${styles.card}`}>
      <h2>Link undanganmu</h2>
      <label className="field">
        <span className="sr-only">Link undanganmu</span>
        <input className="input" type="url" name="invite-url" autoComplete="off" translate="no"
          readOnly value={summary.share_url} onFocus={(event) => event.target.select()} />
      </label>
      <div className="inline">
        <button type="button" className="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(summary.share_url);
            setMessage("Link disalin.");
            track("copy");
          } catch {
            setMessage("Pilih link di atas, lalu salin secara manual.");
          }
        }}><Copy size={16} aria-hidden="true" /> Salin link</button>
        <a className="button button-secondary" href={whatsapp.toString()} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp")}>
          <MessageCircle size={16} aria-hidden="true" /> Bagikan ke WhatsApp
        </a>
        <a className="button button-secondary" href={telegram.toString()} target="_blank" rel="noopener noreferrer" onClick={() => track("telegram")}>
          <Send size={16} aria-hidden="true" /> Bagikan ke Telegram
        </a>
      </div>
      <div role="status" className={styles.feedback}>{message}</div>
      <div className="inline" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <p className="muted">Temanmu juga bisa daftar dengan kode <strong translate="no">{summary.code}</strong>.</p>
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(summary.code);
              setMessage("Kode disalin.");
              track("copy");
            } catch {
              setMessage("Salin kode undangan secara manual.");
            }
          }}
        >
          <Copy size={14} aria-hidden="true" /> Salin kode
        </button>
      </div>
    </section>
  );
}

function BonusProgress({ summary }: { summary: ReferralSummary }) {
  const bonusDays = summary.pro_bonus_days_this_year;
  const towardNextBonus = summary.qualified_pro_count_total % 3;
  return (
    <section className={`panel ${styles.card}`}>
      <h2>{summary.is_pro ? "Bonus masa aktif Pro" : "Paket gratis"}</h2>
      {summary.is_pro ? <>
        <p><strong>{bonusDays} dari 90 hari</strong> bonus tahun ini</p>
        <progress className={styles.progress} max={90} value={bonusDays} aria-label="Hari bonus Pro tahun ini" />
        <p>{bonusDays >= 90
          ? "Bonus tahun ini sudah mencapai batas 90 hari."
          : `${towardNextBonus} dari 3 teman aktif untuk bonus 30 hari berikutnya.`}
        </p>
        {summary.enabled && <p className="muted">{proInvitationReward}</p>}
      </> : <>
        <PackageRewards summary={summary} />
        <p className="muted"><strong>{summary.qualified_count} teman aktif</strong> · {summary.pending_count} menunggu</p>
      </>}
    </section>
  );
}

export default function ReferralClient() {
  const { user, loading } = useAuth();
  const { data, error, refreshing, reload } = useResource<ReferralSummary>("/referrals/me", user?.role === "participant");
  return (
    <AppShell title={invitationTitle} description="Bagikan link ke teman untuk buka tryout gratis atau tambah masa aktif Pro.">
      {loading ? <Loading /> : !user ? (
        <div className={styles.content}>
          <section className={`panel ${styles.card}`}>
            <h2>Cara buka paket gratis</h2>
            <PackageRewards />
            <div className="inline">
              <Link className="button" href="/register?next=/referral">Daftar gratis</Link>
              <Link className="button button-secondary" href="/login?next=/referral">Masuk</Link>
            </div>
          </section>
          <div className={styles.side}>
            <BonusExplainer />
            <section className={`panel ${styles.card}`}>
              <h2>Bonus masa aktif Pro</h2>
              <p>{proInvitationReward}</p>
            </section>
          </div>
        </div>
      ) : user.role !== "participant" ? <p className="notice">Masuk dengan akun peserta untuk membuat undangan.</p>
      : error ? <ErrorPanel message={error} retry={reload} /> : !data ? <Loading label="Memuat undangan…" /> : (
        <div className={styles.content}>
          {data.incoming_status === "pending" && (
            <div className={`notice ${styles.fullWidth}`} role="status">
              <div>
                <strong>Selesaikan TO 1 untuk membuka TO 2 gratis</strong>
                <p style={{ marginTop: 4, fontSize: 13 }}>
                  Kamu mendaftar lewat undangan. {tryoutBonusRequirement}
                </p>
              </div>
              <Link
                className="button button-small"
                href={data.base_package_id ? `/catalog/${data.base_package_id}` : "/catalog"}
              >
                Kerjakan TO 1
              </Link>
            </div>
          )}
          <BonusProgress summary={data} />
          {data.enabled ? <>
            <ShareInvitation summary={data} />
            <BonusExplainer wide />
          </> : (
            <section className={`panel ${styles.card}`}>
              <h2>Undangan baru sedang dijeda</h2>
              <p>Paket yang sudah terbuka masih bisa kamu kerjakan.</p>
              <div><Link className="button button-secondary" href="/catalog">Lihat Paket Soal</Link></div>
            </section>
          )}
          <section className={`panel ${styles.card} ${styles.fullWidth}`}>
            <div className="between">
              <h2>Status undangan</h2>
              <button
                type="button"
                className="button button-small button-secondary"
                disabled={refreshing}
                onClick={reload}
              >
                {refreshing ? "Memuat…" : "Muat ulang"}
              </button>
            </div>
            {data.friends.length ? <ul className={styles.friends}>
              {data.friends.map((friend, index) => <li key={index}>
                <span>
                  {friend.name || "Peserta"}
                  {friend.created_at && <span className="muted"> · {dateLabel(friend.created_at)}</span>}
                </span>
                <span className={friend.status === "qualified" ? "badge badge-green" : "muted"}>{statusLabels[friend.status]}</span>
              </li>)}
            </ul> : <p className="muted">Belum ada teman yang daftar lewat undanganmu.</p>}
          </section>
        </div>
      )}
    </AppShell>
  );
}
