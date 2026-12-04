import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { donationsEnabled } from "@/lib/donation-feature";
import "../donations.css";
import "../donation-community.css";

export const dynamic = "force-dynamic";

export default function DonasiLayout({ children }: { children: ReactNode }) {
  if (!donationsEnabled()) redirect("/catalog/upgrade");
  return children;
}
