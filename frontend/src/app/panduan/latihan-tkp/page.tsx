import Link from "next/link";
import { BookOpen } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import TkpPractice from "./TkpPractice";

const title = "Latihan TKP per domain";
const description =
  "Latihan gratis 30 skenario TKP HOTS tanpa login pada 6 domain resmi KepmenPANRB 674/2026 lengkap dengan perbandingan Skor 5, Skor 4, dan jebakan Skor 1.";
const path = "/panduan/latihan-tkp";

export const metadata = buildPageMetadata({
  title,
  description,
  path,
  ogImagePath: "/panduan/latihan-tkp/opengraph-image",
  keywords: [
    "latihan tkp cpns",
    "soal tkp hots cpns 2026",
    "cara dapat skor 5 tkp",
    "latihan pelayanan publik jejaring kerja tkp",
    "latihan anti radikalisme adaptasi tik tkp",
    "latihan tkp gratis tanpa login",
  ],
});

export default function TkpPracticePage() {
  const breadcrumbs = [
    { name: "Beranda", path: "/" },
    { name: "Panduan TKP", path: "/panduan/cara-cepat-tkp" },
    { name: "Latihan", path },
  ];

  return (
    <AppShell
      title={title}
      description={description}
      action={
        <Link
          className="button button-secondary"
          href="/panduan/cara-cepat-tkp"
        >
          <BookOpen size={17} aria-hidden="true" /> Materi dan PDF
        </Link>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <Breadcrumbs items={breadcrumbs} />
      <TkpPractice />
    </AppShell>
  );
}
