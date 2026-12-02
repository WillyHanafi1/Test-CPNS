import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../donations.css";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Akun Saya");

export default function AccountLayout({ children }: { children: ReactNode }) {
  return children;
}
