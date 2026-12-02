import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Masuk Akun");

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
