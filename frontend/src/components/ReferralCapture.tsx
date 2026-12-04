"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { captureInvitation, currentInvitation, forgetInvitation, normalizeInvitation } from "@/lib/referrals";

export default function ReferralCapture() {
  const search = useSearchParams();
  useEffect(() => {
    if (!search.has("ref")) return;
    const incoming = normalizeInvitation(search.get("ref"));
    const saved = captureInvitation(incoming);
    const url = new URL(window.location.href);
    url.searchParams.delete("ref");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (!saved) return;
    api<{ valid: boolean }>(`/referrals/validate?code=${encodeURIComponent(saved)}`)
      .then(({ valid }) => {
        if (!valid && currentInvitation() === saved) {
          forgetInvitation();
          if (incoming !== saved) captureInvitation(incoming);
        }
      })
      .catch(() => { /* The server also validates the code during registration. */ });
  }, [search]);
  return null;
}
