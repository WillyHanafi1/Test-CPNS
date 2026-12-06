import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import DonationStudio from "@/components/donations/DonationStudio";
import "@/app/donation-studio.css";
import { donationsEnabled } from "@/lib/donation-feature";

export function generateMetadata(): Metadata {
  return {
    title: "10 Format Leaderboard Donasi — TOCPNS",
    robots: { index: false, follow: false },
  };
}

export default async function DonationDesignPage() {
  await connection();
  if (process.env.NODE_ENV === "production") notFound();
  if (!donationsEnabled()) redirect("/catalog/upgrade");
  return (
    <Suspense
      fallback={<p className="ds-loading">Menyiapkan studio desain…</p>}
    >
      <DonationStudio />
    </Suspense>
  );
}
