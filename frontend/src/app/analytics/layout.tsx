import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Statistik & Topik");

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  return children;
}
