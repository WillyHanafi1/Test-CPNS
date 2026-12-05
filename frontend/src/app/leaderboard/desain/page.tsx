import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import LeaderboardStudio from "@/features/leaderboard-studio/LeaderboardStudio";

export const metadata: Metadata = {
  title: "Studio Desain Leaderboard (10 Variasi) — TOCPNS",
  robots: { index: false, follow: false },
};

export default async function LeaderboardDesignStudioPage() {
  await connection();
  if (
    process.env.NODE_ENV === "production" &&
    process.env.LEADERBOARD_STUDIO_ENABLED?.trim() !== "true"
  ) {
    notFound();
  }
  return <LeaderboardStudio />;
}
