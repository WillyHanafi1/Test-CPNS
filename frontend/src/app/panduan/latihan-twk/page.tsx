import Link from "next/link";
import { BookOpen } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import TwkPractice from "./TwkPractice";

const title = "Latihan TWK per submateri";
const description =
  "Pilih sesi 10 soal TWK, bandingkan dua jawaban yang hampir sama dan ulangi soal yang salah atau masih meragukan.";
const path = "/panduan/latihan-twk";

export const metadata = buildPageMetadata({ title, description, path });

export default function TwkPracticePage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TWK", path: "/panduan/cara-cepat-twk" },
    { name: "Latihan", path },
  ];

  return (
    <AppShell
      title={title}
      description={description}
      action={
        <Link
          className="button button-secondary"
          href="/panduan/cara-cepat-twk"
        >
          <BookOpen size={17} aria-hidden="true" /> Materi dan PDF
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <Breadcrumbs items={breadcrumbs} />
      <TwkPractice />
    </AppShell>
  );
}
