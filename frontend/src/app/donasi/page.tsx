import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import DonationPage from "@/components/donations/DonationPage";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Donasi — Dukung Komunitas TOCPNS",
  description:
    "Dukungan sukarela untuk merawat ruang latihan CAT CPNS. Lihat dukungan komunitas, pilih nominalmu, dan berdonasi melalui DOKU.",
  path: "/donasi",
});

export default function Donate() {
  return (
    <AppShell>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Donasi", path: "/donasi" },
        ])}
      />
      <DonationPage />
    </AppShell>
  );
}
