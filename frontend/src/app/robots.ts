import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

import { donationsEnabled } from "@/lib/donation-feature";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/admin/",
          "/dashboard",
          "/account",
          "/history",
          "/analytics",
          "/leaderboard",
          "/exam/",
          "/session/",
          "/payment/",
          "/forgot-password",
          "/reset-password",
          "/beranda/desain",
          ...(donationsEnabled() ? ["/donasi/desain"] : []),
          "/ujian/desain",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
