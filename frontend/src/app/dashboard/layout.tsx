import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Beranda Peserta");

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children;
}
