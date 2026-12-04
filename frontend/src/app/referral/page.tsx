import type { Metadata } from "next";
import ReferralClient from "./ReferralClient";

export const metadata: Metadata = {
  title: "Ajak Teman",
  description: "Bagikan tautan undangan TOCPNS dan lihat progres bonus latihanmu.",
  robots: { index: false, follow: true },
};

export default function ReferralPage() {
  return <ReferralClient />;
}
