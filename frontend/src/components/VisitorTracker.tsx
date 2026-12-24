"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { API_URL } from "@/lib/api";

const HEARTBEAT_MS = 120_000; // 2 minutes (online window on server is 5 minutes)
const ACQ_STORAGE_KEY = "tocpns_acq_v1";

interface AcquisitionPayload {
  referrer_host?: string;
  utm_source?: string;
}

function sanitizeUtmSource(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 64);
  return cleaned || undefined;
}

function extractExternalReferrerHost(): string | undefined {
  if (typeof document === "undefined" || !document.referrer) return undefined;
  try {
    const parsed = new URL(document.referrer);
    const refHost = parsed.hostname.toLowerCase();
    const curHost = window.location.hostname.toLowerCase();
    if (!refHost || refHost === curHost) return undefined;
    return refHost.slice(0, 128);
  } catch {
    return undefined;
  }
}

function readOrPersistAcquisition(): AcquisitionPayload {
  if (typeof window === "undefined") return {};

  try {
    const existing = window.sessionStorage.getItem(ACQ_STORAGE_KEY);
    if (existing) {
      const parsed = JSON.parse(existing) as AcquisitionPayload;
      if (parsed && typeof parsed === "object") {
        return {
          ...(parsed.referrer_host
            ? { referrer_host: String(parsed.referrer_host).slice(0, 128) }
            : {}),
          ...(parsed.utm_source
            ? { utm_source: sanitizeUtmSource(String(parsed.utm_source)) }
            : {}),
        };
      }
    }
  } catch {
    // Ignore sessionStorage restrictions in strict privacy modes.
  }

  const referrer_host = extractExternalReferrerHost();
  let utm_source: string | undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    utm_source = sanitizeUtmSource(params.get("utm_source"));
  } catch {
    utm_source = undefined;
  }

  const acquisition: AcquisitionPayload = {
    ...(referrer_host ? { referrer_host } : {}),
    ...(utm_source ? { utm_source } : {}),
  };

  try {
    window.sessionStorage.setItem(ACQ_STORAGE_KEY, JSON.stringify(acquisition));
  } catch {
    // Ignore storage quota or privacy mode errors.
  }

  return acquisition;
}

function sendVisitBeacon(
  path: string,
  heartbeat: boolean,
  acquisition?: AcquisitionPayload,
) {
  if (typeof window === "undefined" || !navigator.onLine) return;
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/")) {
    return;
  }
  const payload: Record<string, unknown> = { path, heartbeat };
  if (!heartbeat && acquisition) {
    if (acquisition.referrer_host) {
      payload.referrer_host = acquisition.referrer_host;
    }
    if (acquisition.utm_source) {
      payload.utm_source = acquisition.utm_source;
    }
  }
  void fetch(`${API_URL}/api/v1/public/visit`, {
    method: "POST",
    credentials: "include",
    keepalive: true,
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "fetch",
    },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Silent by design: visitor telemetry must never interrupt user flows.
  });
}

export default function VisitorTracker() {
  const pathname = usePathname() || "/";
  const lastTrackRef = useRef<{ path: string; at: number } | null>(null);
  const acquisitionRef = useRef<AcquisitionPayload | null>(null);

  useEffect(() => {
    if (!acquisitionRef.current) {
      acquisitionRef.current = readOrPersistAcquisition();
    }
    const now = Date.now();
    const prev = lastTrackRef.current;
    // Prevent duplicate hit from React StrictMode double-mount within 2s on the same route
    if (prev && prev.path === pathname && now - prev.at < 2000) {
      return;
    }
    lastTrackRef.current = { path: pathname, at: now };
    sendVisitBeacon(pathname, false, acquisitionRef.current);
  }, [pathname]);

  useEffect(() => {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        sendVisitBeacon(pathname, true);
      }
    }, HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [pathname]);

  return null;
}
