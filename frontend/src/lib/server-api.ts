import { cache } from "react";
import type { PackageInfo } from "@/lib/api";
import type { MembershipOffer } from "@/components/HomeProPrice";
import type { PublicStats } from "@/lib/home-stats";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveServerApiBase(): string | null {
  const internal = process.env.INTERNAL_API_URL?.trim();
  if (internal) return internal.replace(/\/+$/, "");

  const pub = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (pub) return pub.replace(/\/+$/, "");

  return null;
}

async function fetchPublicJson<T>(
  path: string,
  revalidateSeconds = 300,
): Promise<T | null> {
  const base = resolveServerApiBase();
  if (!base) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(`${base}/api/v1${path}`, {
      signal: controller.signal,
      next: { revalidate: revalidateSeconds },
      headers: {
        Accept: "application/json",
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const fetchPublicPackages = cache(
  async (limit = 12): Promise<PackageInfo[]> => {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const data = await fetchPublicJson<PackageInfo[]>(
      `/packages?limit=${safeLimit}&skip=0`,
      300,
    );
    return Array.isArray(data) ? data : [];
  },
);

export const fetchPublicPackage = cache(
  async (id: string): Promise<PackageInfo | null> => {
    if (!UUID_PATTERN.test(id)) return null;
    return fetchPublicJson<PackageInfo>(
      `/packages/${encodeURIComponent(id)}`,
      300,
    );
  },
);

export const fetchPublicMembershipOffer = cache(
  async (): Promise<MembershipOffer | null> => {
    return fetchPublicJson<MembershipOffer>("/membership/offer", 600);
  },
);

export const fetchPublicStats = cache(
  async (): Promise<PublicStats | null> => {
    return fetchPublicJson<PublicStats>("/public/stats", 300);
  },
);
