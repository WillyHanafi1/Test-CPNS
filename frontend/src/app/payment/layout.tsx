import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Status Pembayaran");

export default function PaymentLayout({ children }: { children: ReactNode }) {
  return children;
}
