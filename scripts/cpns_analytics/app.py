"""
Phase 5: Interactive CPNS 2026 Strategy & Decision Dashboard (Streamlit)
Run with:
    scripts\cpns_analytics\.venv\Scripts\streamlit.exe run scripts\cpns_analytics\app.py
"""
from __future__ import annotations

import datetime
import json
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from _sim_bridge import (
    CustomFormationPredictor,
    agency_competitor_mean_skd,
    exact_prob_pass_skd_3x,
    score_units_for_user,
    simulate_final_pass_prob,
)

ROOT = Path(__file__).resolve().parents[2]
PROC_DIR = ROOT / "data" / "cpns_2024" / "processed"

st.set_page_config(
    page_title="CPNS 2026 Decision Analytics — S1 Informatika",
    page_icon="🎯",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_data
def load_all_data():
    master = pd.read_parquet(PROC_DIR / "master_with_predictions.parquet")
    clusters = pd.read_parquet(PROC_DIR / "agency_2026_clusters.parquet")
    shap_df = pd.read_parquet(PROC_DIR / "shap_importance.parquet")
    bogor_u = pd.read_parquet(PROC_DIR / "skd_bogor_units.parquet")
    bogor_p = pd.read_parquet(PROC_DIR / "skd_bogor_clean.parquet")
    cutoffs = pd.read_parquet(PROC_DIR / "ministry_real_cutoffs_2024.parquet")
    with open(PROC_DIR / "model_benchmark.json", encoding="utf-8") as f:
        bench = json.load(f)
    with open(PROC_DIR / "data_quality_audit.json", encoding="utf-8") as f:
        audit = json.load(f)
    with open(PROC_DIR / "ministry_pdf_benchmarks_summary.json", encoding="utf-8") as f:
        pdf_sum = json.load(f)
    return master, clusters, shap_df, bogor_u, bogor_p, cutoffs, bench, audit, pdf_sum


@st.cache_resource
def load_predictor():
    return CustomFormationPredictor()


def compute_age_years(dob: datetime.date, ref: datetime.date = datetime.date(2026, 12, 21)) -> tuple[int, int]:
    years = ref.year - dob.year - ((ref.month, ref.day) < (dob.month, dob.day))
    months = (ref.month - dob.month) % 12
    if ref.day < dob.day:
        months = (months - 1) % 12
    return years, months


master, clusters, shap_df, bogor_u, bogor_p, cutoffs, bench, audit, pdf_sum = load_all_data()

# ==============================================================================
# SIDEBAR — USER PROFILE & SCENARIO CONTROLS
# ==============================================================================
st.sidebar.title("🎯 Profil & Skenario CPNS 2026")
dob = st.sidebar.date_input("Tanggal Lahir", value=datetime.date(1999, 6, 5), min_value=datetime.date(1985, 1, 1), max_value=datetime.date(2008, 12, 31))
age_y, age_m = compute_age_years(dob)
kemenkeu_age_ok = age_y < 28 or (age_y == 28 and age_m == 0)

if kemenkeu_age_ok:
    st.sidebar.success(f"Usia per 21 Des 2026: **{age_y} thn {age_m} bln** — **LOLOS** batas 28 thn Kemenkeu! *(Kesempatan terakhir S-1!)*")
else:
    st.sidebar.warning(f"Usia per 21 Des 2026: **{age_y} thn {age_m} bln** — Lewat batas 28 thn Kemenkeu (tetap lolos 23 instansi lain ≤35 thn).")

ipk = st.sidebar.slider("IPK S-1", 2.50, 4.00, 3.13, 0.01)
has_toefl = st.sidebar.checkbox("Punya Sertifikat TOEFL (≥450)?", value=False)
willing_outside_java = st.sidebar.checkbox("Bersedia Ditempatkan di Luar Jawa / Seluruh Indonesia?", value=True)
it_exclusive_only = st.sidebar.checkbox("Hanya Kolam IT Murni (Hindari Campur 14+ Jurusan)", value=False)

st.sidebar.markdown("---")
st.sidebar.subheader("📊 Target Skor Tryout Kamu")
preset = st.sidebar.radio("Preset Bracket SKD", ["Custom Slider", "390–419 (405)", "420–449 (435)", "450–550 (465)"], index=2)
default_skd = 435
if preset == "390–419 (405)":
    default_skd = 405
elif preset == "420–449 (435)":
    default_skd = 435
elif preset == "450–550 (465)":
    default_skd = 465

my_skd = st.sidebar.slider("Skor SKD (Max 550)", 320, 520, default_skd, 5)
my_skb = st.sidebar.slider("Estimasi Skor SKB (Skala 100)", 45, 95, 73, 1, help="Rata-rata finalis lulus BPK/MA/Kemenkes berada di kisaran 68–80.")
ratio_mult = st.sidebar.select_slider(
    "Faktor Lonjakan Pendaftar 2026",
    options=[1.0, 1.35, 1.75, 2.2],
    value=1.35,
    help="1.0x = snapshot MS 2024; 1.35x = estimasi realistis; 1.75x–2.2x = stress-test lonjakan pelamar.",
)
use_p90 = st.sidebar.checkbox("Mode Konservatif (Pakai Prediksi Rasio P90 LightGBM)", value=False)

quota_filter = st.sidebar.multiselect(
    "Filter Ukuran Kuota Unit",
    options=["1", "2-5", "6-10", "11-20", "21-50", ">50"],
    default=["1", "2-5", "6-10", "11-20", "21-50", ">50"],
)

# ==============================================================================
# HEADER & ELIGIBLE FILTERING
# ==============================================================================
st.title("🎯 CPNS 2026 Decision Analytics — S-1 Teknik Informatika")
st.caption(
    "Berbasis 52.529 formasi unik SSCASN 2024 + CatBoost/LightGBM Quantile + SHAP + Ekstraksi PDF Resmi BKN 2024 (BPK RI, Kemenkes IT, Mahkamah Agung, Pemkab Bogor)"
)

eligible = master[
    (master["is_open_2026"] == 1)
    & (master["is_umum"] == 1)
    & (master["accepts_strict_ti"] == 1)
    & (master["quota_bucket"].isin(quota_filter))
].copy()

if not has_toefl:
    eligible = eligible[eligible["requires_toefl_2026"] == 0]
if not kemenkeu_age_ok:
    eligible = eligible[eligible["max_age_s1_2026"] >= age_y]
if ipk < 3.0:
    eligible = eligible[eligible["ins_nm"] != "Kementerian Keuangan"]
if not willing_outside_java:
    eligible = eligible[eligible["is_luar_jawa"] == 0]
if it_exclusive_only:
    eligible = eligible[eligible["is_it_exclusive"] == 1]

scored = score_units_for_user(eligible, my_skd=my_skd, my_skb_score=my_skb, ratio_multiplier=ratio_mult, use_p90=use_p90)

tab1, tab2, tab3, tab4, tab5 = st.tabs([
    "🏆 1. Rekomendasi Terbaik (Pareto & EV)",
    "📊 2. Strategi Kuota & Pecahan Wilayah",
    "📄 3. Real Cutoff PDF 2024 (BPK, Kemenkes IT, MA, Bogor)",
    "🤖 4. ML Benchmark, SHAP & Klaster 2026",
    "🧪 5. Simulator Formasi Baru CPNS 2026",
])

# ==============================================================================
# TAB 1: TOP RECOMMENDATIONS & PARETO FRONTIER
# ==============================================================================
with tab1:
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Unit Referensi S-1 IT (2026)", f"{len(scored):,} unit", f"{int(scored['jumlah_formasi'].sum()):,} total kursi")
    if len(scored) > 0:
        best_ev = scored.sort_values("ev_thp_tahunan_jt", ascending=False).iloc[0]
        c2.metric("Top Expected Value (EV)", f"Rp {best_ev['ev_thp_tahunan_jt']:.1f} jt/thn", best_ev["agency_2026_name"][:28])
        c3.metric("Unit Peluang SKD ≥ 80%", f"{int((scored['p_lolos_skd_pct'] >= 80).sum()):,} unit", f"dari {len(scored):,} unit")
        c4.metric("Unit Peluang Akhir ≥ 50%", f"{int((scored['p_lolos_akhir_pct'] >= 50).sum()):,} unit", f"SKD {my_skd} / SKB {my_skb}")

    # Agency-level aggregation for clean Pareto scatter
    if len(scored) > 0:
        ag_sum = scored.groupby("agency_2026_name", as_index=False).agg(
            unit_count=("formasi_id", "count"),
            total_kursi=("jumlah_formasi", "sum"),
            median_rasio=("effective_ratio", "median"),
            est_thp_jt=("est_thp_s1_it_jt", "first"),
            best_p_skd=("p_lolos_skd_pct", "max"),
            median_p_akhir=("p_lolos_akhir_pct", "median"),
            best_p_akhir=("p_lolos_akhir_pct", "max"),
            best_ev=("ev_thp_tahunan_jt", "max"),
            avg_prodi=("n_prodi_diterima", "mean"),
        ).sort_values("best_ev", ascending=False)

        col_l, col_r = st.columns([3, 2])
        with col_l:
            fig_p = px.scatter(
                ag_sum,
                x="median_rasio",
                y="est_thp_jt",
                size="total_kursi",
                color="best_p_akhir",
                hover_name="agency_2026_name",
                hover_data={"unit_count": True, "total_kursi": True, "avg_prodi": ":.1f", "best_p_skd": ":.1f", "best_p_akhir": ":.1f", "best_ev": ":.1f"},
                color_continuous_scale="Viridis",
                log_x=True,
                labels={
                    "median_rasio": "Median Rasio Pelamar Efektif (skala log — makin kiri makin sepi)",
                    "est_thp_jt": "Estimasi THP Bulanan S-1 IT (Rp Juta)",
                    "best_p_akhir": "Peluang Lulus Terbaik (%)",
                },
                title="Peta Pareto Instansi CPNS 2026 (Kiri Atas = Gaji Tinggi & Pesaing Sedikit)",
            )
            fig_p.update_layout(height=460)
            st.plotly_chart(fig_p, use_container_width=True)

        with col_r:
            st.subheader("Ringkasan Instansi Terbaik")
            st.dataframe(
                ag_sum[["agency_2026_name", "est_thp_jt", "median_rasio", "best_p_skd", "best_p_akhir", "best_ev"]].rename(
                    columns={
                        "agency_2026_name": "Instansi 2026",
                        "est_thp_jt": "THP (Jt)",
                        "median_rasio": "Med Rasio",
                        "best_p_skd": "Max P(SKD)%",
                        "best_p_akhir": "Max P(Akhir)%",
                        "best_ev": "Best EV/Thn",
                    }
                ),
                use_container_width=True,
                height=420,
                hide_index=True,
            )

        st.subheader("Top 35 Unit Penempatan Referensi Terbaik (Sesuai Filter Profil Kamu)")
        sort_by = st.selectbox("Urutkan Berdasarkan", ["ev_thp_tahunan_jt", "p_lolos_akhir_pct", "p_lolos_skd_pct", "est_thp_s1_it_jt", "effective_ratio"], index=0)
        asc = sort_by == "effective_ratio"
        top_tbl = scored.sort_values(sort_by, ascending=asc).head(35)[[
            "agency_2026_name", "jabatan_nm", "lokasi_nm", "island_group", "jumlah_formasi",
            "n_prodi_diterima", "is_it_exclusive", "effective_ratio", "est_thp_s1_it_jt",
            "p_lolos_skd_pct", "p_lolos_akhir_pct", "ev_thp_tahunan_jt"
        ]].rename(columns={
            "agency_2026_name": "Instansi 2026",
            "jabatan_nm": "Jabatan",
            "lokasi_nm": "Unit / Lokasi",
            "island_group": "Wilayah",
            "jumlah_formasi": "Kuota",
            "n_prodi_diterima": "Jml Prodi",
            "is_it_exclusive": "IT Murni",
            "effective_ratio": "Rasio Efektif",
            "est_thp_s1_it_jt": "THP (Jt)",
            "p_lolos_skd_pct": "P(SKD)%",
            "p_lolos_akhir_pct": "P(Akhir)%",
            "ev_thp_tahunan_jt": "EV/Thn (Jt)",
        })
        st.dataframe(top_tbl, use_container_width=True, hide_index=True)

# ==============================================================================
# TAB 2: QUOTA BUCKET & SPLIT-LOCATION STRATEGY
# ==============================================================================
with tab2:
    st.subheader("Hukum Matematika Kuota (1 vs 2–5 vs 5–10 vs 10–20 vs 20–50) pada 3 Bracket Skor")
    sc_ratio = st.slider("Simulasi Rasio Pelamar per Kursi (R)", 8, 80, 30, 2)
    sc_mean = st.slider("Rata-Rata SKD Pesaing Instansi", 335, 375, 355, 5, help="Pemda ~336, Pusat Menengah ~350, Sultan (Kemenkeu/BPK) ~365.")

    skd_grid = [395, 405, 415, 425, 435, 445, 455, 470]
    k_grid = [1, 3, 7, 15, 35]
    k_labels = ["K=1", "K=3 (2-5)", "K=7 (5-10)", "K=15 (10-20)", "K=35 (20-50)"]

    z_skd = []
    for s in skd_grid:
        row_v = [round(100.0 * exact_prob_pass_skd_3x(s, k, sc_ratio, sc_mean), 1) for k in k_grid]
        z_skd.append(row_v)

    fig_hm = go.Figure(data=go.Heatmap(
        z=z_skd,
        x=k_labels,
        y=[f"SKD {s}" for s in skd_grid],
        text=[[f"{v:.1f}%" for v in r] for r in z_skd],
        texttemplate="%{text}",
        colorscale="RdYlGn",
        zmin=0,
        zmax=100,
    ))
    fig_hm.update_layout(
        title=f"Heatmap Probabilitas Lolos Top-3x SKD (Rasio={sc_ratio}x, Mean Pesaing={sc_mean})",
        height=430,
    )
    st.plotly_chart(fig_hm, use_container_width=True)

    # Empirical IT ratio by Quota Bucket & Island Group
    it_all = master[(master["is_umum"] == 1) & (master["accepts_strict_ti"] == 1) & (master["has_ms"] == 1)]
    c_a, c_b = st.columns(2)
    with c_a:
        q_order = ["1", "2-5", "6-10", "11-20", "21-50", ">50"]
        qb = it_all.groupby("quota_bucket", as_index=False).agg(
            units=("formasi_id", "count"),
            median_ratio=("rasio_persaingan", "median"),
            p75_ratio=("rasio_persaingan", lambda x: x.quantile(0.75)),
            zero_pct=("rasio_persaingan", lambda x: 100.0 * (x == 0).mean()),
        )
        qb["quota_bucket"] = pd.Categorical(qb["quota_bucket"], categories=q_order, ordered=True)
        qb = qb.sort_values("quota_bucket")
        fig_qb = px.bar(qb, x="quota_bucket", y=["median_ratio", "p75_ratio"], barmode="group",
                        title="Rasio Pelamar Riil S-1 IT per Ukuran Kuota (Nasional 2024)",
                        labels={"value": "Pelamar / Kursi", "quota_bucket": "Ukuran Kuota"})
        st.plotly_chart(fig_qb, use_container_width=True)

    with c_b:
        it_pusat = it_all[it_all["is_open_2026"] == 1]
        isl = it_pusat.groupby("island_group", as_index=False).agg(
            units=("formasi_id", "count"),
            kursi=("jumlah_formasi", "sum"),
            median_ratio=("rasio_persaingan", "median"),
            p75_ratio=("rasio_persaingan", lambda x: x.quantile(0.75)),
        ).sort_values("median_ratio", ascending=True)
        fig_isl = px.bar(isl, x="median_ratio", y="island_group", orientation="h", color="median_ratio",
                         color_continuous_scale="Tealrose", text="median_ratio",
                         title="Efek Wilayah Penempatan: Median Rasio S-1 IT (24 Instansi 2026)",
                         labels={"median_ratio": "Median Rasio Pelamar/Kursi", "island_group": "Wilayah"})
        fig_isl.update_traces(texttemplate="%{text:.1f}x", textposition="outside")
        st.plotly_chart(fig_isl, use_container_width=True)

# ==============================================================================
# TAB 3: REAL 2024 OFFICIAL PDF CUTOFFS (BPK, KEMENKES IT, MA, PEMKAB BOGOR)
# ==============================================================================
with tab3:
    st.subheader("Data Riil Hasil Integrasi SKD + SKB CPNS 2024 (Ekstraksi PDF Resmi BKN)")
    cols_s = st.columns(4)
    for col, key in zip(cols_s, ["BPK_ALL_2024", "BPK_IT_2024", "KEMENKES_IT_2024", "MA_2024"]):
        d = pdf_sum.get(key, {})
        if d.get("total_finalists", 0) > 0:
            col.metric(
                d["label"],
                f"Med SKD Lulus: {d['skd_lulus_median']}",
                f"Min Lulus: {d['skd_lulus_min']} | N={d['total_finalists']:,}",
            )
        else:
            col.metric(key, "0 baris", "—")

    ag_choice = st.multiselect(
        "Pilih Instansi untuk Inspeksi Nilai Riil 2024",
        options=sorted(cutoffs["agency_tag"].unique().tolist()),
        default=sorted(cutoffs["agency_tag"].unique().tolist()),
    )
    sub_cut = cutoffs[cutoffs["agency_tag"].isin(ag_choice)].copy()
    sub_cut["Status"] = sub_cut["lulus_akhir"].map({1: "LULUS (P/L)", 0: "GUGUR (P/TL)"})

    cl1, cl2 = st.columns(2)
    with cl1:
        fig_box = px.box(
            sub_cut,
            x="agency_tag",
            y="nilai_skd",
            color="Status",
            points="outliers",
            title="Distribusi Skor SKD Peserta LULUS vs GUGUR (Data Asli PDF 2024)",
            labels={"agency_tag": "Instansi", "nilai_skd": "Total Skor SKD (Max 550)"},
        )
        fig_box.add_hline(y=my_skd, line_dash="dash", line_color="blue", annotation_text=f"Skor TO Kamu ({my_skd})")
        st.plotly_chart(fig_box, use_container_width=True)

    with cl2:
        sc_df = sub_cut.dropna(subset=["nilai_skd", "nilai_skb_100"])
        if len(sc_df) > 2500:
            sc_df = sc_df.sample(2500, random_state=42)
        fig_sc = px.scatter(
            sc_df,
            x="nilai_skd",
            y="nilai_skb_100",
            color="Status",
            facet_col="agency_tag",
            opacity=0.55,
            title="Korelasi SKD vs SKB (Bobot 40% : 60%) — Posisi Skor Kamu",
            labels={"nilai_skd": "SKD", "nilai_skb_100": "SKB (Skala 100)"},
        )
        fig_sc.add_vline(x=my_skd, line_dash="dot", line_color="blue")
        fig_sc.add_hline(y=my_skb, line_dash="dot", line_color="blue")
        st.plotly_chart(fig_sc, use_container_width=True)

    st.subheader("Tabel Cutoff Nilai Terendah yang LOLOS PNS (BPK RI & Kemenkes Rumpun IT 2024)")
    pdf_only = cutoffs[cutoffs["agency_tag"].isin(["BPK RI", "Kemenkes RI"]) & (cutoffs["lulus_akhir"] == 1)]
    if not pdf_only.empty:
        unit_cut = pdf_only.groupby(["agency_tag", "jabatan", "lokasi", "jenis_formasi"], as_index=False).agg(
            jumlah_lulus=("no_peserta", "count"),
            min_skd_lulus=("nilai_skd", "min"),
            med_skd_lulus=("nilai_skd", "median"),
            max_skd_lulus=("nilai_skd", "max"),
            min_skb_lulus=("nilai_skb_100", "min"),
            min_na_lulus=("nilai_akhir", "min"),
        ).sort_values(["agency_tag", "min_skd_lulus"], ascending=[True, False])
        st.dataframe(unit_cut, use_container_width=True, hide_index=True, height=340)

    st.subheader("Distribusi Skor SKD Seluruh Peserta Hadir (Pemkab Bogor 2024 — 6.980 Peserta)")
    pres_b = bogor_p[bogor_p["is_present"] == 1]
    pct_rank = 100.0 * (pres_b["total"] >= my_skd).mean()
    st.info(f"Pada distribusi riil 6.980 peserta hadir Pemkab Bogor 2024, skor **SKD {my_skd}** berada di **Top {pct_rank:.2f}%** peserta.")
    fig_hist = px.histogram(pres_b, x="total", color=pres_b["passed_skb_3x"].map({1: "Lolos SKB (P/L)", 0: "Tidak Lolos SKB"}),
                            nbins=45, barmode="overlay", title="Histogram Skor SKD Riil 6.980 Peserta")
    fig_hist.add_vline(x=my_skd, line_dash="dash", line_color="red", annotation_text=f"SKD Kamu ({my_skd})")
    st.plotly_chart(fig_hist, use_container_width=True)

# ==============================================================================
# TAB 4: ML BENCHMARK, SHAP EXPLAINABILITY & CLUSTERING
# ==============================================================================
with tab4:
    st.subheader("Evaluasi Model Prediksi Rasio Pelamar (5-Fold Cross-Validation pada 52.316 Formasi)")
    c_m1, c_m2 = st.columns(2)
    with c_m1:
        st.markdown("**1. Known-Agency CV (5-Fold StratifiedKFold — Prediksi Unit Baru di Instansi 2024)**")
        st.dataframe(pd.DataFrame(bench["cv_known_agency_stratified"]).T, use_container_width=True)
    with c_m2:
        st.markdown("**2. Unseen-Agency CV (5-Fold GroupKFold — Prediksi Instansi Baru seperti BGN)**")
        st.dataframe(pd.DataFrame(bench["cv_unseen_agency_groupkfold"]).T, use_container_width=True)
        gem_m = bench["hidden_gem_classifier_cv"]
        st.success(f"Hidden-Gem Binary Classifier (Rasio ≤ 10x): **ROC-AUC = {gem_m['roc_auc']}** | **PR-AUC = {gem_m['pr_auc']}**")

    col_sh, col_cl = st.columns(2)
    with col_sh:
        top_sh = shap_df.head(15).sort_values("mean_abs_shap", ascending=True)
        fig_sh = px.bar(
            top_sh,
            x="mean_abs_shap",
            y="feature",
            color="impact_direction",
            orientation="h",
            title="Top 15 SHAP Drivers: Faktor Paling Memengaruhi Rasio Pelamar",
            labels={"mean_abs_shap": "Mean |SHAP Value| (skala log rasio)", "feature": "Fitur"},
        )
        fig_sh.update_layout(height=470)
        st.plotly_chart(fig_sh, use_container_width=True)

    with col_cl:
        fig_cl = px.scatter(
            clusters,
            x="weighted_rasio",
            y="est_thp_jt",
            color="cluster_label",
            size="total_kursi",
            symbol=clusters["requires_toefl"].map({0: "Tanpa TOEFL", 1: "Wajib TOEFL"}),
            hover_name="agency_2026_name",
            log_x=True,
            title="Klaster 4 Kuadran Instansi CPNS 2026 (K-Means + Status TOEFL)",
            labels={"weighted_rasio": "Rasio Tertimbang 2024 (log)", "est_thp_jt": "Estimasi THP (Rp Juta)"},
        )
        fig_cl.update_layout(height=470)
        st.plotly_chart(fig_cl, use_container_width=True)

# ==============================================================================
# TAB 5: LIVE SIMULATOR FOR BRAND-NEW CPNS 2026 FORMATIONS
# ==============================================================================
with tab5:
    st.subheader("🧪 Simulator Live: Masukkan Detail Formasi CPNS 2026 yang Kamu Lihat di SSCASN")
    st.caption("Model **CatBoost Champion + LightGBM Quantile (P50 & P90) + Monte Carlo** akan memprediksi rasio pesaing dan peluang lolosmu secara real-time.")

    pred_engine = load_predictor()
    agency_options = sorted(master[master["is_open_2026"] == 1]["ins_nm"].unique().tolist()) + ["Badan Gizi Nasional (Instansi Baru 2026)"]

    with st.form("sim_2026_form"):
        fc1, fc2, fc3 = st.columns(3)
        sel_ag = fc1.selectbox("Instansi Tujuan (CPNS 2026)", agency_options, index=agency_options.index("Kementerian Keuangan") if "Kementerian Keuangan" in agency_options else 0)
        in_quota = fc1.number_input("Jumlah Kuota Unit Ini (K)", min_value=1, max_value=500, value=10)
        in_n_prodi = fc1.number_input("Jumlah Prodi yang Diterima di Formasi Ini", min_value=1, max_value=60, value=5, help="Cek di SSCASN! Makin sedikit prodi (mis. 4–6 prodi IT), makin sehat rasionya.")

        in_island = fc2.selectbox("Wilayah Penempatan", ["Pusat/DKI", "Jawa (Non-DKI)", "Sumatra", "Kalimantan", "Sulawesi", "Bali-Nusra", "Maluku-Papua", "Nasional/Lainnya"], index=0)
        in_gaji_max = fc2.number_input("Gaji Maksimal / Estimasi THP (Rp Juta)", min_value=4.0, max_value=30.0, value=14.0, step=0.5)
        in_job_type = fc2.selectbox("Tipe Jabatan", ["Pranata Komputer", "Penata Kelola Sistem & TI", "Sandiman / Siber", "Auditor / Analis / Penelaah (Campur Jurusan)"])

        in_upt = fc3.checkbox("Unit Pelaksana Teknis (UPT / Balai / Kanwil / RS)", value=False)
        in_ekon = fc3.checkbox("Menerima Jurusan Ekonomi / Akuntansi / Hukum / Manajemen?", value=False)
        in_phys = fc3.checkbox("Ada Tes Fisik / Kesamaptaan?", value=(sel_ag in ["Kementerian Keuangan", "Badan Intelijen Negara"]))

        submitted = st.form_submit_button("🚀 Prediksi Rasio & Simulasikan Peluang Lolos")

    if submitted:
        is_new_ag = sel_ag == "Badan Gizi Nasional (Instansi Baru 2026)"
        ag_ref = "UNKNOWN" if is_new_ag else sel_ag
        ag_sub = master[master["ins_nm"] == sel_ag]
        tot_k = int(ag_sub["total_kursi_instansi"].iloc[0]) if len(ag_sub) else 500
        tot_u = int(ag_sub["total_unit_instansi"].iloc[0]) if len(ag_sub) else 25
        ag_type = "Kementerian" if "Kementerian" in sel_ag else "Lembaga/Badan"
        is_it_excl = 1 if (not in_ekon and in_n_prodi <= 10 and in_job_type != "Auditor / Analis / Penelaah (Campur Jurusan)") else 0
        q_b = "1" if in_quota <= 1 else ("2-5" if in_quota <= 5 else ("6-10" if in_quota <= 10 else ("11-20" if in_quota <= 20 else ("21-50" if in_quota <= 50 else ">50"))))

        row_in = {
            "ins_nm": ag_ref,
            "agency_type": ag_type,
            "quota_bucket": q_b,
            "island_group": in_island,
            "formasi_nm": "UMUM",
            "jumlah_formasi": int(in_quota),
            "log_formasi": float(np.log1p(in_quota)),
            "n_prodi_diterima": int(in_n_prodi),
            "it_major_share": 1.0 if is_it_excl else max(0.1, 3.0 / max(in_n_prodi, 3)),
            "is_it_exclusive": is_it_excl,
            "has_ekonomi_or_hukum": int(in_ekon),
            "gaji_max_jt": float(in_gaji_max),
            "gaji_mid": float(in_gaji_max * 0.78 * 1e6),
            "gaji_spread": float(in_gaji_max * 0.40 * 1e6),
            "total_kursi_instansi": tot_k,
            "total_unit_instansi": tot_u,
            "proporsi_unit_vs_instansi": float(in_quota / max(tot_k, in_quota)),
            "is_pusat": 1,
            "is_pusat_jakarta": int(in_island == "Pusat/DKI"),
            "is_luar_jawa": int(in_island not in ["Pusat/DKI", "Jawa (Non-DKI)", "Nasional/Lainnya"]),
            "is_upt_balai": int(in_upt),
            "location_depth": 3 if in_upt else 2,
            "is_fungsional_prankom": int(in_job_type == "Pranata Komputer"),
            "is_penata_kelola_ti": int(in_job_type == "Penata Kelola Sistem & TI"),
            "is_sandiman_siber": int(in_job_type == "Sandiman / Siber"),
            "is_auditor_analis": int(in_job_type == "Auditor / Analis / Penelaah (Campur Jurusan)"),
            "is_dosen_guru_nakes": 0,
            "requires_toefl_2026": int(sel_ag in ["Kejaksaan Agung", "Mahkamah Agung RI", "Kementerian Luar Negeri"]),
            "max_age_s1_2026": 28 if sel_ag == "Kementerian Keuangan" else 35,
            "has_physical_skb_2026": int(in_phys),
        }

        res = pred_engine.predict(row_in)
        comp_mu = agency_competitor_mean_skd(in_gaji_max, 1)
        r_eff_p50 = max(1.0, res["pred_rasio_catboost"] * ratio_mult)
        r_eff_p90 = max(1.0, res["pred_rasio_p90"] * ratio_mult)

        p_skd_50, p_fin_50 = simulate_final_pass_prob(my_skd, my_skb, int(in_quota), r_eff_p50, comp_mu, n_sims=2000)
        p_skd_90, p_fin_90 = simulate_final_pass_prob(my_skd, my_skb, int(in_quota), r_eff_p90, comp_mu, n_sims=2000)

        m1, m2, m3, m4 = st.columns(4)
        m1.metric("Prediksi Rasio (CatBoost × Faktor)", f"{r_eff_p50:.1f}x", f"Skenario P90: {r_eff_p90:.1f}x")
        m2.metric("Peluang Hidden Gem (≤10x)", f"{res['pred_gem_prob_pct']:.1f}%", "Classifier CatBoost")
        m3.metric("Peluang Lolos SKD (Top 3K)", f"{100*p_skd_50:.1f}%", f"P90 terburuk: {100*p_skd_90:.1f}%")
        m4.metric("Peluang LULUS AKHIR (40/60)", f"{100*p_fin_50:.1f}%", f"EV: Rp {p_fin_50 * in_gaji_max * 13:.1f} jt/thn")

        # Sensitivity curve across SKD 380..490 for this custom formation
        curve_skd = list(range(380, 495, 5))
        curve_p_skd = [100 * exact_prob_pass_skd_3x(s, int(in_quota), r_eff_p50, comp_mu) for s in curve_skd]
        curve_p_fin = [100 * simulate_final_pass_prob(s, my_skb, int(in_quota), r_eff_p50, comp_mu, n_sims=600)[1] for s in curve_skd]
        fig_cv = go.Figure()
        fig_cv.add_trace(go.Scatter(x=curve_skd, y=curve_p_skd, mode="lines+markers", name="Peluang Lolos SKD (Top 3K)"))
        fig_cv.add_trace(go.Scatter(x=curve_skd, y=curve_p_fin, mode="lines+markers", name=f"Peluang Lulus Akhir (SKB={my_skb})"))
        fig_cv.add_vline(x=my_skd, line_dash="dash", line_color="red", annotation_text=f"Skor Kamu ({my_skd})")
        fig_cv.update_layout(title="Kurva Sensitivitas Peluang Lolos vs Target Skor SKD untuk Formasi Ini", xaxis_title="Skor SKD", yaxis_title="Probabilitas (%)", height=380)
        st.plotly_chart(fig_cv, use_container_width=True)
