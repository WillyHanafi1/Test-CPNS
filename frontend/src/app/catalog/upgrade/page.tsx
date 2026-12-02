import type { Metadata } from "next";
import UpgradeClient from "./UpgradeClient";
import JsonLd from "@/components/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildProProductJsonLd,
} from "@/lib/seo";
import { fetchPublicMembershipOffer } from "@/lib/server-api";

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: "TOCPNS Pro — Akses Semua Paket Tryout SKD CPNS 1 Tahun",
  description:
    "Upgrade ke TOCPNS Pro dengan sekali bayar Rp50.000 untuk akses 365 hari seluruh paket soal SKD CPNS (TWK, TIU, TKP), pembahasan lengkap, dan evaluasi sub-topik tanpa auto-debit.",
  path: "/catalog/upgrade",
  keywords: [
    "tocpns pro",
    "harga tryout cpns",
    "paket tryout skd cpns 2026",
    "simulasi cat cpns lengkap",
  ],
});

export default async function UpgradePage() {
  const initialOffer = await fetchPublicMembershipOffer();
  const price = initialOffer?.price ?? 50000;
  const durationDays = initialOffer?.duration_days ?? 365;

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Paket Soal", path: "/catalog" },
          { name: "Paket Pro", path: "/catalog/upgrade" },
        ])}
      />
      <JsonLd data={buildProProductJsonLd(price, durationDays)} />
      <UpgradeClient initialOffer={initialOffer} />
    </>
  );
}
