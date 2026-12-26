"use client";
import { ReferralWidget } from "@/components/ReferralOffers";
import { LearningCard } from "@/features/learning/LearningPlan";

import { useDonationsEnabled } from "@/context/DonationFeatureContext";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Check } from "lucide-react";
import AppShell, { Loading, ErrorPanel, Scores } from "@/components/AppShell";
import DonationSection from "@/components/donations/DonationSection";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { SessionInfo, dateLabel } from "@/lib/api";
export default function Dashboard() {
  const donationsEnabled = useDonationsEnabled();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { data, error, loading, reload } = useResource<SessionInfo[]>(
    "/exam/sessions/me",
    !!user,
  );
  const stats = useResource<{
    total_sessions: number;
    best_score?: number;
    total_passed?: number;
  }>("/exam/sessions/me/stats", !!user);
  useEffect(() => {
    if (!authLoading && !user) router.replace("/login?next=/dashboard");
  }, [authLoading, user, router]);
  if (authLoading || !user)
    return (
      <AppShell>
        <Loading />
      </AppShell>
    );
  const active = data?.find((s) => s.status === "ongoing");
  const latest = data?.find((s) => s.status === "finished");
  return (
    <AppShell
      title={`Halo, ${user.full_name?.split(" ")[0] || "peserta"}.`}
      description="Satu latihan, satu pemahaman baru. Lanjutkan dari langkah terakhirmu."
      action={
        <Link
          href="/account"
          className={`badge ${user.is_pro ? "badge-green" : "badge-neutral"}`}
        >
          {user.is_pro ? "Pro aktif" : "Akun gratis"}
        </Link>
      }
    >
      {error ? (
        <ErrorPanel message={error} retry={reload} />
      ) : loading ? (
        <Loading />
      ) : (
        <div className="stack">
          <section className="feature-card between">
            <div>
              <p className="eyebrow">LANGKAH BERIKUTNYA</p>
              <h2>
                {active
                  ? "Latihanmu menunggu untuk dilanjutkan."
                  : latest
                    ? "Nilai sudah ada. Saatnya memahami jawaban."
                    : "Mulai latihan pertamamu."}
              </h2>
              <p className="muted" style={{ margin: "12px 0 0" }}>
                {active
                  ? active.package_title
                  : latest
                    ? latest.package_title
                    : "Mulai simulasi CAT dengan TO 1 gratis."}
              </p>
            </div>
            <Link
              className="button"
              href={
                active
                  ? `/session/${active.id}`
                  : latest
                    ? `/session/${latest.id}/review`
                    : "/catalog"
              }
            >
              {active
                ? "Lanjutkan"
                : latest
                  ? "Lihat Pembahasan"
                  : "Pilih Paket"}
              <ArrowRight size={16} />
            </Link>
          </section>
          {!active && <LearningCard key={user.id} />}
          {!active && (
            <section className="panel stack">
              <div className="between" style={{ flexWrap: "wrap" }}>
                <h2>Latihan SKD</h2>
                <div className="inline">
                  <Link href="/latihan/skd" className="button">Pilih materi</Link>
                  <Link href="/panduan/bank-soal-pdf" className="button button-secondary">Bank soal PDF</Link>
                </div>
              </div>
              <div className="inline" style={{fontSize: 14}}>
                <span className="muted">Persiapan SKB</span>
                <Link href="/latihan">Psikotes</Link>
                <Link href="/latihan/simulasi">Simulasi psikotes</Link>
                <Link href="/latihan/skb-ptk">SKB CAT PTK</Link>
              </div>
            </section>
          )}
          <ReferralWidget />
          <div className="two-column">
            <section className="panel">
              <div className="between">
                <h2>Hasil terakhir</h2>
                <Link className="muted" href="/history">
                  Semua riwayat →
                </Link>
              </div>
              {latest ? (
                <>
                  <p className="muted" style={{ marginTop: 12 }}>
                    {latest.package_title} · {dateLabel(latest.start_time)}
                  </p>
                  <Scores scores={latest} />
                  <div className="inline">
                    <Link
                      className="button button-secondary"
                      href={`/session/${latest.id}/result`}
                    >
                      Lihat Hasil Lengkap
                    </Link>
                    {active && (
                      <Link
                        className="button button-secondary"
                        href={`/session/${latest.id}/review`}
                      >
                        Pembahasan
                      </Link>
                    )}
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <BookOpen size={27} />
                  <p>Hasil akan muncul setelah latihan pertama selesai.</p>
                </div>
              )}
            </section>
            <aside className="panel stack">
              <h2>Perjalanan latihan</h2>
              <div className="between">
                <div>
                  <strong style={{ fontSize: 34 }}>
                    {stats.data?.total_sessions ?? "—"}
                  </strong>
                  <p className="muted" style={{ fontSize: 13 }}>
                    latihan selesai
                  </p>
                </div>
                {!!stats.data?.best_score && (
                  <div>
                    <strong style={{ fontSize: 34 }}>
                      {stats.data.best_score}
                    </strong>
                    <p className="muted" style={{ fontSize: 13 }}>
                      skor terbaik
                    </p>
                  </div>
                )}
              </div>
              <p className="muted">
                Lihat perkembangan nilai, sub-topik yang perlu diperkuat, atau
                bandingkan skor pada leaderboard.
              </p>
              <div className="inline">
                <Link className="button button-small" href="/analytics">
                  Statistik &amp; Topik
                </Link>
                <Link
                  className="button button-small button-secondary"
                  href="/leaderboard"
                >
                  Leaderboard
                </Link>
              </div>
              <Link className="muted" href="/catalog">
                Temukan paket berikutnya →
              </Link>
              {user.is_pro && (
                <p className="muted inline" style={{ fontSize: 13 }}>
                  <Check size={16} />
                  Aktif{" "}
                  {user.pro_expires_at
                    ? `sampai ${dateLabel(user.pro_expires_at)}`
                    : "tanpa batas waktu"}
                </p>
              )}
            </aside>
          </div>
        </div>
      )}
      {user && donationsEnabled && <DonationSection />}
    </AppShell>
  );
}
