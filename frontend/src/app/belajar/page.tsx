import { Suspense } from "react";
import { buildNoIndexMetadata } from "@/lib/seo";
import { LearningPage } from "@/features/learning/LearningPlan";

export const metadata = buildNoIndexMetadata("Latihan adaptif");

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Menyiapkan latihan…</p>}>
      <LearningPage />
    </Suspense>
  );
}
