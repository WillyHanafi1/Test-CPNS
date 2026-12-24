import type { Metadata } from "next";
import GuidePageView from "@/components/panduan/GuidePageView";
import guide from "@/content/tkp-guide.json";
import { buildPageMetadata } from "@/lib/seo";

const path = "/panduan/cara-cepat-tkp";
const pdfPath = "/panduan/cara-cepat-tkp-cpns.pdf";
const ogImagePath = `${path}/opengraph-image`;
const description =
  "Unduh rangkuman TKP CPNS 2026 gratis. Pelajari kompas Skor 5 vs Skor 4, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP.";

export const metadata: Metadata = buildPageMetadata({
  title: guide.title,
  description,
  path,
  type: "article",
  ogImagePath,
  publishedTime: guide.published,
  modifiedTime: guide.published,
  keywords: [
    "cara cepat TKP CPNS",
    "trik TKP skor 5",
    "kata kunci TKP CPNS 2026",
    "cara bedakan skor 5 dan 4 TKP",
    "panduan TKP PDF gratis",
  ],
});

export default function TkpGuidePage() {
  return (
    <GuidePageView
      guideId="tkp"
      guide={guide}
      path={path}
      pdfPath={pdfPath}
      description={description}
      ogImagePath={ogImagePath}
      about={[
        "Cara Cepat TKP CPNS 2026",
        "Strategi Skor 5 vs Skor 4 TKP",
        "Pelayanan Publik, Jejaring Kerja, dan Sosial Budaya",
        "Adaptasi TIK, Profesionalisme, dan Anti Radikalisme",
      ]}
      practiceHref="/panduan/latihan-tkp"
      featuredChapterId="anatomi-skor-5"
      featuredHeading="Contoh bedah selisih Skor 5 vs Skor 4 TKP"
      featuredHeadingId="tkp-skor-5"
      featuredFormulaLabel="4 meta-pola penentu Skor 5:"
      featuredFootnote="TKP menyumbang 225 dari 550 poin SKD. Menguasai selisih Skor 5 vs Skor 4 adalah cara paling stabil mendongkrak skor total di atas 190."
    />
  );
}
