"use client";

import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import { invitationTitle, tryoutBonusRequirement, type ReferralSummary } from "@/lib/referrals";
import type { MembershipOffer } from "@/components/HomeProPrice";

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
      <Link className="button button-secondary" href="/referral">Buka Referral <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}

export function ResultReferralOffer({ packageId, sessionId }: { packageId: string; sessionId: string }) {
  const { user } = useAuth();
  const isParticipant = user?.role === "participant";
  const { data } = useResource<ReferralSummary>("/referrals/me", isParticipant);
  const { data: offer } = useResource<MembershipOffer>("/membership/offer", isParticipant && !user?.is_pro);
  if (!data) return null;

  const isTier1 = packageId === data.base_package_id;
  const isTier2 = !!data.bonus_package_id && packageId === data.bonus_package_id;
  const isTier3 = !!data.third_package_id && packageId === data.third_package_id;
  if (!isTier1 && !isTier2 && !isTier3) return null;

  const proPrice = `Rp${(offer?.price ?? 50000).toLocaleString("id-ID")}`;
  const proDays = offer?.duration_days ?? 365;
  const secondThreshold = data.thresholds?.[1] ?? 2;
  const hasTier2 = !!data.bonus_package_id && data.unlocked_package_ids.includes(data.bonus_package_id);
  const hasTier3 = !!data.third_package_id && data.unlocked_package_ids.includes(data.third_package_id);

  // After finishing TO 1
  if (isTier1) {
    if (hasTier2 && data.bonus_package_id && (data.qualification_session_id === sessionId || !data.is_pro)) {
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
          <p className="muted">Akses seluruh paket tryout Pro selama {proDays} hari dengan sekali bayar.</p>
          <Link className="button" href="/catalog/upgrade">Pilih Pro · {proPrice}</Link>
        </div>
      </section>
    );
  }

  if (data.is_pro) return null;

  // After finishing TO 2
  if (isTier2) {
    if (hasTier3 && data.third_package_id) {
      return (
        <section className="panel between">
          <div>
            <h2>TO 3 sudah terbuka</h2>
            <p className="muted">Lanjut latihan dengan paket TO 3 gratismu.</p>
          </div>
          <Link className="button" href={`/catalog/${data.third_package_id}`}>Kerjakan TO 3 <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
      );
    }
    const remaining = Math.max(1, secondThreshold - data.qualified_count);
    return (
      <section className="two-column" aria-label="Pilihan latihan setelah TO 2">
        {data.enabled && (
          <div className="panel stack">
            <h2>Buka TO 3 gratis</h2>
            <p className="muted">
              Undang {remaining} teman lagi untuk daftar lewat linkmu dan menyelesaikan TO 1 sesuai syarat.
            </p>
            <Link className="button button-secondary" href="/referral">Undang teman</Link>
          </div>
        )}
        <div className="panel stack">
          <h2>Buka semua paket Pro</h2>
          <p className="muted">Lanjutkan latihan tanpa batas dengan semua paket Pro selama {proDays} hari.</p>
          <Link className="button" href="/catalog/upgrade">Pilih Pro · {proPrice}</Link>
        </div>
      </section>
    );
  }

  // After finishing TO 3 (Peak paywall conversion moment)
  return (
    <section className="panel between" aria-label="Lanjut ke Paket Pro setelah TO 3">
      <div>
        <h2>Semua paket gratis sudah selesai</h2>
        <p className="muted">
          Buka seluruh paket tryout Pro dan pembahasan lengkap selama {proDays} hari dengan sekali bayar.
        </p>
      </div>
      <Link className="button" href="/catalog/upgrade">
        Pilih Pro · {proPrice} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
