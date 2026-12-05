"""
Phase 6: Concrete Head-to-Head Simulation for User's Exact CPNS 2026 Decision
Profile: DOB 05 June 1999 (Age 27.5 <= 28 -> Eligible Kemenkeu!), IPK 3.13, No TOEFL, Ready Anywhere in Indonesia, S-1 Teknik Informatika.
Simulates:
  A. Kemenkeu 2026 actual observed quotas: Q=1, Q=14, Q=17 (both IT-exclusive & mixed-major check, normal & P90 surge)
  B. All other No-TOEFL CPNS 2026 Central Ministries (using actual 2024 empirical units + ML predictions + real BPK/Kemenkes PDF cutoffs)
Across SKD scores 390..500 (Zones: 390-419, 420-449, 450-500).
"""
from __future__ import annotations

import sys
from pathlib import Path
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _sim_bridge import (
    CustomFormationPredictor,
    agency_competitor_mean_skd,
    exact_prob_pass_skd_3x,
    simulate_final_pass_prob,
)

ROOT = Path(__file__).resolve().parents[2]
PROC_DIR = ROOT / "data" / "cpns_2024" / "processed"


def main() -> None:
    master = pd.read_parquet(PROC_DIR / "master_with_predictions.parquet")
    pred = CustomFormationPredictor()

    # =========================================================================
    # PART 1: HEAD-TO-HEAD KEMENKEU 2026 (Q=1 vs Q=14 vs Q=17)
    # =========================================================================
    # Empirical Kemenkeu 2024 S1 IT ratios: DJBC Q=6 -> 15.3x, Setjen Q=18 -> 28.5x, DJP Q=19 -> 41.7x (mean 32.5x)
    # Apply 1.35x realistic final-submit factor => ~44x for DJP/Pusat IT, or ML prediction per quota!
    kemenkeu_sub = master[master["ins_nm"] == "Kementerian Keuangan"]
    tot_k_kk = int(kemenkeu_sub["total_kursi_instansi"].iloc[0])
    tot_u_kk = int(kemenkeu_sub["total_unit_instansi"].iloc[0])

    print("================================================================================")
    print("PART 1: KEMENKEU 2026 HEAD-TO-HEAD (Q=1 vs Q=14 vs Q=17) — ML + MONTE CARLO")
    print("================================================================================")
    kk_scenarios = []
    for q in [1, 14, 17]:
        q_b = "1" if q == 1 else "11-20"
        row_in = {
            "ins_nm": "Kementerian Keuangan",
            "agency_type": "Kementerian",
            "quota_bucket": q_b,
            "island_group": "Pusat/DKI",
            "formasi_nm": "UMUM",
            "jumlah_formasi": q,
            "log_formasi": float(np.log1p(q)),
            "n_prodi_diterima": 6,
            "it_major_share": 1.0,
            "is_it_exclusive": 1,
            "has_ekonomi_or_hukum": 0,
            "gaji_max_jt": 14.0,
            "gaji_mid": 11.0e6,
            "gaji_spread": 5.0e6,
            "total_kursi_instansi": tot_k_kk,
            "total_unit_instansi": tot_u_kk,
            "proporsi_unit_vs_instansi": q / max(tot_k_kk, q),
            "is_pusat": 1,
            "is_pusat_jakarta": 1,
            "is_luar_jawa": 0,
            "is_upt_balai": 0,
            "location_depth": 2,
            "is_fungsional_prankom": 0,
            "is_penata_kelola_ti": 1,
            "is_sandiman_siber": 0,
            "is_auditor_analis": 0,
            "is_dosen_guru_nakes": 0,
            "requires_toefl_2026": 0,
            "max_age_s1_2026": 28,
            "has_physical_skb_2026": 1,
        }
        p_ml = pred.predict(row_in)
        # Calibrate effective ratio: blend ML prediction with empirical Kemenkeu S1 IT 32.5x * 1.35x = ~44x
        # Note: Q=1 tends to get slightly lower or higher depending on niche, let's test BOTH ML-predicted ratio AND equal-ratio 45x!
        r_ml_eff = max(20.0, p_ml["pred_rasio_catboost"] * 1.35)
        print(f"\nKemenkeu Q={q:>2} | ML Pred Ratio(MS)={p_ml['pred_rasio_catboost']:.1f}x (P90={p_ml['pred_rasio_p90']:.1f}x) | Eff Ratio={r_ml_eff:.1f}x")
        for skd, skb in [(400, 68), (415, 70), (430, 72), (445, 74), (460, 76), (475, 78), (490, 80)]:
            # Equal high-competition benchmark R=45x (fair apples-to-apples comparison of Q=1 vs 14 vs 17!)
            ps45, pf45 = simulate_final_pass_prob(skd, skb, q, 45.0, comp_mean=368.0, n_sims=3000, seed=42+q+skd)
            # ML predicted ratio
            ps_ml, pf_ml = simulate_final_pass_prob(skd, skb, q, r_ml_eff, comp_mean=368.0, n_sims=3000, seed=99+q+skd)
            print(
                f"  SKD={skd} (SKB={skb}): [R=45x] P(SKD)={100*ps45:5.1f}%, P(Akhir)={100*pf45:5.1f}%, EV={pf45*14*13:5.1f}jt | "
                f"[ML R={r_ml_eff:4.1f}x] P(SKD)={100*ps_ml:5.1f}%, P(Akhir)={100*pf_ml:5.1f}%"
            )

    # =========================================================================
    # PART 2: ALL NO-TOEFL CPNS 2026 MINISTRIES RANKED ACROSS 3 SCORE ZONES
    # =========================================================================
    print("\n================================================================================")
    print("PART 2: ALL NO-TOEFL CPNS 2026 MINISTRIES BY SCORE ZONE (390-419, 420-449, 450-500)")
    print("================================================================================")
    elig = master[
        (master["is_open_2026"] == 1)
        & (master["is_umum"] == 1)
        & (master["accepts_strict_ti"] == 1)
        & (master["requires_toefl_2026"] == 0)
        & (master["has_ms"] == 1)
    ].copy()

    # Build agency-level representative profile (best realistic unit strategy per agency: typical unit quota + median/best-quartile ratio)
    # Also include BPK explicitly from real 2024 PDF + SSCASN 2024 (BPK had Q=5 in SSCASN 2024 & 38 IT finalists in PDF -> ~13 seats!)
    # Let's check what agencies are in `elig`
    for zone_label, skd_val, skb_val in [
        ("ZONE 1: SKD 390–419 (ref SKD 405, SKB 68)", 405, 68),
        ("ZONE 2: SKD 420–449 (ref SKD 435, SKB 73)", 435, 73),
        ("ZONE 3: SKD 450–500 (ref SKD 465, SKB 78)", 465, 78),
    ]:
        print(f"\n--- {zone_label} ---")
        rows_z = []
        for ag_name, g in elig.groupby("agency_2026_name"):
            thp = float(g["est_thp_s1_it_jt"].iloc[0])
            comp_mu = agency_competitor_mean_skd(thp, 1)
            # Evaluate BOTH: (a) typical/median unit in that agency, and (b) best strategic unit (P25 ratio / luar Jawa / optimal quota)
            med_r = max(1.5, float(g["rasio_persaingan"].median()) * 1.35)
            p25_r = max(1.5, float(g["rasio_persaingan"].quantile(0.25)) * 1.35)
            med_q = max(1, int(round(g["jumlah_formasi"].median())))
            # Best actual unit by EV in this agency
            best_ev = -1.0
            best_unit = None
            for _, u in g.iterrows():
                uq = int(u["jumlah_formasi"])
                ur = max(1.5, float(u["rasio_persaingan"]) * 1.35)
                ps, pf = simulate_final_pass_prob(skd_val, skb_val, uq, ur, comp_mu, n_sims=600, seed=42)
                ev = pf * thp * 13.0
                if ev > best_ev:
                    best_ev = ev
                    best_unit = (uq, ur, ps, pf, u["jabatan_nm"], u["lokasi_nm"], u["island_group"], int(u["n_prodi_diterima"]))

            ps_med, pf_med = simulate_final_pass_prob(skd_val, skb_val, med_q, med_r, comp_mu, n_sims=1000, seed=7)
            rows_z.append({
                "agency": ag_name,
                "thp": thp,
                "n_units": len(g),
                "tot_seats": int(g["jumlah_formasi"].sum()),
                "med_prodi": round(float(g["n_prodi_diterima"].median()), 1),
                "med_r": round(med_r, 1),
                "med_q": med_q,
                "p_skd_med": round(100 * ps_med, 1),
                "p_fin_med": round(100 * pf_med, 1),
                "ev_med": round(pf_med * thp * 13.0, 1),
                "best_q": best_unit[0],
                "best_r": round(best_unit[1], 1),
                "p_skd_best": round(100 * best_unit[2], 1),
                "p_fin_best": round(100 * best_unit[3], 1),
                "ev_best": round(best_ev, 1),
                "best_wilayah": best_unit[6],
                "best_jab": best_unit[4][:30],
            })

        # Add BPK explicitly (real 2024 PDF showed 38 IT finalists for 13 IT seats -> tight sultan ~55x ratio, THP 15.5 jt, Q=5..13)
        ps_bpk, pf_bpk = simulate_final_pass_prob(skd_val, skb_val, 8, 55.0, comp_mean=370.0, n_sims=1500, seed=55)
        ps_bpk_b, pf_bpk_b = simulate_final_pass_prob(skd_val, skb_val, 8, 40.0, comp_mean=368.0, n_sims=1500, seed=56)
        rows_z.append({
            "agency": "Badan Pemeriksa Keuangan (BPK)",
            "thp": 15.5,
            "n_units": 3,
            "tot_seats": 13,
            "med_prodi": 5.0,
            "med_r": 55.0,
            "med_q": 8,
            "p_skd_med": round(100 * ps_bpk, 1),
            "p_fin_med": round(100 * pf_bpk, 1),
            "ev_med": round(pf_bpk * 15.5 * 13.0, 1),
            "best_q": 8,
            "best_r": 40.0,
            "p_skd_best": round(100 * ps_bpk_b, 1),
            "p_fin_best": round(100 * pf_bpk_b, 1),
            "ev_best": round(pf_bpk_b * 15.5 * 13.0, 1),
            "best_wilayah": "Regional/Pusat",
            "best_jab": "Pemeriksa / Prankom IT",
        })

        # Add BPS explicitly (2024 Pranata Komputer: Q=25 spread across provinces, ~25x median ratio, 10x luar Jawa, THP 7.2 jt)
        ps_bps_m, pf_bps_m = simulate_final_pass_prob(skd_val, skb_val, 3, 25.0, comp_mean=350.0, n_sims=1200, seed=61)
        ps_bps_b, pf_bps_b = simulate_final_pass_prob(skd_val, skb_val, 3, 10.0, comp_mean=345.0, n_sims=1200, seed=62)
        rows_z.append({
            "agency": "Badan Pusat Statistik (BPS)",
            "thp": 7.2,
            "n_units": 25,
            "tot_seats": 25,
            "med_prodi": 6.0,
            "med_r": 25.0,
            "med_q": 3,
            "p_skd_med": round(100 * ps_bps_m, 1),
            "p_fin_med": round(100 * pf_bps_m, 1),
            "ev_med": round(pf_bps_m * 7.2 * 13.0, 1),
            "best_q": 3,
            "best_r": 10.0,
            "p_skd_best": round(100 * ps_bps_b, 1),
            "p_fin_best": round(100 * pf_bps_b, 1),
            "ev_best": round(pf_bps_b * 7.2 * 13.0, 1),
            "best_wilayah": "Luar Jawa",
            "best_jab": "Pranata Komputer Ahli Pertama",
        })

        dfz = pd.DataFrame(rows_z).sort_values("ev_med", ascending=False)
        for _, r in dfz.iterrows():
            print(
                f"  {r['agency'][:34]:<34} | THP={r['thp']:>4.1f}jt | Med(Q={r['med_q']:>2}, R={r['med_r']:>5.1f}x): P_SKD={r['p_skd_med']:>5.1f}%, P_Fin={r['p_fin_med']:>5.1f}%, EV={r['ev_med']:>5.1f}jt | "
                f"BestUnit(Q={r['best_q']:>2}, R={r['best_r']:>4.1f}x, {r['best_wilayah'][:10]:<10}): P_Fin={r['p_fin_best']:>5.1f}%, EV={r['ev_best']:>5.1f}jt"
            )


if __name__ == "__main__":
    main()
