import type { Metadata } from "next";
import { invitationTitle } from "@/lib/referrals";
import ReferralClient from "./ReferralClient";

export const metadata: Metadata = {
  title: invitationTitle,
  description: "Undang teman ke TOCPNS untuk membuka tryout tambahan atau menambah masa aktif Pro.",
  robots: { index: false, follow: true },
};

export default function ReferralPage() {
  return <ReferralClient />;
}
