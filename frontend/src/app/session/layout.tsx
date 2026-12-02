import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Sesi Latihan CAT");

export default function SessionLayout({ children }: { children: ReactNode }) {
  return children;
}
