import type { Metadata } from "next";
import SupportClient from "./SupportClient";
import JsonLd from "@/components/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  canonicalUrl,
  SITE_URL,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Kontak & Bantuan Admin",
  description:
    "Hubungi admin TOCPNS melalui WhatsApp atau email untuk bantuan akun, verifikasi transaksi DOKU, laporan koreksi soal, dan masukan pengembangan.",
  path: "/support",
});

export default function SupportPage() {
  const contactJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Kontak & Bantuan TOCPNS",
    url: canonicalUrl("/support"),
    inLanguage: "id-ID",
    mainEntity: {
      "@id": `${SITE_URL}/#organization`,
    },
  };

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Kontak & Bantuan", path: "/support" },
        ])}
      />
      <JsonLd data={contactJsonLd} />
      <SupportClient />
    </>
  );
}
