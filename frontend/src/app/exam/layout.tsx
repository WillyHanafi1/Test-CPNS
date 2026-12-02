import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildNoIndexMetadata("Simulasi Ujian CAT");

export default function ExamLayout({ children }: { children: ReactNode }) {
  return children;
}
