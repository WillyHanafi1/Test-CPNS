import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminShell from "./AdminShell";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Panel Admin");

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
