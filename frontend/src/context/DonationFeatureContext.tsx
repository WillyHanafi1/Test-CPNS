"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const DonationFeature = createContext(false);

export function DonationFeatureProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/site-features", { cache: "no-store", signal: controller.signal })
      .then(async (response) => response.ok && (await response.json()).donations === true)
      .then((value) => { if (!controller.signal.aborted) setEnabled(value); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return <DonationFeature.Provider value={enabled}>{children}</DonationFeature.Provider>;
}

export function useDonationsEnabled() {
  return useContext(DonationFeature);
}
