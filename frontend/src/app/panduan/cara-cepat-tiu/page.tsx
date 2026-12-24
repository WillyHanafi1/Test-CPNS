import type { Metadata } from "next";
import GuidePageView from "@/components/panduan/GuidePageView";
import guide from "@/content/tiu-guide.json";
import { buildPageMetadata } from "@/lib/seo";

const path = "/panduan/cara-cepat-tiu";
const pdfPath = "/panduan/cara-cepat-tiu-cpns.pdf";
const ogImagePath = `${path}/opengraph-image`;
const description =
  "Unduh rangkuman PDF gratis TIU CPNS 2026. Temukan cara cepat, contoh, dan latihan untuk materi verbal, numerik, dan figural.";

export const metadata: Metadata = buildPageMetadata({
  title: guide.title,
  description,
  path,
  type: "article",
  ogImagePath,
  publishedTime: guide.published,
  modifiedTime: guide.published,
  keywords: [
    "cara cepat TIU CPNS",
    "rumus TIU",
    "soal pekerja dan hari",
    "panduan TIU PDF",
  ],
});

export default function TiuGuidePage() {
  return (
    <GuidePageView
      guideId="tiu"
      guide={guide}
      path={path}
      pdfPath={pdfPath}
      description={description}
      ogImagePath={ogImagePath}
      about={[
        "Cara Cepat TIU CPNS 2026",
        "Kemampuan Verbal TIU",
        "Kemampuan Numerik TIU",
        "Kemampuan Figural TIU",
      ]}
      practiceHref="/panduan/latihan-tiu"
      featuredChapterId="orang-hari"
      featuredHeading="Contoh cara cepat menghitung hari kerja"
      featuredHeadingId="tiu-pekerja"
      featuredFormulaLabel="Pola cepat:"
      featuredFootnote="Gunakan orang-hari jika produktivitas dan jam kerja per orang sama."
    />
  );
}
