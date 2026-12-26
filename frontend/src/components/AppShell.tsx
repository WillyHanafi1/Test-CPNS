"use client";

import { useDonationsEnabled } from "@/context/DonationFeatureContext";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import {
  BookOpen,
  Home,
  History,
  UserRound,
  ArrowUpRight,
  Loader2,
  Heart,
  Gift,
  Lightbulb,
  Trophy,
  BarChart3,
  NotebookPen,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import FooterVisitorStats from "@/components/FooterVisitorStats";
import { invitationTitle } from "@/lib/referrals";

const mobileLinks = [
  { href: "/dashboard", title: "Beranda", icon: Home },
  { href: "/catalog", title: "Paket", icon: BookOpen },
  { href: "/leaderboard", title: "Ranking", icon: Trophy },
  { href: "/history", title: "Riwayat", icon: History },
  { href: "/account", title: "Akun", icon: UserRound },
];

export default function AppShell({
  children,
  title,
  description,
  action,
  hideFooter = false,
  compact = false,
}: {
  children: ReactNode;
  title?: string;
  description?: string;
  action?: ReactNode;
  hideFooter?: boolean;
  compact?: boolean;
}) {
  const donationsEnabled = useDonationsEnabled();
  const path = usePathname();
  const { user } = useAuth();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const studyingSkd =
    path === "/latihan/skd" ||
    path === "/simulasi-gratis" ||
    path === "/belajar" ||
    path === "/panduan/bank-soal-pdf" ||
    path.startsWith("/panduan/latihan-");
  const practice = {
    href: "/latihan/skd",
    title: "Latihan SKD",
    icon: NotebookPen,
  };
  const active = (href: string) => {
    if (href === practice.href) return studyingSkd;
    return (
      path === href ||
      path.startsWith(href + "/") ||
      (href === "/tips" && !studyingSkd && path.startsWith("/panduan/"))
    );
  };
  const mobilePractice = (
    <Link href={practice.href} aria-current={studyingSkd ? "page" : undefined}>
      {practice.title}
    </Link>
  );
  const navigation = user
    ? [
        { href: "/dashboard", title: "Beranda", icon: Home },
        { href: "/catalog", title: "Paket Soal", icon: BookOpen },
        practice,
        { href: "/leaderboard", title: "Leaderboard", icon: Trophy },
        { href: "/history", title: "Riwayat", icon: History },
        { href: "/analytics", title: "Statistik", icon: BarChart3 },
        ...(user.role === "participant"
          ? [{ href: "/referral", title: invitationTitle, icon: Gift }]
          : []),
        { href: "/tips", title: "Tips", icon: Lightbulb },
        ...(donationsEnabled
          ? [{ href: "/donasi", title: "Donasi", icon: Heart }]
          : []),
      ]
    : [
        { href: "/catalog", title: "Paket Soal", icon: BookOpen },
        practice,
        { href: "/catalog/upgrade", title: "Paket Pro", icon: UserRound },
        { href: "/referral", title: invitationTitle, icon: Gift },
        { href: "/tips", title: "Tips CPNS", icon: Lightbulb },
        { href: "/faq", title: "Bantuan", icon: Home },
        ...(donationsEnabled
          ? [{ href: "/donasi", title: "Donasi", icon: Heart }]
          : []),
      ];
  return (
    <div className="app-surface">
      <a className="skip-link" href="#main-content">
        Langsung ke konten
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <Link href={user ? "/dashboard" : "/"} className="brand">
            <span className="brand-mark">
              <BookOpen size={20} />
            </span>
            TOCPNS<span className="brand-dot">.</span>
          </Link>
          <nav aria-label="Navigasi utama" className="desktop-nav">
            {navigation.map(({ href, title }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? "page" : undefined}
              >
                {title}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <Link
              className="button button-small button-secondary"
              href={user ? "/account" : "/login"}
              aria-current={
                user
                  ? active("/account")
                    ? "page"
                    : undefined
                  : active("/login")
                    ? "page"
                    : undefined
              }
            >
              {user ? (user.is_pro ? "Pro aktif" : "Akun saya") : "Masuk"}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <nav className="mobile-header-links" aria-label="Navigasi singkat">
          {user ? (
            <>
              {mobilePractice}
              <Link
                href="/analytics"
                aria-current={active("/analytics") ? "page" : undefined}
              >
                Statistik
              </Link>
              {user.role === "participant" && (
                <Link
                  href="/referral"
                  aria-current={active("/referral") ? "page" : undefined}
                >
                  {invitationTitle}
                </Link>
              )}
              <Link
                href="/tips"
                aria-current={active("/tips") ? "page" : undefined}
              >
                Tips CPNS
              </Link>
              {donationsEnabled && (
                <Link
                  href="/donasi"
                  aria-current={active("/donasi") ? "page" : undefined}
                >
                  <Heart size={14} aria-hidden="true" />
                  Donasi
                </Link>
              )}
              <Link
                href="/faq"
                aria-current={active("/faq") ? "page" : undefined}
              >
                Bantuan
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/catalog"
                aria-current={active("/catalog") ? "page" : undefined}
              >
                Paket Soal
              </Link>
              {mobilePractice}
              <Link
                href="/catalog/upgrade"
                aria-current={active("/catalog/upgrade") ? "page" : undefined}
              >
                Paket Pro
              </Link>
              <Link
                href="/tips"
                aria-current={active("/tips") ? "page" : undefined}
              >
                Tips CPNS
              </Link>
              {donationsEnabled && (
                <Link
                  href="/donasi"
                  aria-current={active("/donasi") ? "page" : undefined}
                >
                  <Heart size={14} aria-hidden="true" />
                  Donasi
                </Link>
              )}
              <Link
                href="/referral"
                aria-current={active("/referral") ? "page" : undefined}
              >
                {invitationTitle}
              </Link>
              <Link
                href="/faq"
                aria-current={active("/faq") ? "page" : undefined}
              >
                Bantuan
              </Link>
            </>
          )}
        </nav>
      </header>
      <main
        id="main-content"
        className={`app-main${compact ? " app-main-compact" : ""}${hideFooter && user ? " app-main-has-mobile-nav" : ""}`}
      >
        {offline && (
          <p className="notice notice-warning" role="status">
            Kamu sedang offline. Periksa koneksi sebelum mengirim atau
            memperbarui data.
          </p>
        )}
        {title && (
          <div className="page-heading">
            <div>
              <h1>{title}</h1>
              {description && (
                <p className="muted page-description">{description}</p>
              )}
            </div>
            {action}
          </div>
        )}
        {children}
      </main>
      {!hideFooter && (
        <footer
          className={`app-footer${user ? " app-footer-has-mobile-nav" : ""}`}
        >
          <div className="app-footer-brand">
            <span>TOCPNS · Latihan dengan lebih tenang.</span>
            <FooterVisitorStats />
          </div>
          <div className="app-footer-links">
            <Link href="/simulasi-gratis">Mini Tryout Gratis</Link>
            <Link href="/catalog">Paket Soal</Link>
            <Link href="/catalog/upgrade">Paket Pro</Link>
            <Link href="/tips">Tips CPNS</Link>
            <Link href="/panduan/passing-grade-cpns-2026">Passing Grade 2026</Link>
            <Link href="/alat/kalkulator-passing-grade-cpns">Kalkulator SKD</Link>
            <Link href="/panduan/skor-aman-skd-cpns">Skor Aman SKD</Link>
            <Link href="/panduan/kisi-kisi-skd-twk-tiu-tkp">Kisi-Kisi SKD</Link>
            <Link href="/panduan/bank-soal-pdf">Bank Soal PDF</Link>
            <Link href="/panduan/latihan-twk">Latihan TWK</Link>
            <Link href="/panduan/latihan-tiu">Latihan TIU</Link>
            <Link href="/panduan/latihan-tkp">Latihan TKP</Link>
            <Link href="/formasi">Data Formasi</Link>
            <Link href="/kisi-kisi-skb">Kisi-Kisi SKB</Link>
            <Link href="/latihan">Psikotes</Link>
            <Link href="/latihan/skb-ptk">SKB CAT PTK</Link>
            <Link href="/tentang">Tentang</Link>
            <Link href="/faq">Bantuan</Link>
            <Link href="/support">Kontak</Link>
            {donationsEnabled && <Link href="/donasi">Donasi</Link>}
            <Link href="/terms">Ketentuan</Link>
            <Link href="/privacy">Privasi</Link>
          </div>
        </footer>
      )}
      {user && (
        <nav className="mobile-nav" aria-label="Navigasi ponsel">
          {mobileLinks.map(({ href, title, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{title}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function Loading({ label = "Memuat…" }: { label?: string }) {
  return (
    <div className="empty-state" role="status">
      <Loader2 className="animate-spin" size={24} />
      <p>{label}</p>
    </div>
  );
}
export function ErrorPanel({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="notice notice-error" role="alert">
      <p>{message}</p>
      {retry && (
        <button
          className="button button-small button-secondary"
          onClick={retry}
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state panel">
      <BookOpen size={28} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Scores({
  scores,
}: {
  scores: {
    total_score: number;
    score_twk: number;
    score_tiu: number;
    score_tkp: number;
  };
}) {
  return (
    <div className="score-grid">
      {[
        ["TWK", scores.score_twk],
        ["TIU", scores.score_tiu],
        ["TKP", scores.score_tkp],
        ["Total", scores.total_score],
      ].map(([title, value]) => (
        <div key={title}>
          <span className="eyebrow">{title}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
