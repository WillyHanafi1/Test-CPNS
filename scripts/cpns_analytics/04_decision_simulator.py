"""
Phase 4: Hybrid Probability & Decision Simulator (CPNS 2026)
Combines CatBoost/LightGBM predicted applicant ratios with exact Binomial Order Statistics
and Correlated Monte Carlo SKD (40%) + SKB (60%) integration simulation.
"""
from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier, CatBoostRegressor

ROOT = Path(__file__).resolve().parents[2]
PROC_DIR = ROOT / "data" / "cpns_2024" / "processed"
MODEL_DIR = PROC_DIR / "models"

CAT_COLS = ["ins_nm", "agency_type", "quota_bucket", "island_group", "formasi_nm"]
NUM_COLS = [
    "jumlah_formasi",
    "log_formasi",
    "n_prodi_diterima",
    "it_major_share",
    "is_it_exclusive",
    "has_ekonomi_or_hukum",
    "gaji_max_jt",
    "gaji_mid",
    "gaji_spread",
    "total_kursi_instansi",
    "total_unit_instansi",
    "proporsi_unit_vs_instansi",
    "is_pusat",
    "is_pusat_jakarta",
    "is_luar_jawa",
    "is_upt_balai",
    "location_depth",
    "is_fungsional_prankom",
    "is_penata_kelola_ti",
    "is_sandiman_siber",
    "is_auditor_analis",
    "is_dosen_guru_nakes",
    "requires_toefl_2026",
    "max_age_s1_2026",
    "has_physical_skb_2026",
]
FEATURES = CAT_COLS + NUM_COLS


def norm_sf(x: float, mu: float, sd: float) -> float:
    return 0.5 * math.erfc((x - mu) / (sd * math.sqrt(2.0)))


def agency_competitor_mean_skd(est_thp_jt: float, is_pusat: int) -> float:
    """Empirical competitor SKD mean calibrated from Pemda (336) -> Mid Central (350) -> Sultan (368)."""
    if is_pusat == 0:
        return 336.0
    if est_thp_jt >= 13.0:
        return 368.0
    if est_thp_jt >= 10.0:
        return 360.0
    if est_thp_jt >= 8.0:
        return 352.0
    return 345.0


def exact_prob_pass_skd_3x(
    my_skd: float,
    quota_k: int,
    ratio: float,
    comp_mean: float,
    comp_sd: float = 45.0,
    pg_pass_conditional: float = 0.88,
) -> float:
    """Exact Binomial order-statistic probability of ranking in Top 3*K among present competitors."""
    if my_skd < 311:
        return 0.0
    k = max(1, int(quota_k))
    n_comp = max(0, int(round(k * max(ratio, 0.5))) - 1)
    limit = 3 * k - 1
    if limit >= n_comp:
        return 1.0

    p_beat = min(0.9999, max(1e-12, norm_sf(my_skd, comp_mean, comp_sd) * pg_pass_conditional))
    # Exact log-space Binomial CDF: P(Binomial(n_comp, p_beat) <= limit)
    # Use normal approximation only for huge n_comp > 2500 for speed while preserving <0.001 error
    if n_comp > 2500:
        mu_b = n_comp * p_beat
        sd_b = math.sqrt(n_comp * p_beat * (1.0 - p_beat))
        if sd_b < 1e-9:
            return 1.0 if limit >= mu_b else 0.0
        return 1.0 - norm_sf(limit + 0.5, mu_b, sd_b)

    log_p = math.log(p_beat)
    log_q = math.log(1.0 - p_beat)
    lg_n1 = math.lgamma(n_comp + 1)
    prob = 0.0
    for j in range(limit + 1):
        lp = lg_n1 - math.lgamma(j + 1) - math.lgamma(n_comp - j + 1) + j * log_p + (n_comp - j) * log_q
        if lp > -700:
            prob += math.exp(lp)
    return float(min(1.0, max(0.0, prob)))


def simulate_final_pass_prob(
    my_skd: float,
    my_skb_score: float,
    quota_k: int,
    ratio: float,
    comp_mean: float,
    comp_sd: float = 45.0,
    corr_skd_skb: float = 0.30,
    skb_mean: float = 60.0,
    skb_sd: float = 10.5,
    n_sims: int = 800,
    seed: int = 42,
) -> tuple[float, float]:
    """
    Hybrid exact SKD Top-3K + vectorized Monte Carlo final integration (40% SKD + 60% SKB).
    Returns (p_pass_skd_3x, p_pass_final).
    """
    p_skd = exact_prob_pass_skd_3x(my_skd, quota_k, ratio, comp_mean, comp_sd)
    if p_skd <= 0.001:
        return p_skd, 0.0

    k = max(1, int(quota_k))
    n_finalists_comp = min(max(1, int(round(k * max(ratio, 1.0))) - 1), 3 * k - 1)
    if n_finalists_comp < k:
        return p_skd, p_skd

    rng = np.random.default_rng(seed)
    # Approximate conditional SKD distribution of the other Top-3K finalists
    # Top-3K tail threshold among competitors:
    tail_frac = min(0.95, max(0.01, (3.0 * k) / max(k * ratio, 3.0 * k)))
    # Inverse normal tail cutoff approximation via Beasley-Springer / scipy-free or scipy.stats.norm
    from scipy.stats import norm
    z_cut = float(norm.isf(tail_frac))
    # Finalist competitors sit in truncated upper tail [z_cut, +inf); sample efficiently
    u = rng.uniform(norm.cdf(z_cut), 0.9998, size=(n_sims, n_finalists_comp))
    z_skd_comp = norm.ppf(u)
    skd_comp = np.clip(comp_mean + comp_sd * z_skd_comp, 311.0, 540.0)

    # Correlated SKB score for finalists: z_skb = r * z_skd + sqrt(1 - r^2) * eps
    eps = rng.standard_normal(size=(n_sims, n_finalists_comp))
    z_skb_comp = corr_skd_skb * z_skd_comp + math.sqrt(1.0 - corr_skd_skb**2) * eps
    skb_comp = np.clip(skb_mean + skb_sd * z_skb_comp, 20.0, 99.0)

    # BKN final integration formula: 40% * (SKD/550*100) + 60% * SKB
    na_comp = 0.40 * (skd_comp / 550.0 * 100.0) + 0.60 * skb_comp
    my_na = 0.40 * (my_skd / 550.0 * 100.0) + 0.60 * my_skb_score

    # Win final seat if strictly fewer than K competitors beat my_na
    n_better = (na_comp > my_na).sum(axis=1)
    p_win_given_skd = float((n_better < k).mean())
    p_final = p_skd * p_win_given_skd
    return float(p_skd), float(min(p_skd, max(0.0, p_final)))


def score_units_for_user(
    df_units: pd.DataFrame,
    my_skd: float,
    my_skb_score: float = 72.0,
    ratio_multiplier: float = 1.35,
    use_p90: bool = False,
) -> pd.DataFrame:
    """Compute SKD pass probability, final pass probability, and Expected Annual THP for each formation unit."""
    d = df_units.copy()
    ratio_col = "pred_rasio_p90" if use_p90 else "rasio_persaingan"
    ratios = d[ratio_col].fillna(d["pred_rasio_catboost"]).clip(lower=1.0).values * ratio_multiplier
    quotas = d["jumlah_formasi"].astype(int).values
    thps = d["est_thp_s1_it_jt"].fillna(7.5).values
    pusat = d["is_pusat"].astype(int).values

    p_skd_list = []
    p_fin_list = []
    ev_list = []
    for idx in range(len(d)):
        mu = agency_competitor_mean_skd(thps[idx], pusat[idx])
        ps, pf = simulate_final_pass_prob(
            my_skd=my_skd,
            my_skb_score=my_skb_score,
            quota_k=int(quotas[idx]),
            ratio=float(ratios[idx]),
            comp_mean=mu,
            n_sims=500,
            seed=100 + idx,
        )
        p_skd_list.append(round(100.0 * ps, 1))
        p_fin_list.append(round(100.0 * pf, 1))
        ev_list.append(round(pf * float(thps[idx]) * 13.0, 2))  # 12 bln + THR/G13

    d["effective_ratio"] = np.round(ratios, 1)
    d["p_lolos_skd_pct"] = p_skd_list
    d["p_lolos_akhir_pct"] = p_fin_list
    d["ev_thp_tahunan_jt"] = ev_list
    return d


class CustomFormationPredictor:
    """Live ML predictor for brand-new CPNS 2026 formations entered in Streamlit."""

    def __init__(self) -> None:
        self.cat_reg = CatBoostRegressor()
        self.cat_reg.load_model(str(MODEL_DIR / "catboost_ratio_model.cbm"))
        self.cat_clf = CatBoostClassifier()
        self.cat_clf.load_model(str(MODEL_DIR / "catboost_gem_clf.cbm"))
        self.lgb_q50 = joblib.load(MODEL_DIR / "lgbm_q50_model.pkl")
        self.lgb_q90 = joblib.load(MODEL_DIR / "lgbm_q90_model.pkl")

    def predict(self, row_dict: dict[str, Any]) -> dict[str, float]:
        row = pd.DataFrame([row_dict])[FEATURES]
        for c in CAT_COLS:
            row[c] = row[c].astype(str)
        row_lgb = row.copy()
        for c in CAT_COLS:
            row_lgb[c] = row_lgb[c].astype("category")

        r_cat = float(np.expm1(np.clip(self.cat_reg.predict(row)[0], 0, 7.5)))
        r_p50 = float(np.expm1(np.clip(self.lgb_q50.predict(row_lgb)[0], 0, 7.5)))
        r_p90 = float(np.expm1(np.clip(self.lgb_q90.predict(row_lgb)[0], 0, 7.5)))
        gem_p = float(self.cat_clf.predict_proba(row)[0, 1])
        return {
            "pred_rasio_catboost": round(r_cat, 1),
            "pred_rasio_p50": round(r_p50, 1),
            "pred_rasio_p90": round(r_p90, 1),
            "pred_gem_prob_pct": round(100.0 * gem_p, 1),
        }


def main() -> None:
    df = pd.read_parquet(PROC_DIR / "master_with_predictions.parquet")
    # User profile: DOB 05 June 1999 (age 27.5 <= 28 -> eligible Kemenkeu!), IPK 3.13, No TOEFL, anywhere in ID, S1 IT
    eligible = df[
        (df["is_open_2026"] == 1)
        & (df["is_umum"] == 1)
        & (df["accepts_strict_ti"] == 1)
        & (df["requires_toefl_2026"] == 0)
        & (df["max_age_s1_2026"] >= 28)
    ].copy()

    print(f"Eligible CPNS 2026 No-TOEFL S1 IT reference units (age 27.5, IPK 3.13): {len(eligible):,}")

    # Evaluate across user's 3 score brackets: 405 (390-419), 435 (420-449), 465 (450-550)
    summary_rows = []
    for tier_name, skd_val, skb_val in [
        ("390-419 (ref 405)", 405, 68.0),
        ("420-449 (ref 435)", 435, 73.0),
        ("450-550 (ref 465)", 465, 78.0),
    ]:
        scored = score_units_for_user(eligible, my_skd=skd_val, my_skb_score=skb_val, ratio_multiplier=1.35)
        scored.to_parquet(PROC_DIR / f"sim_user_{skd_val}.parquet", index=False)
        top5 = scored.sort_values("ev_thp_tahunan_jt", ascending=False).head(5)
        print(f"\n=== TOP 5 HIGHEST EXPECTED-VALUE UNITS FOR SKD {tier_name} ===")
        for _, r in top5.iterrows():
            print(
                f"  {r['agency_2026_name'][:32]:<32} | Q={int(r['jumlah_formasi']):>3} | "
                f"R={r['effective_ratio']:>5.1f}x | THP={r['est_thp_s1_it_jt']:.1f}jt | "
                f"P(SKD)={r['p_lolos_skd_pct']:>5.1f}% | P(Akhir)={r['p_lolos_akhir_pct']:>5.1f}% | "
                f"EV={r['ev_thp_tahunan_jt']:>5.1f}jt | {str(r['lokasi_nm'])[:38]}"
            )
            summary_rows.append({
                "tier": tier_name,
                "agency_2026": r["agency_2026_name"],
                "jabatan": r["jabatan_nm"],
                "lokasi": r["lokasi_nm"],
                "quota": int(r["jumlah_formasi"]),
                "effective_ratio": float(r["effective_ratio"]),
                "est_thp_jt": float(r["est_thp_s1_it_jt"]),
                "p_skd_pct": float(r["p_lolos_skd_pct"]),
                "p_akhir_pct": float(r["p_lolos_akhir_pct"]),
                "ev_thp_tahunan_jt": float(r["ev_thp_tahunan_jt"]),
            })

    pd.DataFrame(summary_rows).to_csv(PROC_DIR / "top_recommendations_by_tier.csv", index=False)


if __name__ == "__main__":
    main()
