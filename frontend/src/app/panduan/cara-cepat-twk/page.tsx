import type { Metadata } from "next";
import GuidePageView from "@/components/panduan/GuidePageView";
import guide from "@/content/twk-guide.json";
import { buildPageMetadata } from "@/lib/seo";

const path = "/panduan/cara-cepat-twk";
const pdfPath = "/panduan/cara-cepat-twk-cpns.pdf";
const ogImagePath = `${path}/opengraph-image`;
const description =
  "Unduh rangkuman TWK CPNS 2026 gratis. Pelajari peta pembeda 4 dimensi kebangsaan, pasal kunci UUD 1945, Pancasila, dan trik cepat Bahasa Indonesia.";

export const metadata: Metadata = buildPageMetadata({
  title: guide.title,
  description,
  path,
  type: "article",
  ogImagePath,
  publishedTime: guide.published,
  modifiedTime: guide.published,
  keywords: [
    "cara cepat TWK CPNS",
    "strategi TWK HOTS 2026",
    "bedakan nasionalisme bela negara integritas",
    "pasal kunci UUD 1945 CPNS",
    "panduan TWK PDF gratis",
  ],
});

export default function TwkGuidePage() {
  return (
    <GuidePageView
      guideId="twk"
      guide={guide}
      path={path}
      pdfPath={pdfPath}
      description={description}
      ogImagePath={ogImagePath}
      about={[
        "Cara Cepat TWK CPNS 2026",
        "Nasionalisme, Integritas, dan Bela Negara",
        "Empat Konsensus Kebangsaan",
        "Bahasa Indonesia EYD V dan KBBI VI",
      ]}
      featuredChapterId="peta-4-dimensi"
      featuredHeading="Contoh cara cepat membedakan dimensi soal TWK HOTS"
      featuredHeadingId="twk-dimensi"
      featuredFormulaLabel="Aturan cepat bedah kasus:"
      featuredFootnote="Kunci TWK 2026 bukan hafalan mentah, melainkan mengenali dimensi soal dan mengeliminasi pengecoh yang terdengar mulia tetapi salah konsep."
    />
  );
}
