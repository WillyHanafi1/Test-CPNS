import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Peringkat Latihan");

export default function LeaderboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
