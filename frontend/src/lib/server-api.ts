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
  timeoutMs = 2500,
): Promise<T | null> {
  const base = resolveServerApiBase();
  if (!base) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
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
      6000,
    );
    return Array.isArray(data) ? data : [];
  },
);

export type PublicPackageLookupResult =
  | { status: "ok"; pack: PackageInfo }
  | { status: "not_found" }
  | { status: "unavailable" };

export const fetchPublicPackageResult = cache(
  async (id: string): Promise<PublicPackageLookupResult> => {
    if (!UUID_PATTERN.test(id)) return { status: "not_found" };

    const base = resolveServerApiBase();
    if (!base) return { status: "unavailable" };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(
        `${base}/api/v1/packages/${encodeURIComponent(id)}`,
        {
          signal: controller.signal,
          next: { revalidate: 300 },
          headers: {
            Accept: "application/json",
          },
        },
      );
      if (response.status === 404) return { status: "not_found" };
      if (!response.ok) return { status: "unavailable" };
      const pack = (await response.json()) as PackageInfo;
      return { status: "ok", pack };
    } catch {
      return { status: "unavailable" };
    } finally {
      clearTimeout(timer);
    }
  },
);

export const fetchPublicPackage = cache(
  async (id: string): Promise<PackageInfo | null> => {
    const result = await fetchPublicPackageResult(id);
    return result.status === "ok" ? result.pack : null;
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
