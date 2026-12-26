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
  "Simulasi CAT SKD CPNS 2026 sesuai KepmenPANRB 674/2026: 110 soal HOTS TWK, TIU, TKP dalam 100 menit, skor ambang batas, dan pembahasan lengkap.";

/**
 * Stable, verifiable ISO 8601 dates (+07:00 WIB) aligned between visible UI bylines,
 * JSON-LD Article schema, and sitemap <lastmod>. Update only on meaningful content revisions.
 */
export const CONTENT_DATES = {
  home: "2026-12-24T19:00:00+07:00",
  catalog: "2026-12-24T19:00:00+07:00",
  upgrade: "2026-12-02T12:00:00+07:00",
  tipsPublished: "2026-11-28T09:00:00+07:00",
  tipsModified: "2026-12-13T09:00:00+07:00",
  passingGradePublished: "2026-12-02T18:00:00+07:00",
  passingGradeModified: "2026-12-24T19:00:00+07:00",
  kisiKisiPublished: "2026-12-02T18:00:00+07:00",
  kisiKisiModified: "2026-12-13T09:00:00+07:00",
  tentang: "2026-12-24T19:00:00+07:00",
  kalkulatorPassingGrade: "2026-12-24T19:00:00+07:00",
  simulasiGratis: "2026-12-24T19:30:00+07:00",
  latihanTiu: "2026-12-24T19:30:00+07:00",
  latihanSkd: "2026-12-26T19:00:00+07:00",
  latihanTkp: "2026-12-24T19:30:00+07:00",
  bankSoalPdf: "2026-12-24T19:30:00+07:00",
  skorAmanSkd: "2026-12-24T19:30:00+07:00",
  formasiHub: "2026-12-24T19:30:00+07:00",
  skbHub: "2026-12-24T19:30:00+07:00",
  deretAngkaTiu: "2026-12-24T20:00:00+07:00",
  pekerjaTiu: "2026-12-24T20:00:00+07:00",
  pasalUudTwk: "2026-12-24T20:00:00+07:00",
  jebakanSkor1Tkp: "2026-12-24T20:00:00+07:00",
  faq: "2026-12-02T12:00:00+07:00",
  donasi: "2026-11-25T12:00:00+07:00",
  support: "2026-11-25T12:00:00+07:00",
  legal: "2026-11-25T12:00:00+07:00",
  privacy: "2026-12-16T23:00:00+07:00",
  packagesRevision: "2026-12-02T12:00:00+07:00",
} as const;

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

export function truncateMetaDescription(text: string, maxLength = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > maxLength * 0.65 ? lastSpace : maxLength - 1;
  return `${sliced.slice(0, boundary).replace(/[.,;:—-]+$/, "")}…`;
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
  publishedTime?: string;
  modifiedTime?: string;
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
  publishedTime,
  modifiedTime,
}: PageMetadataInput): Metadata {
  const url = canonicalUrl(path);
  const safeDescription = truncateMetaDescription(description, 158);
  const socialTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  const socialImage = {
    url: canonicalUrl(ogImagePath),
    width: 1200,
    height: 630,
    alt: socialTitle,
  };

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: safeDescription,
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
      description: safeDescription,
      images: [socialImage],
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: safeDescription,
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

export function resolveOrgSameAs(raw?: string): string[] {
  const input = raw ?? process.env.NEXT_PUBLIC_ORG_SAME_AS ?? "";
  return input
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => {
      try {
        const parsed = new URL(entry);
        return parsed.protocol === "https:";
      } catch {
        return false;
      }
    });
}

export function buildOrganizationJsonLd() {
  const sameAs = resolveOrgSameAs();
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_URL,
    logo: `${SITE_URL}/icon`,
    email: SUPPORT_EMAIL,
    ...(sameAs.length ? { sameAs } : {}),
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

export function buildAboutPageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${canonicalUrl("/tentang")}#about`,
    name: `Tentang ${SITE_NAME} — Metodologi & Standar Kurasi Soal SKD CPNS`,
    description:
      "Profil independen TOCPNS, sumber rujukan resmi KepmenPANRB 674/2026, serta proses kurasi dan verifikasi soal latihan CAT SKD CPNS.",
    url: canonicalUrl("/tentang"),
    inLanguage: "id-ID",
    mainEntity: {
      "@id": `${SITE_URL}/#organization`,
    },
  };
}

export function buildCalculatorAppJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${canonicalUrl("/alat/kalkulator-passing-grade-cpns")}#tool`,
    name: "Kalkulator Passing Grade SKD CPNS 2026 — TOCPNS",
    url: canonicalUrl("/alat/kalkulator-passing-grade-cpns"),
    description:
      "Hitung otomatis skor TWK, TIU, TKP, status nilai ambang batas KepmenPANRB 674/2026 untuk jalur umum maupun kebutuhan khusus, serta cek syarat pemakaian nilai SKD 2024.",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    inLanguage: "id-ID",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: 0,
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
      url: canonicalUrl("/alat/kalkulator-passing-grade-cpns"),
    },
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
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

export interface ArticleJsonLdInput {
  headline: string;
  description: string;
  path: string;
  imagePath: string;
  datePublished: string;
  dateModified: string;
  about?: string[];
  steps?: readonly { position: number; name: string; text: string }[];
}

export function buildArticleJsonLd({
  headline,
  description,
  path,
  imagePath,
  datePublished,
  dateModified,
  about = [],
  steps,
}: ArticleJsonLdInput) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description: truncateMetaDescription(description, 158),
    inLanguage: "id-ID",
    mainEntityOfPage: canonicalUrl(path),
    image: canonicalUrl(imagePath),
    datePublished,
    dateModified,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    ...(about.length
      ? {
          about: about.map((name) => ({ "@type": "Thing", name })),
        }
      : {}),
    ...(steps?.length
      ? {
          hasPart: steps.map((step) => ({
            "@type": "HowToStep",
            position: step.position,
            name: step.name,
            text: step.text,
          })),
        }
      : {}),
  };
}

export function buildTipsArticleJsonLd(
  tips: readonly { number: string; title: string; summary: string }[],
) {
  return buildArticleJsonLd({
    headline: "Tips CPNS — 10 Strategi & Panduan Lulus SKD CAT BKN 2026",
    description:
      "10 strategi SKD CPNS 2026, dari ambang batas KepmenPANRB 674/2026 hingga latihan TWK per submateri, cara membandingkan opsi dan pembagian waktu.",
    path: "/tips",
    imagePath: "/tips/opengraph-image",
    datePublished: CONTENT_DATES.tipsPublished,
    dateModified: CONTENT_DATES.tipsModified,
    about: [
      "Seleksi Kompetensi Dasar (SKD) CPNS 2026",
      "KepmenPANRB Nomor 674 Tahun 2026",
      "Simulasi CAT BKN",
    ],
    steps: tips.map((tip) => ({
      position: Number(tip.number),
      name: tip.title,
      text: tip.summary,
    })),
  });
}

export function buildPackageJsonLd(pack: PackageInfo) {
  return {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: pack.title,
    description: truncateMetaDescription(
      pack.description ||
        `Simulasi CAT SKD CPNS ${pack.title}: ${pack.question_count} soal TWK, TIU, TKP dalam ${pack.duration_minutes} menit dengan pembahasan lengkap.`,
      158,
    ),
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
