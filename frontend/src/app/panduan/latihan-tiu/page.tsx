import Link from "next/link";
import { BookOpen } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import TiuPractice from "./TiuPractice";

const title = "Latihan TIU per submateri";
const description =
  "Latihan gratis 40 soal TIU tanpa login. Lima sesi inti dan dua sesi pengayaan tentang kecukupan data dan optimasi belanja, lengkap dengan pembahasan tiap opsi.";
const path = "/panduan/latihan-tiu";

export const metadata = buildPageMetadata({
  title,
  description,
  path,
  ogImagePath: "/panduan/latihan-tiu/opengraph-image",
  keywords: [
    "latihan tiu cpns",
    "soal tiu hots cpns 2026",
    "latihan silogisme cpns",
    "latihan deret angka cpns",
    "soal pekerja orang hari tiu",
    "latihan tiu gratis tanpa login",
  ],
});

export default function TiuPracticePage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TIU", path: "/panduan/cara-cepat-tiu" },
    { name: "Latihan", path },
  ];

  return (
    <AppShell
      title={title}
      description={description}
      action={
        <Link
          className="button button-secondary"
          href="/panduan/cara-cepat-tiu"
        >
          <BookOpen size={17} aria-hidden="true" /> Materi dan PDF
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <Breadcrumbs items={breadcrumbs} />
      <TiuPractice />
    </AppShell>
  );
}
