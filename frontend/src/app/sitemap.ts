import type { MetadataRoute } from "next";
import { canonicalUrl, CONTENT_DATES } from "@/lib/seo";
import { donationsEnabled } from "@/lib/donation-feature";
import { getAllInstansi, getAllJabatan } from "@/lib/pseo";
import { fetchPublicPackages } from "@/lib/server-api";
import tiuGuide from "@/content/tiu-guide.json";
import twkGuide from "@/content/twk-guide.json";
import tkpGuide from "@/content/tkp-guide.json";

export const dynamic = "force-dynamic";

const STATIC_ROUTES: {
  path: string;
  lastModified: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = [
  { path: "/", lastModified: CONTENT_DATES.home, changeFrequency: "weekly", priority: 1.0 },
  { path: "/simulasi-gratis", lastModified: CONTENT_DATES.simulasiGratis, changeFrequency: "weekly", priority: 0.95 },
  { path: "/latihan/skd", lastModified: CONTENT_DATES.latihanSkd, changeFrequency: "weekly", priority: 0.9 },
  { path: "/catalog", lastModified: CONTENT_DATES.catalog, changeFrequency: "daily", priority: 0.95 },
  { path: "/tips", lastModified: CONTENT_DATES.tipsModified, changeFrequency: "monthly", priority: 0.9 },
  { path: "/panduan/cara-cepat-twk", lastModified: twkGuide.published, changeFrequency: "monthly", priority: 0.85 },
  { path: "/panduan/latihan-twk", lastModified: twkGuide.published, changeFrequency: "monthly", priority: 0.85 },
  { path: "/panduan/cara-cepat-tiu", lastModified: tiuGuide.published, changeFrequency: "monthly", priority: 0.85 },
  { path: "/panduan/latihan-tiu", lastModified: CONTENT_DATES.latihanTiu, changeFrequency: "monthly", priority: 0.85 },
  { path: "/panduan/cara-cepat-tkp", lastModified: tkpGuide.published, changeFrequency: "monthly", priority: 0.85 },
  { path: "/panduan/latihan-tkp", lastModified: CONTENT_DATES.latihanTkp, changeFrequency: "monthly", priority: 0.85 },
  {
    path: "/panduan/passing-grade-cpns-2026",
    lastModified: CONTENT_DATES.passingGradeModified,
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/alat/kalkulator-passing-grade-cpns",
    lastModified: CONTENT_DATES.kalkulatorPassingGrade,
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/panduan/kisi-kisi-skd-twk-tiu-tkp",
    lastModified: CONTENT_DATES.kisiKisiModified,
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/panduan/bank-soal-pdf",
    lastModified: CONTENT_DATES.bankSoalPdf,
    changeFrequency: "monthly",
    priority: 0.88,
  },
  {
    path: "/panduan/skor-aman-skd-cpns",
    lastModified: CONTENT_DATES.skorAmanSkd,
    changeFrequency: "monthly",
    priority: 0.88,
  },
  {
    path: "/panduan/deret-angka-tiu-cpns",
    lastModified: CONTENT_DATES.deretAngkaTiu,
    changeFrequency: "monthly",
    priority: 0.85,
  },
  {
    path: "/panduan/soal-perbandingan-pekerja-tiu",
    lastModified: CONTENT_DATES.pekerjaTiu,
    changeFrequency: "monthly",
    priority: 0.85,
  },
  {
    path: "/panduan/pasal-uud-1945-twk-cpns",
    lastModified: CONTENT_DATES.pasalUudTwk,
    changeFrequency: "monthly",
    priority: 0.85,
  },
  {
    path: "/panduan/jebakan-skor-1-tkp-cpns",
    lastModified: CONTENT_DATES.jebakanSkor1Tkp,
    changeFrequency: "monthly",
    priority: 0.85,
  },
  {
    path: "/formasi",
    lastModified: CONTENT_DATES.formasiHub,
    changeFrequency: "monthly",
    priority: 0.85,
  },
  {
    path: "/kisi-kisi-skb",
    lastModified: CONTENT_DATES.skbHub,
    changeFrequency: "monthly",
    priority: 0.85,
  },
  { path: "/catalog/upgrade", lastModified: CONTENT_DATES.upgrade, changeFrequency: "monthly", priority: 0.85 },
  { path: "/tentang", lastModified: CONTENT_DATES.tentang, changeFrequency: "monthly", priority: 0.75 },
  { path: "/faq", lastModified: CONTENT_DATES.faq, changeFrequency: "monthly", priority: 0.8 },
  { path: "/donasi", lastModified: CONTENT_DATES.donasi, changeFrequency: "weekly", priority: 0.7 },
  { path: "/support", lastModified: CONTENT_DATES.support, changeFrequency: "monthly", priority: 0.6 },
  { path: "/terms", lastModified: CONTENT_DATES.legal, changeFrequency: "yearly", priority: 0.4 },
  { path: "/privacy", lastModified: CONTENT_DATES.privacy, changeFrequency: "yearly", priority: 0.4 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.filter((route) => route.path !== "/donasi" || donationsEnabled()).map((route) => ({
    url: canonicalUrl(route.path),
    lastModified: route.lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const instansiEntries: MetadataRoute.Sitemap = getAllInstansi().map((item) => ({
    url: canonicalUrl(`/formasi/${item.slug}`),
    lastModified: CONTENT_DATES.formasiHub,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  const jabatanEntries: MetadataRoute.Sitemap = getAllJabatan().map((item) => ({
    url: canonicalUrl(`/kisi-kisi-skb/${item.slug}`),
    lastModified: CONTENT_DATES.skbHub,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  const packages = await fetchPublicPackages(100);
  const packageEntries: MetadataRoute.Sitemap = packages.map((pkg) => ({
    url: canonicalUrl(`/catalog/${pkg.id}`),
    lastModified: CONTENT_DATES.packagesRevision,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticEntries, ...instansiEntries, ...jabatanEntries, ...packageEntries];
}
