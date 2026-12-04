import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import DonationStudio from "@/components/donations/DonationStudio";
import "@/app/donation-studio.css";

import { donationsEnabled } from "@/lib/donation-feature";

export function generateMetadata(): Metadata {
  if (!donationsEnabled()) return { robots: { index: false } };
  return {
  title: "10 Format Leaderboard Donasi — TOCPNS",
  robots: { index: false, follow: false },
  };
}
export default function DonationDesignPage() {
  if (!donationsEnabled()) redirect("/catalog/upgrade");
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense
      fallback={<p className="ds-loading">Menyiapkan studio desain…</p>}
    >
      <DonationStudio />
    </Suspense>
  );
}
