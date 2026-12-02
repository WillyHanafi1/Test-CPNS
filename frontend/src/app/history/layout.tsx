import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Riwayat Latihan");

export default function HistoryLayout({ children }: { children: ReactNode }) {
  return children;
}
