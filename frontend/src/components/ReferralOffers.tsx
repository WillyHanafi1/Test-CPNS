"use client";

import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { invitationTitle, tryoutBonusRequirement, type ReferralSummary } from "@/lib/referrals";

export function ReferralWidget() {
  const { user } = useAuth();
  if (!user || user.role !== "participant") return null;
  return (
    <section className="panel between">
      <div>
        <h2 className="inline"><Gift size={21} aria-hidden="true" /> {invitationTitle}</h2>
        <p className="muted" style={{ marginTop: 8 }}>
          {user.is_pro ? "Setiap 3 teman aktif bisa menambah 30 hari Pro." : "Buka TO 2 dengan 1 teman aktif dan TO 3 dengan total 2 teman aktif."}
        </p>
      </div>
      <Link className="button button-secondary" href="/referral">Lihat bonus dan undangan <ArrowRight size={16} aria-hidden="true" /></Link>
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
            ? "Kamu mendapat TO 2 gratis dari undangan teman."
            : "Lanjut latihan dengan TO 2 gratis."}</p>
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
        <p className="muted">{data.incoming_status === "pending"
          ? `Kamu daftar lewat undangan. ${tryoutBonusRequirement}`
          : "Undang 1 teman untuk daftar dan menyelesaikan TO 1 sesuai syarat."}</p>
        {data.incoming_status === "pending"
          ? <Link className="button button-secondary" href={`/catalog/${packageId}`}>Coba lagi di TO 1</Link>
          : <Link className="button button-secondary" href="/referral">Lihat cara dapat bonus</Link>}
      </div>
      <div className="panel stack"><h2>Berlatih dengan semua paket</h2>
        <p className="muted">Akses seluruh 21 tryout selama 365 hari dengan sekali bayar.</p>
        <Link className="button" href="/catalog/upgrade">Pilih Pro · Rp50.000</Link>
      </div>
    </section>
  );
}
