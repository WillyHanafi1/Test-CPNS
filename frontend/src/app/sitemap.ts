import type { MetadataRoute } from "next";
import { canonicalUrl } from "@/lib/seo";
import { fetchPublicPackages } from "@/lib/server-api";

export const dynamic = "force-dynamic";

const STATIC_ROUTES: {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = [
  { path: "/", changeFrequency: "weekly", priority: 1.0 },
  { path: "/catalog", changeFrequency: "daily", priority: 0.95 },
  { path: "/tips", changeFrequency: "monthly", priority: 0.9 },
  { path: "/catalog/upgrade", changeFrequency: "monthly", priority: 0.85 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.8 },
  { path: "/donasi", changeFrequency: "weekly", priority: 0.7 },
  { path: "/support", changeFrequency: "monthly", priority: 0.6 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: canonicalUrl(route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const packages = await fetchPublicPackages(100);
  const packageEntries: MetadataRoute.Sitemap = packages.map((pkg) => ({
    url: canonicalUrl(`/catalog/${pkg.id}`),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticEntries, ...packageEntries];
}
