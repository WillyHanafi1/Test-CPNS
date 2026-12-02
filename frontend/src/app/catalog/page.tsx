import type { Metadata } from "next";
import CatalogClient from "./CatalogClient";
import JsonLd from "@/components/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  canonicalUrl,
} from "@/lib/seo";
import { fetchPublicPackages } from "@/lib/server-api";

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: "Katalog Paket Soal Tryout SKD CPNS 2026",
  description:
    "Pilih paket simulasi CAT SKD CPNS 2026 (TWK, TIU, TKP) gratis maupun Paket Pro. Tersedia 110 soal HOTS per paket dengan timer 100 menit dan pembahasan lengkap.",
  path: "/catalog",
  keywords: [
    "katalog tryout cpns",
    "paket soal skd cpns 2026",
    "tryout cpns gratis",
    "latihan soal hots twk tiu tkp",
  ],
});

export default async function CatalogPage() {
  const initialPackages = await fetchPublicPackages(12);

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Katalog Paket Soal SKD CPNS — TOCPNS",
    description:
      "Daftar paket simulasi CAT SKD CPNS (TWK, TIU, TKP) lengkap dengan soal penalaran HOTS dan pembahasan.",
    url: canonicalUrl("/catalog"),
    inLanguage: "id-ID",
    ...(initialPackages.length > 0
      ? {
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: initialPackages.length,
            itemListElement: initialPackages.map((pkg, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: pkg.title,
              url: canonicalUrl(`/catalog/${pkg.id}`),
            })),
          },
        }
      : {}),
  };

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Paket Soal", path: "/catalog" },
        ])}
      />
      <JsonLd data={collectionJsonLd} />
      <CatalogClient initialPackages={initialPackages} />
    </>
  );
}
