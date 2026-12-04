"use client";

import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import type { ReferralSummary } from "@/lib/referrals";

export function ReferralWidget() {
  const { user } = useAuth();
  if (!user || user.role !== "participant") return null;
  return (
    <section className="panel between">
      <div>
        <h2 className="inline"><Gift size={21} aria-hidden="true" /> Ajak teman</h2>
        <p className="muted" style={{ marginTop: 8 }}>
          {user.is_pro ? "Periksa progres teman dan tambahan masa aktif Pro di akunmu." : "Lihat status undangan dan progres bonus TO 2 serta TO 3 di akunmu."}
        </p>
      </div>
      <Link className="button button-secondary" href="/referral">Lihat undangan <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}

export function ResultReferralOffer({ packageId, sessionId }: { packageId: string; sessionId: string }) {
  const { user } = useAuth();
  const { data } = useResource<ReferralSummary>("/referrals/me", user?.role === "participant");
  if (!data || packageId !== data.base_package_id) return null;
  const available = !!data.bonus_package_id && data.unlocked_package_ids.includes(data.bonus_package_id);
  if (available && data.bonus_package_id && (data.qualification_session_id === sessionId || !data.is_pro)) {
    return (
      <section className="panel between">
        <div><h2>TO 2 sudah terbuka</h2>
          <p className="muted">{data.qualification_session_id === sessionId
            ? "Sesi ini memenuhi syarat undanganmu. Bonus TO 2 sudah masuk ke akunmu."
            : "Kamu bisa melanjutkan latihan dengan paket bonus undanganmu."}</p>
        </div>
        <Link className="button" href={`/catalog/${data.bonus_package_id}`}>Kerjakan TO 2 <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>
    );
  }
  if (!data.enabled) return null;
  if (data.is_pro) return <ReferralWidget />;
  return (
    <section className="two-column" aria-label="Pilihan latihan setelah TO 1">
      <div className="panel stack"><h2>Buka TO 2 gratis</h2>
        <p className="muted">Undang satu teman baru untuk menyelesaikan TO 1 melalui tautanmu.</p>
        <Link className="button button-secondary" href="/referral">Ajak teman</Link>
      </div>
      <div className="panel stack"><h2>Berlatih dengan semua paket</h2>
        <p className="muted">Akses seluruh 21 tryout selama 365 hari dengan sekali bayar.</p>
        <Link className="button" href="/catalog/upgrade">Pilih Pro · Rp50.000</Link>
      </div>
    </section>
  );
}
