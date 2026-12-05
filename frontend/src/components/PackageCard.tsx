"use client";
import Link from "next/link";
import { ArrowRight, Check, Clock3, FileText, Trophy } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { PackageInfo } from "@/lib/api";
import { packageAccessLabel } from "@/lib/referrals";

export function PackageCard(p: PackageInfo) {
  const { user } = useAuth();
  const ongoing = p.user_status === "ongoing";
  const completed = p.user_status === "finished";
  const processing = p.user_status === "processing";
  const canRepeat =
    completed && p.is_ready && !p.is_weekly && p.access_reason === "included";
  const unavailable =
    !p.is_ready ||
    p.access_reason === "upcoming" ||
    p.access_reason === "expired";
  const isLockedPro =
    p.is_premium &&
    !user?.is_pro &&
    p.access_source !== "referral_unlock" &&
    !ongoing &&
    !completed &&
    !processing;
  const isLockedReferral = isLockedPro && !!p.referral_unlockable;
  const showLeaderboard =
    p.is_ready && !ongoing && p.access_reason !== "upcoming";

  const packageUrl = `/catalog/${p.id}`;
  const href =
    ongoing && p.session_id
      ? `/session/${p.session_id}`
      : (completed || processing) && p.session_id
        ? `/session/${p.session_id}/result`
        : packageUrl;

  const primaryLabel = ongoing
    ? "Lanjutkan"
    : completed
      ? "Lihat Hasil"
      : processing
        ? "Periksa Hasil"
        : unavailable
          ? "Detail Paket"
          : isLockedReferral
            ? "Buka Gratis"
            : isLockedPro
              ? "Detail Paket"
              : "Mulai";

  const primaryIsSecondary = unavailable || (isLockedPro && !isLockedReferral);

  return (
    <article className="panel package-item">
      <div className="between">
        <span className="eyebrow" style={{ margin: 0 }}>
          {p.is_weekly ? "TRYOUT TERJADWAL" : "SIMULASI SKD"}
        </span>
        <span
          className={`badge ${!p.is_premium || p.access_source === "referral_unlock" ? "badge-green" : ""}`}
        >
          {packageAccessLabel(p, user?.is_pro)}
        </span>
      </div>
      <h3>
        <Link href={packageUrl} className="hover:underline">
          {p.title}
        </Link>
      </h3>
      <div className="package-meta-row">
        <span className="inline" style={{ gap: 5 }}>
          <FileText size={14} aria-hidden="true" />
          {p.question_count} soal
        </span>
        <span className="inline" style={{ gap: 5 }}>
          <Clock3 size={14} aria-hidden="true" />
          {p.duration_minutes} menit
        </span>
        {completed ? (
          <span className="package-status" data-tone="done">
            <Check size={13} aria-hidden="true" /> Selesai
          </span>
        ) : ongoing ? (
          <span className="package-status" data-tone="ongoing">
            Sedang dikerjakan
          </span>
        ) : processing ? (
          <span className="package-status" data-tone="ongoing">
            Sedang dinilai
          </span>
        ) : p.access_reason === "upcoming" ? (
          <span className="package-status">Belum dibuka</span>
        ) : p.access_reason === "expired" ? (
          <span className="package-status">Jadwal berakhir</span>
        ) : !p.is_ready ? (
          <span className="package-status">Segera hadir</span>
        ) : null}
      </div>
      <footer>
        <div className="package-actions">
          <Link
            className={`button button-small ${primaryIsSecondary ? "button-secondary " : ""}package-actions-primary`}
            href={href}
          >
            {primaryLabel}
            {!completed && <ArrowRight size={14} aria-hidden="true" />}
          </Link>
          {canRepeat && (
            <Link
              className="button button-small button-secondary"
              href={packageUrl}
            >
              Ulangi
            </Link>
          )}
          {showLeaderboard && (
            <Link
              className="button button-small button-secondary button-icon"
              href={`/leaderboard?package_id=${encodeURIComponent(p.id)}`}
              aria-label={`Leaderboard ${p.title}`}
              title="Leaderboard"
            >
              <Trophy size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </footer>
    </article>
  );
}
