"""
Phase 3: Predictive Modeling, Quantile Regression, SHAP Explainability & Clustering
Trains Ridge (baseline), LightGBM (MSE + Quantile P50/P90), CatBoost (champion + Hidden-Gem Classifier),
computes SHAP values, and clusters the 24 CPNS 2026 central agencies.
"""
from __future__ import annotations

import json
import warnings
from pathlib import Path

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
import shap
from catboost import CatBoostClassifier, CatBoostRegressor, Pool
from scipy.stats import spearmanr
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import average_precision_score, mean_absolute_error, mean_squared_error, roc_auc_score
from sklearn.model_selection import GroupKFold, StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

warnings.filterwarnings("ignore")

ROOT = Path(__file__).resolve().parents[2]
PROC_DIR = ROOT / "data" / "cpns_2024" / "processed"
MODEL_DIR = PROC_DIR / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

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


def prepare_df(df: pd.DataFrame) -> pd.DataFrame:
    d = df.copy()
    for c in CAT_COLS:
        d[c] = d[c].fillna("UNKNOWN").astype(str)
    for c in NUM_COLS:
        d[c] = pd.to_numeric(d[c], errors="coerce")
        d[c] = d[c].fillna(d[c].median() if d[c].notna().any() else 0.0)
    return d


def eval_regression(y_true_log: np.ndarray, y_pred_log: np.ndarray) -> dict:
    rmsle = float(np.sqrt(mean_squared_error(y_true_log, y_pred_log)))
    mae_log = float(mean_absolute_error(y_true_log, y_pred_log))
    mae_raw = float(mean_absolute_error(np.expm1(y_true_log), np.expm1(np.clip(y_pred_log, 0, 8))))
    rho = float(spearmanr(y_true_log, y_pred_log).statistic)
    return {
        "rmsle": round(rmsle, 4),
        "mae_log": round(mae_log, 4),
        "mae_ratio": round(mae_raw, 2),
        "spearman_rho": round(rho, 4),
    }


def main() -> None:
    print("Loading master_formasi_2024.parquet...")
    df_all = pd.read_parquet(PROC_DIR / "master_formasi_2024.parquet")
    df_train = df_all[df_all["has_ms"] == 1].copy().reset_index(drop=True)
    df_train = prepare_df(df_train)

    X = df_train[FEATURES].copy()
    y = df_train["log_rasio"].values.astype(float)
    # Emphasize central ministries (since CPNS 2026 is 100% central ministries)
    sample_weights = np.where(df_train["is_pusat"] == 1, 2.5, 1.0)
    groups = df_train["ins_nm"].values
    strat_label = df_train["quota_bucket"].astype(str) + "_" + df_train["is_pusat"].astype(str)

    # LightGBM categorical conversion
    X_lgb = X.copy()
    for c in CAT_COLS:
        X_lgb[c] = X_lgb[c].astype("category")

    benchmark = {"n_samples": int(len(df_train)), "cv_known_agency_stratified": {}, "cv_unseen_agency_groupkfold": {}}

    # ------------------------------------------------------------------
    # CV 1: 5-Fold StratifiedKFold (Predict new 2026 unit in known agency)
    # ------------------------------------------------------------------
    print("\n[1/5] Running 5-Fold StratifiedKFold (Known-Agency Generalization)...")
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    oof_ridge = np.zeros(len(df_train))
    oof_lgb = np.zeros(len(df_train))
    oof_cat = np.zeros(len(df_train))

    ridge_pipe = Pipeline([
        ("prep", ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", min_frequency=10), CAT_COLS),
            ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), NUM_COLS),
        ])),
        ("reg", Ridge(alpha=10.0)),
    ])

    for fold, (tr, va) in enumerate(skf.split(X, strat_label)):
        # Ridge
        ridge_pipe.fit(X.iloc[tr], y[tr], reg__sample_weight=sample_weights[tr])
        oof_ridge[va] = ridge_pipe.predict(X.iloc[va])

        # LightGBM
        m_lgb = lgb.LGBMRegressor(
            n_estimators=500, learning_rate=0.05, num_leaves=63, subsample_for_bin=50000,
            colsample_bytree=0.8, subsample=0.8, random_state=42 + fold, n_jobs=-1, verbose=-1
        )
        m_lgb.fit(
            X_lgb.iloc[tr], y[tr], sample_weight=sample_weights[tr],
            eval_set=[(X_lgb.iloc[va], y[va])],
            callbacks=[lgb.early_stopping(40, verbose=False)],
        )
        oof_lgb[va] = m_lgb.predict(X_lgb.iloc[va])

        # CatBoost
        m_cat = CatBoostRegressor(
            iterations=700, learning_rate=0.06, depth=6, l2_leaf_reg=5.0,
            random_seed=42 + fold, verbose=0
        )
        m_cat.fit(
            Pool(X.iloc[tr], y[tr], cat_features=CAT_COLS, weight=sample_weights[tr]),
            eval_set=Pool(X.iloc[va], y[va], cat_features=CAT_COLS),
            early_stopping_rounds=40, verbose=False
        )
        oof_cat[va] = m_cat.predict(X.iloc[va])

    benchmark["cv_known_agency_stratified"] = {
        "Ridge_Baseline": eval_regression(y, oof_ridge),
        "LightGBM_Regressor": eval_regression(y, oof_lgb),
        "CatBoost_Champion": eval_regression(y, oof_cat),
    }
    print("  Known-Agency 5-Fold CV:", json.dumps(benchmark["cv_known_agency_stratified"], indent=2))

    # ------------------------------------------------------------------
    # CV 2: 5-Fold GroupKFold by Agency (Predict unseen agency like BGN!)
    # ------------------------------------------------------------------
    print("\n[2/5] Running 5-Fold GroupKFold by Agency (Unseen-Agency Generalization, e.g., BGN)...")
    gkf = GroupKFold(n_splits=5)
    oof_cat_grp = np.zeros(len(df_train))
    oof_lgb_grp = np.zeros(len(df_train))
    # Drop ins_nm for unseen agency test to test pure structural features
    unseen_cats = [c for c in CAT_COLS if c != "ins_nm"]
    unseen_feats = unseen_cats + NUM_COLS
    for fold, (tr, va) in enumerate(gkf.split(X, y, groups=groups)):
        m_cat_g = CatBoostRegressor(iterations=500, learning_rate=0.06, depth=6, random_seed=42 + fold, verbose=0)
        m_cat_g.fit(
            Pool(X.iloc[tr][unseen_feats], y[tr], cat_features=unseen_cats, weight=sample_weights[tr]),
            eval_set=Pool(X.iloc[va][unseen_feats], y[va], cat_features=unseen_cats),
            early_stopping_rounds=40, verbose=False
        )
        oof_cat_grp[va] = m_cat_g.predict(X.iloc[va][unseen_feats])

        m_lgb_g = lgb.LGBMRegressor(n_estimators=400, learning_rate=0.05, num_leaves=47, random_state=42 + fold, n_jobs=-1, verbose=-1)
        m_lgb_g.fit(
            X_lgb.iloc[tr][unseen_feats], y[tr], sample_weight=sample_weights[tr],
            eval_set=[(X_lgb.iloc[va][unseen_feats], y[va])],
            callbacks=[lgb.early_stopping(40, verbose=False)],
        )
        oof_lgb_grp[va] = m_lgb_g.predict(X_lgb.iloc[va][unseen_feats])

    benchmark["cv_unseen_agency_groupkfold"] = {
        "LightGBM_UnseenAgency": eval_regression(y, oof_lgb_grp),
        "CatBoost_UnseenAgency": eval_regression(y, oof_cat_grp),
    }
    print("  Unseen-Agency GroupKFold CV:", json.dumps(benchmark["cv_unseen_agency_groupkfold"], indent=2))

    # ------------------------------------------------------------------
    # Fit Full Champion Models + Quantile P50/P90 + Hidden-Gem Classifier
    # ------------------------------------------------------------------
    print("\n[3/5] Training full CatBoost Champion, LightGBM Quantile (P50 & P90), & Hidden-Gem Classifier...")
    cat_full = CatBoostRegressor(iterations=800, learning_rate=0.06, depth=6, l2_leaf_reg=5.0, random_seed=42, verbose=0)
    cat_full.fit(Pool(X, y, cat_features=CAT_COLS, weight=sample_weights))
    cat_full.save_model(str(MODEL_DIR / "catboost_ratio_model.cbm"))

    lgb_q50 = lgb.LGBMRegressor(objective="quantile", alpha=0.50, n_estimators=500, learning_rate=0.05, num_leaves=63, random_state=42, n_jobs=-1, verbose=-1)
    lgb_q50.fit(X_lgb, y, sample_weight=sample_weights)
    joblib.dump(lgb_q50, MODEL_DIR / "lgbm_q50_model.pkl")

    lgb_q90 = lgb.LGBMRegressor(objective="quantile", alpha=0.90, n_estimators=500, learning_rate=0.05, num_leaves=63, random_state=42, n_jobs=-1, verbose=-1)
    lgb_q90.fit(X_lgb, y, sample_weight=sample_weights)
    joblib.dump(lgb_q90, MODEL_DIR / "lgbm_q90_model.pkl")

    # Binary Classifier: Hidden Gem (rasio <= 10x)
    y_gem = (df_train["rasio_persaingan"] <= 10.0).astype(int).values
    oof_gem = np.zeros(len(df_train))
    for fold, (tr, va) in enumerate(skf.split(X, strat_label)):
        clf = CatBoostClassifier(iterations=450, learning_rate=0.06, depth=6, random_seed=42 + fold, verbose=0)
        clf.fit(Pool(X.iloc[tr], y_gem[tr], cat_features=CAT_COLS, weight=sample_weights[tr]),
                eval_set=Pool(X.iloc[va], y_gem[va], cat_features=CAT_COLS),
                early_stopping_rounds=35, verbose=False)
        oof_gem[va] = clf.predict_proba(X.iloc[va])[:, 1]

    benchmark["hidden_gem_classifier_cv"] = {
        "definition": "rasio_persaingan <= 10x",
        "positive_rate_pct": round(100.0 * y_gem.mean(), 2),
        "roc_auc": round(float(roc_auc_score(y_gem, oof_gem)), 4),
        "pr_auc": round(float(average_precision_score(y_gem, oof_gem)), 4),
    }
    print("  Hidden-Gem Classifier CV:", json.dumps(benchmark["hidden_gem_classifier_cv"], indent=2))

    clf_full = CatBoostClassifier(iterations=500, learning_rate=0.06, depth=6, random_seed=42, verbose=0)
    clf_full.fit(Pool(X, y_gem, cat_features=CAT_COLS, weight=sample_weights))
    clf_full.save_model(str(MODEL_DIR / "catboost_gem_clf.cbm"))

    # ------------------------------------------------------------------
    # SHAP Explainability on Central + IT Sample (2,500 rows)
    # ------------------------------------------------------------------
    print("\n[4/5] Computing SHAP feature importance (CatBoost TreeExplainer)...")
    shap_sample = df_train[df_train["is_pusat"] == 1].copy()
    if len(shap_sample) > 2500:
        shap_sample = shap_sample.sample(2500, random_state=42)
    X_shap = shap_sample[FEATURES]
    explainer = shap.TreeExplainer(cat_full)
    shap_vals = explainer.shap_values(Pool(X_shap, cat_features=CAT_COLS))

    shap_rows = []
    for i, col in enumerate(FEATURES):
        sv = shap_vals[:, i]
        mean_abs = float(np.mean(np.abs(sv)))
        # Direction correlation for numeric features
        if col in NUM_COLS:
            corr = float(np.corrcoef(X_shap[col].values.astype(float), sv)[0, 1]) if np.std(X_shap[col].values) > 0 else 0.0
            direction = "Menaikkan Rasio (+)" if corr > 0.05 else ("Menurunkan Rasio (-)" if corr < -0.05 else "Non-Linear")
        else:
            corr = 0.0
            direction = "Kategorikal (Multi-arah)"
        shap_rows.append({"feature": col, "mean_abs_shap": round(mean_abs, 4), "corr_direction": round(corr, 3), "impact_direction": direction})

    df_shap = pd.DataFrame(shap_rows).sort_values("mean_abs_shap", ascending=False).reset_index(drop=True)
    df_shap.to_parquet(PROC_DIR / "shap_importance.parquet", index=False)
    print("  Top 10 SHAP Drivers of Competition Ratio:")
    print(df_shap.head(10).to_string(index=False))

    # ------------------------------------------------------------------
    # Predictions on All Master Rows & Clustering of 24 CPNS 2026 Agencies
    # ------------------------------------------------------------------
    print("\n[5/5] Generating predictions & clustering CPNS 2026 central agencies...")
    df_all_prep = prepare_df(df_all)
    X_all_cat = df_all_prep[FEATURES]
    X_all_lgb = X_all_cat.copy()
    for c in CAT_COLS:
        X_all_lgb[c] = X_all_lgb[c].astype("category")

    df_all["pred_rasio_catboost"] = np.expm1(np.clip(cat_full.predict(X_all_cat), 0, 7.5))
    df_all["pred_rasio_p50"] = np.expm1(np.clip(lgb_q50.predict(X_all_lgb), 0, 7.5))
    df_all["pred_rasio_p90"] = np.expm1(np.clip(lgb_q90.predict(X_all_lgb), 0, 7.5))
    df_all["pred_gem_prob"] = clf_full.predict_proba(X_all_cat)[:, 1]
    df_all.to_parquet(PROC_DIR / "master_with_predictions.parquet", index=False)

    # Cluster CPNS 2026 Central Agencies (UMUM S1 IT)
    it26 = df_all[(df_all["is_open_2026"] == 1) & (df_all["is_umum"] == 1) & (df_all["accepts_strict_ti"] == 1) & (df_all["has_ms"] == 1)].copy()
    ag_df = it26.groupby(["ins_nm", "agency_2026_name"], as_index=False).agg(
        n_units=("formasi_id", "count"),
        total_kursi=("jumlah_formasi", "sum"),
        total_pelamar=("jumlah_ms", "sum"),
        median_rasio=("rasio_persaingan", "median"),
        mean_n_prodi=("n_prodi_diterima", "mean"),
        pct_it_exclusive=("is_it_exclusive", "mean"),
        pct_luar_jawa=("is_luar_jawa", "mean"),
        est_thp_jt=("est_thp_s1_it_jt", "first"),
        requires_toefl=("requires_toefl_2026", "first"),
        max_age_s1=("max_age_s1_2026", "first"),
        has_physical_skb=("has_physical_skb_2026", "first"),
    )
    ag_df["weighted_rasio"] = ag_df["total_pelamar"] / ag_df["total_kursi"].clip(lower=1)
    ag_df["log_weighted_rasio"] = np.log1p(ag_df["weighted_rasio"])

    # Compute Pareto Frontier (Maximize est_thp_jt, Minimize weighted_rasio) among No-TOEFL agencies
    no_toefl = ag_df[ag_df["requires_toefl"] == 0].copy()
    pareto_flags = []
    for idx, row in ag_df.iterrows():
        if row["requires_toefl"] == 1:
            pareto_flags.append(0)
            continue
        dominated = ((no_toefl["est_thp_jt"] >= row["est_thp_jt"]) & (no_toefl["weighted_rasio"] <= row["weighted_rasio"]) &
                     ((no_toefl["est_thp_jt"] > row["est_thp_jt"]) | (no_toefl["weighted_rasio"] < row["weighted_rasio"]))).any()
        pareto_flags.append(0 if dominated else 1)
    ag_df["is_pareto_optimal_no_toefl"] = pareto_flags

    # KMeans (k=4) on standardized [est_thp_jt, log_weighted_rasio, mean_n_prodi, pct_luar_jawa]
    cl_feats = ["est_thp_jt", "log_weighted_rasio", "mean_n_prodi", "pct_luar_jawa"]
    scaler = StandardScaler()
    Z = scaler.fit_transform(ag_df[cl_feats].fillna(0))
    km = KMeans(n_clusters=min(4, len(ag_df)), random_state=42, n_init=20)
    ag_df["cluster_id"] = km.fit_predict(Z)

    # Human-readable cluster labels based on centroid THP & Ratio
    c_stats = ag_df.groupby("cluster_id")[["est_thp_jt", "weighted_rasio", "total_kursi"]].mean()
    label_map = {}
    for cid, crow in c_stats.iterrows():
        if crow["est_thp_jt"] >= 10.0 and crow["weighted_rasio"] >= 60:
            label_map[cid] = "Sultan Red Ocean (Gaji Tinggi, Sangat Padat)"
        elif crow["est_thp_jt"] >= 9.5:
            label_map[cid] = "Sultan Strategis (Gaji Tertinggi, Rasio Terukur)"
        elif crow["weighted_rasio"] <= 18.0:
            label_map[cid] = "Hidden Gem / Ramah Skor 400 (Rasio Longgar)"
        else:
            label_map[cid] = "Menengah Kompetitif (Tukin Baik, Pecahan Unit)"
    ag_df["cluster_label"] = ag_df["cluster_id"].map(label_map)
    ag_df.to_parquet(PROC_DIR / "agency_2026_clusters.parquet", index=False)

    with open(PROC_DIR / "model_benchmark.json", "w", encoding="utf-8") as f:
        json.dump(benchmark, f, indent=2, ensure_ascii=False)

    print("\n=== PARETO OPTIMAL (TANPA TOEFL, CPNS 2026 S1 IT) ===")
    print(ag_df[ag_df["is_pareto_optimal_no_toefl"] == 1][
        ["agency_2026_name", "est_thp_jt", "total_kursi", "weighted_rasio", "mean_n_prodi", "cluster_label"]
    ].sort_values("est_thp_jt", ascending=False).to_string(index=False))


if __name__ == "__main__":
    main()
