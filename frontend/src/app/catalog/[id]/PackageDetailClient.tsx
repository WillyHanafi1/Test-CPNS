"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  FileText,
  Flag,
  Sparkles,
  Trophy,
} from "lucide-react";
import AppShell, { ErrorPanel, Loading } from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { api, ApiError, dateLabel, type PackageInfo } from "@/lib/api";
import { writerId } from "@/store/useExamStore";
import styles from "@/features/exam/exam.module.css";
import { packageAccessLabel } from "@/lib/referrals";

export default function PackageDetailClient({
  initialPackage = null,
}: {
  initialPackage?: PackageInfo | null;
}) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const {
    data: fetchedPack,
    error,
    loading,
    reload,
  } = useResource<PackageInfo>(`/packages/${id}`);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [activeSession, setActiveSession] = useState<string | null>(null);

  const pack = fetchedPack ?? initialPackage;

  async function start() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/catalog/${id}`)}`);
      return;
    }
    setStarting(true);
    setStartError("");
    setActiveSession(null);
    try {
      const data = await api<{ session_id: string }>(
        `/exam/start/${id}?writer_id=${encodeURIComponent(writerId())}`,
        { method: "POST" },
      );
      router.push(`/session/${encodeURIComponent(data.session_id)}`);
    } catch (e) {
      const detail =
        e instanceof ApiError && e.code === "active_session" ? e.detail : null;
      if (
        detail &&
        typeof detail === "object" &&
        "session_id" in detail &&
        typeof detail.session_id === "string"
      ) {
        setActiveSession(detail.session_id);
      }
      setStartError(
        e instanceof Error ? e.message : "Belum dapat memulai latihan.",
      );
      setStarting(false);
    }
  }

  if ((loading || authLoading) && !pack)
    return (
      <AppShell>
        <Loading label="Menyiapkan paket…" />
      </AppShell>
    );
  if ((error || !pack) && !pack)
    return (
      <AppShell>
        <ErrorPanel
          message={error || "Paket tidak ditemukan."}
          retry={reload}
        />
      </AppShell>
    );

  const session = pack.session_id && `/session/${pack.session_id}`;
  const continuing = !!session && pack.user_status === "ongoing";
  const processing = !!session && pack.user_status === "processing";
  const finished = !!session && pack.user_status === "finished";
  const used =
    pack.access_reason === "already_completed" || (pack.is_weekly && finished);
  const availability =
    pack.access_reason === "upcoming"
      ? "Tryout belum dibuka."
      : pack.access_reason === "expired"
        ? "Jadwal tryout sudah berakhir."
        : pack.access_reason === "unavailable"
          ? "Paket ini sedang tidak tersedia."
          : !pack.is_ready
            ? "Paket sedang dipersiapkan. Silakan pilih paket lain."
            : null;

  const showLeaderboard = pack.is_ready && pack.access_reason !== "upcoming";
  const leaderboardHref = `/leaderboard?package_id=${encodeURIComponent(pack.id)}`;

  let primary;
  if (continuing) {
    primary = (
      <Link className="button" href={session}>
        Lanjutkan Ujian <ArrowRight size={16} aria-hidden="true" />
      </Link>
    );
  } else if (processing || (used && session)) {
    primary = (
      <Link className="button" href={`${session}/result`}>
        {processing ? "Periksa Hasil" : "Lihat Hasil"}{" "}
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    );
  } else if (availability || used) {
    primary = (
      <p className="notice">
        {availability ??
          "Kamu sudah mengerjakan tryout ini. Lihat hasilnya di riwayat latihan."}
      </p>
    );
  } else if (
    pack.is_premium &&
    !user?.is_pro &&
    pack.access_source !== "referral_unlock"
  ) {
    primary = (
      <>
        {pack.referral_unlockable && (
          <Link className="button" href="/referral">
            Cara buka gratis
          </Link>
        )}
        <Link
          className={
            pack.referral_unlockable ? "button button-secondary" : "button"
          }
          href="/catalog/upgrade"
        >
          Lihat Paket Pro <ArrowRight size={16} aria-hidden="true" />
        </Link>
        {!user && (
          <Link
            className="button button-secondary"
            href={`/login?next=${encodeURIComponent(`/catalog/${id}`)}`}
          >
            Masuk
          </Link>
        )}
      </>
    );
  } else {
    primary = (
      <button
        type="button"
        className="button"
        disabled={starting || authLoading}
        onClick={start}
      >
        {starting
          ? "Menyiapkan sesi…"
          : !user
            ? "Masuk untuk Mulai"
            : finished
              ? "Ulangi Ujian"
              : "Mulai Ujian"}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    );
  }

  return (
    <AppShell>
      <Breadcrumbs
        items={[
          { name: "Paket Soal", path: "/catalog" },
          { name: pack.title, path: `/catalog/${pack.id}` },
        ]}
      />
      <div className={`stack ${styles.prepareCard}`}>
        <div className="inline">
          <span className="badge">
            {pack.is_weekly ? "Tryout terjadwal" : "Simulasi SKD"}
          </span>
          <span
            className={`badge ${!pack.is_premium || pack.access_source === "referral_unlock" ? "badge-green" : ""}`}
          >
            {packageAccessLabel(pack, user?.is_pro)}
          </span>
        </div>
        <h1>{pack.title}</h1>
        {pack.description && <p className="muted">{pack.description}</p>}
        <div className={styles.prepareStats}>
          <span>
            <FileText size={17} aria-hidden="true" /> {pack.question_count} soal
          </span>
          <span>
            <Clock3 size={17} aria-hidden="true" /> {pack.duration_minutes}{" "}
            menit
          </span>
          <span>
            <BookOpen size={17} aria-hidden="true" /> TWK, TIU, TKP
          </span>
          <span>
            <Sparkles size={17} aria-hidden="true" /> Soal HOTS &amp; Pembahasan
          </span>
        </div>
        {pack.is_weekly && (
          <p className="muted">
            Satu percobaan per peserta.{" "}
            {pack.start_at && `Dibuka ${dateLabel(pack.start_at)}.`}{" "}
            {pack.end_at && `Berakhir ${dateLabel(pack.end_at)}.`}
          </p>
        )}
        {continuing ? (
          <p className="muted">
            Lanjutkan dari sesi yang sudah dimulai. Waktu tetap mengikuti
            tenggat sesi tersebut.
          </p>
        ) : processing ? (
          <p className="muted">
            Jawaban sudah dikumpulkan. Hasil akan tersedia setelah penilaian
            selesai.
          </p>
        ) : (
          !used &&
          !availability && (
            <div className={styles.prepareChecklist}>
              <h2>Sebelum mulai</h2>
              <ul>
                <li>
                  <Clock3 size={16} aria-hidden="true" />
                  <span>
                    Timer berjalan di server sejak ujian dibuka dan tetap
                    berjalan meski halaman ditutup.
                  </span>
                </li>
                <li>
                  <Flag size={16} aria-hidden="true" />
                  <span>
                    Bebas lompat nomor soal dan tandai soal yang masih
                    ragu-ragu.
                  </span>
                </li>
                <li>
                  <BookOpen size={16} aria-hidden="true" />
                  <span>
                    Skor percobaan pertama dicatat di Leaderboard. Percobaan
                    ulang tetap bebas dilakukan untuk latihan dan tersimpan di
                    Riwayat.
                  </span>
                </li>
              </ul>
            </div>
          )
        )}
        {startError && <ErrorPanel message={startError} />}
        {activeSession && (
          <Link
            className="button button-secondary"
            href={`/session/${encodeURIComponent(activeSession)}`}
          >
            Lanjutkan ujian yang aktif
          </Link>
        )}
        <div className={styles.prepareActions}>
          {primary}
          {finished && !used && (
            <Link
              className="button button-secondary"
              href={`${session}/result`}
            >
              Lihat Hasil Terakhir
            </Link>
          )}
          {showLeaderboard && (
            <Link
              className="button button-secondary"
              href={leaderboardHref}
            >
              <Trophy size={16} aria-hidden="true" /> Leaderboard
            </Link>
          )}
        </div>
      </div>
      <p className="muted mt-3 text-sm">
        Acuan simulasi kebutuhan umum adalah KepmenPANRB Nomor 674 Tahun 2026.
        Periksa aturan resmi sesuai tahun dan formasi yang kamu lamar.
      </p>
    </AppShell>
  );
}
