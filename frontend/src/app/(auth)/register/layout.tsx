import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Daftar Akun Gratis");

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return children;
}
