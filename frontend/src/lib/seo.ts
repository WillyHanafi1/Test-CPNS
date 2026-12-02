import type { Metadata } from "next";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_NUMBER } from "@/lib/contact";
import type { PackageInfo } from "@/lib/api";

const DEFAULT_SITE_URL = "https://tocpns.my.id";

function normalizeSiteUrl(raw?: string): string {
  const candidate = raw?.trim();
  if (!candidate) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical production domain if env value is malformed.
  }
  return DEFAULT_SITE_URL;
}

export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
export const SITE_NAME = "TOCPNS";
export const SITE_ALTERNATE_NAMES = ["TOCPNS.my.id", "Tryout CPNS TOCPNS"];
export const BRAND_COLOR = "#4f46e5";

export const DEFAULT_TITLE =
  "TOCPNS — Simulasi CAT SKD CPNS 2026 (TWK, TIU, TKP)";
export const DEFAULT_DESCRIPTION =
  "Ruang latihan SKD CPNS 2026 sesuai KepmenPANRB 674/2026 dengan simulasi CAT 110 soal 100 menit, soal penalaran HOTS TWK, TIU, TKP, dan pembahasan lengkap.";

export const DEFAULT_KEYWORDS = [
  "tryout cpns",
  "tryout cpns 2026",
  "simulasi cat cpns",
  "simulasi cat bkn",
  "latihan skd cpns",
  "soal hots cpns",
  "latihan twk tiu tkp",
  "passing grade cpns 2026",
  "kepmenpanrb 674 2026",
  "tocpns",
];

export const INDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

export const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export function canonicalUrl(path = "/"): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === "/") return SITE_URL;
  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const withoutTrailing =
    normalized.length > 1 ? normalized.replace(/\/+$/, "") : normalized;
  return `${SITE_URL}${withoutTrailing}`;
}

export interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  type?: "website" | "article";
  absoluteTitle?: boolean;
  noIndex?: boolean;
  ogImagePath?: string;
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  type = "website",
  absoluteTitle = false,
  noIndex = false,
  ogImagePath = "/opengraph-image",
}: PageMetadataInput): Metadata {
  const url = canonicalUrl(path);
  const socialTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  const socialImage = {
    url: canonicalUrl(ogImagePath),
    width: 1200,
    height: 630,
    alt: socialTitle,
  };

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: {
      canonical: url,
    },
    robots: noIndex ? NOINDEX_ROBOTS : INDEX_ROBOTS,
    openGraph: {
      type,
      locale: "id_ID",
      url,
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [socialImage.url],
    },
  };
}

export function buildNoIndexMetadata(title: string): Metadata {
  return {
    title,
    robots: NOINDEX_ROBOTS,
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_URL,
    description: DEFAULT_DESCRIPTION,
    inLanguage: "id-ID",
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_URL,
    logo: `${SITE_URL}/icon`,
    email: SUPPORT_EMAIL,
    areaServed: {
      "@type": "Country",
      name: "Indonesia",
    },
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SUPPORT_EMAIL,
        telephone: `+${SUPPORT_WHATSAPP_NUMBER}`,
        availableLanguage: ["Indonesian"],
        url: canonicalUrl("/support"),
      },
    ],
  };
}

export function buildWebApplicationJsonLd(proPrice = 50000) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${SITE_URL}/#app`,
    name: `${SITE_NAME} — Simulasi CAT SKD CPNS`,
    url: SITE_URL,
    description: DEFAULT_DESCRIPTION,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    inLanguage: "id-ID",
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    offers: [
      {
        "@type": "Offer",
        name: "Paket Gratis TOCPNS",
        price: 0,
        priceCurrency: "IDR",
        availability: "https://schema.org/InStock",
        url: canonicalUrl("/catalog"),
      },
      {
        "@type": "Offer",
        name: "TOCPNS Pro (Akses 365 Hari)",
        price: proPrice,
        priceCurrency: "IDR",
        availability: "https://schema.org/InStock",
        url: canonicalUrl("/catalog/upgrade"),
      },
    ],
  };
}

export function buildBreadcrumbJsonLd(
  items: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function buildFaqJsonLd(
  items: readonly { question: string; answer: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildTipsArticleJsonLd(
  tips: readonly { number: string; title: string; summary: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Tips CPNS — 10 Strategi & Panduan Lulus SKD CAT BKN 2026",
    description:
      "10 saran terbaik lulus SKD CPNS sesuai KepmenPANRB 674/2026: target 1 tryout sehari, ambang batas TWK/TIU/TKP, urutan TKP-TWK-TIU, dan manajemen waktu 100 menit.",
    inLanguage: "id-ID",
    mainEntityOfPage: canonicalUrl("/tips"),
    image: `${SITE_URL}/tips/opengraph-image`,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    about: [
      { "@type": "Thing", name: "Seleksi Kompetensi Dasar (SKD) CPNS 2026" },
      { "@type": "Thing", name: "KepmenPANRB Nomor 674 Tahun 2026" },
      { "@type": "Thing", name: "Simulasi CAT BKN" },
    ],
    hasPart: tips.map((tip) => ({
      "@type": "HowToStep",
      position: Number(tip.number),
      name: tip.title,
      text: tip.summary,
    })),
  };
}

export function buildPackageJsonLd(pack: PackageInfo) {
  return {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: pack.title,
    description:
      pack.description ||
      `Simulasi CAT SKD CPNS ${pack.title} terdiri dari ${pack.question_count} soal TWK, TIU, dan TKP dengan durasi ${pack.duration_minutes} menit serta pembahasan lengkap.`,
    url: canonicalUrl(`/catalog/${pack.id}`),
    inLanguage: "id-ID",
    educationalLevel: "Seleksi CPNS (SKD)",
    isAccessibleForFree: !pack.is_premium,
    timeRequired: `PT${Math.max(1, pack.duration_minutes)}M`,
    provider: {
      "@id": `${SITE_URL}/#organization`,
    },
    about: [
      { "@type": "Thing", name: "TWK (Tes Wawasan Kebangsaan)" },
      { "@type": "Thing", name: "TIU (Tes Intelegensia Umum)" },
      { "@type": "Thing", name: "TKP (Tes Karakteristik Pribadi)" },
    ],
  };
}

export function buildProProductJsonLd(price = 50000, durationDays = 365) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "TOCPNS Pro — Keanggotaan Latihan SKD CPNS",
    description: `Akses penuh seluruh paket soal simulasi CAT SKD CPNS Pro (TWK, TIU, TKP) beserta pembahasan lengkap selama ${durationDays} hari. Sekali bayar tanpa perpanjangan otomatis.`,
    url: canonicalUrl("/catalog/upgrade"),
    brand: {
      "@type": "Brand",
      name: SITE_NAME,
    },
    offers: {
      "@type": "Offer",
      price,
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
      url: canonicalUrl("/catalog/upgrade"),
    },
  };
}
