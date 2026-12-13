import type { Metadata } from "next";
import GuidePageView from "@/components/panduan/GuidePageView";
import guide from "@/content/twk-guide.json";
import { buildPageMetadata } from "@/lib/seo";

const path = "/panduan/cara-cepat-twk";
const pdfPath = "/panduan/cara-cepat-twk-cpns.pdf";
const ogImagePath = `${path}/opengraph-image`;
const description =
  "Pelajari lima bidang TWK CPNS 2026 dalam 12 bab. Bandingkan opsi yang mirip dan evaluasi argumen lewat 60 soal di aplikasi atau PDF gratis.";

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
      practiceHref="/panduan/latihan-twk"
      mapHeading="Materi, contoh kasus dan latihan per bab"
      featuredChapterId="peta-twk"
      featuredHeading="Cara membedakan dua jawaban TWK yang hampir sama"
      featuredHeadingId="twk-dimensi"
      featuredFormulaLabel="Tiga langkah memilih jawaban"
      featuredFootnote="Seperti pada TIU, latihan membantu jika kamu meninjau langkah yang keliru. Untuk TWK, coba jelaskan kapan opsi kedua menjadi benar. Ulangi setelah beberapa hari dan cek pemahaman dengan kasus baru."
    />
  );
}
