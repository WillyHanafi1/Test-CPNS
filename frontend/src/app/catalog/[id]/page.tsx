import type { Metadata } from "next";
import PackageDetailClient from "./PackageDetailClient";
import JsonLd from "@/components/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildPackageJsonLd,
  buildPageMetadata,
} from "@/lib/seo";
import { fetchPublicPackage } from "@/lib/server-api";
import { packageAccessLabel } from "@/lib/referrals";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const pack = await fetchPublicPackage(id);

  if (!pack) {
    return buildPageMetadata({
      title: "Detail Paket Tryout SKD CPNS",
      description:
        "Kerjakan simulasi CAT SKD CPNS (TWK, TIU, TKP) dengan soal penalaran HOTS dan pembahasan lengkap di TOCPNS.",
      path: `/catalog/${id}`,
    });
  }

  const accessLabel = packageAccessLabel(pack);
  const description =
    pack.description?.trim() ||
    `Latihan ${pack.title} (${accessLabel}): ${pack.question_count} soal SKD TWK, TIU, TKP dalam ${pack.duration_minutes} menit dengan simulasi CAT dan pembahasan lengkap.`;

  return buildPageMetadata({
    title: `${pack.title} — Simulasi SKD CPNS`,
    description,
    path: `/catalog/${pack.id}`,
    keywords: [
      pack.title.toLowerCase(),
      "tryout skd cpns 2026",
      "simulasi cat bkn",
      "twk tiu tkp",
      accessLabel.toLowerCase(),
    ],
  });
}

export default async function PackageDetailPage({ params }: Props) {
  const { id } = await params;
  const pack = await fetchPublicPackage(id);

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Paket Soal", path: "/catalog" },
          {
            name: pack?.title ?? "Detail Paket",
            path: `/catalog/${pack?.id ?? id}`,
          },
        ])}
      />
      {pack && <JsonLd data={buildPackageJsonLd(pack)} />}
      <PackageDetailClient initialPackage={pack} />
    </>
  );
}
