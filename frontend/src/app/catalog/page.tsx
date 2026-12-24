import type { Metadata } from "next";
import Link from "next/link";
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
  const allPackages = await fetchPublicPackages(100);
  const initialPackages = allPackages.slice(0, 12);

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Katalog Paket Soal SKD CPNS — TOCPNS",
    description:
      "Daftar paket simulasi CAT SKD CPNS (TWK, TIU, TKP) lengkap dengan soal penalaran HOTS dan pembahasan.",
    url: canonicalUrl("/catalog"),
    inLanguage: "id-ID",
    ...(allPackages.length > 0
      ? {
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: allPackages.length,
            itemListElement: allPackages.map((pkg, idx) => ({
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
      <CatalogClient
        initialPackages={initialPackages}
        directorySlot={
          allPackages.length > 12 ? (
            <nav
              aria-label="Indeks lengkap paket soal SKD CPNS"
              className="panel stack"
              style={{ marginTop: 28 }}
            >
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 650 }}>
                  Indeks lengkap {allPackages.length} paket simulasi SKD CPNS
                </summary>
                <ul
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(min(100%, 220px), 1fr))",
                    gap: "8px 16px",
                    marginTop: 14,
                    paddingLeft: 18,
                  }}
                >
                  {allPackages.map((pkg) => (
                    <li key={pkg.id}>
                      <Link
                        className="markdown-link"
                        href={`/catalog/${pkg.id}`}
                      >
                        {pkg.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </nav>
          ) : null
        }
      />
    </>
  );
}
