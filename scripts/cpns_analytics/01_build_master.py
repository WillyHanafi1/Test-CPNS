"""
Phase 1: Data Engineering & Master Table Construction
Builds clean, deduplicated Parquet datasets from the 4 CPNS 2024 CSV files.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "data" / "cpns_2024" / "processed"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def resolve_input(filename: str) -> Path:
    for candidate in [ROOT / "data" / "cpns_2024" / "raw" / filename, ROOT / "data" / "cpns_2024" / filename, ROOT / filename]:
        if candidate.exists():
            return candidate
    raise FileNotFoundError(f"Could not find {filename} in data/cpns_2024/raw or root")


# 2026 CPNS Central Agency Official Metadata (Surat Kepala BKN 7758/2026)
AGENCY_2026_META = {
    "Kementerian Keuangan": {
        "name_2026": "Kementerian Keuangan (Kemenkeu)",
        "requires_toefl": False,
        "max_age_s1": 28,
        "has_physical_skb": True,
        "est_thp_jt": 14.0,
        "quota_2026_total": 1915,
    },
    "Badan Pemeriksa Keuangan": {
        "name_2026": "Badan Pemeriksa Keuangan (BPK)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 15.5,
        "quota_2026_total": 952,
    },
    "Badan Pengawasan Keuangan dan Pembangunan": {
        "name_2026": "BPKP",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 11.0,
        "quota_2026_total": 2007,
    },
    "Kejaksaan Agung": {
        "name_2026": "Kejaksaan Agung",
        "requires_toefl": True,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 10.0,
        "quota_2026_total": 0,
    },
    "Mahkamah Agung RI": {
        "name_2026": "Mahkamah Agung (MA)",
        "requires_toefl": True,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 9.5,
        "quota_2026_total": 0,
    },
    "Kementerian Luar Negeri": {
        "name_2026": "Kementerian Luar Negeri (Kemenlu)",
        "requires_toefl": True,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 9.0,
        "quota_2026_total": 0,
    },
    "Kementerian Hukum dan Hak Asasi Manusia": {
        "name_2026": "Kemenkum / Kemenimipas / Kemenham",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 8.4,
        "quota_2026_total": 0,
    },
    "Kementerian Koperasi dan Usaha Kecil dan Menengah": {
        "name_2026": "Kementerian Koperasi (Kemenkop)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 8.5,
        "quota_2026_total": 0,
    },
    "Badan Siber dan Sandi Negara": {
        "name_2026": "Badan Siber & Sandi Negara (BSSN)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 8.2,
        "quota_2026_total": 200,
    },
    "Badan Intelijen Negara": {
        "name_2026": "Badan Intelijen Negara (BIN)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": True,
        "est_thp_jt": 8.5,
        "quota_2026_total": 300,
    },
    "Badan Kependudukan dan Keluarga Berencana Nasional": {
        "name_2026": "Kemendukbangga / BKKBN",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 8.0,
        "quota_2026_total": 0,
    },
    "Kementerian Lingkungan Hidup dan Kehutanan": {
        "name_2026": "Kementerian Kehutanan (Kemenhut)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.8,
        "quota_2026_total": 70000,
    },
    "Kementerian Pendidikan, Kebudayaan, Riset dan Teknologi": {
        "name_2026": "Kemendiktisaintek / Kemendikdasmen",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.8,
        "quota_2026_total": 0,
    },
    "Kementerian Kesehatan": {
        "name_2026": "Kementerian Kesehatan (Kemenkes)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.8,
        "quota_2026_total": 0,
    },
    "Kementerian Pertanian": {
        "name_2026": "Kementerian Pertanian (Kementan)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.8,
        "quota_2026_total": 0,
    },
    "Kementerian Kelautan dan Perikanan": {
        "name_2026": "Kementerian Kelautan & Perikanan (KKP)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.8,
        "quota_2026_total": 0,
    },
    "Badan Pusat Statistik": {
        "name_2026": "Badan Pusat Statistik (BPS)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.2,
        "quota_2026_total": 0,
    },
    "Kementerian Pemuda dan Olahraga": {
        "name_2026": "Kementerian Pemuda & Olahraga (Kemenpora)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 7.0,
        "quota_2026_total": 0,
    },
    "Kementerian Agama": {
        "name_2026": "Kementerian Agama (Kemenag)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": False,
        "est_thp_jt": 6.8,
        "quota_2026_total": 0,
    },
    "Kepolisian Negara Republik Indonesia": {
        "name_2026": "Polri (PNS)",
        "requires_toefl": False,
        "max_age_s1": 35,
        "has_physical_skb": True,
        "est_thp_jt": 6.5,
        "quota_2026_total": 0,
    },
}


def quota_bucket(n: int) -> str:
    if n <= 1:
        return "1"
    if n <= 5:
        return "2-5"
    if n <= 10:
        return "6-10"
    if n <= 20:
        return "11-20"
    if n <= 50:
        return "21-50"
    return ">50"


def classify_agency_type(name: str) -> str:
    n = (name or "").upper()
    if n.startswith("PEMERINTAH PROV"):
        return "Pemprov"
    if n.startswith("PEMERINTAH KAB"):
        return "Pemkab"
    if n.startswith("PEMERINTAH KOTA"):
        return "Pemkot"
    if "KEMENTERIAN" in n:
        return "Kementerian"
    return "Lembaga/Badan"


def classify_island(agency: str, location: str) -> str:
    txt = f"{agency} {location}".upper()
    if any(k in txt for k in ["PAPUA", "MALUKU", "AMBON", "TERNATE", "JAYAPURA", "SORONG", "MANOKWARI", "MERAUKE", "TIMIKA"]):
        return "Maluku-Papua"
    if any(k in txt for k in ["BALI", "NUSA TENGGARA", "NTB", "NTT", "MATARAM", "KUPANG", "DENPASAR", "LOMBOK", "BIMA", "BADUNG", "FLORES", "SUMBA"]):
        return "Bali-Nusra"
    if any(k in txt for k in ["SULAWESI", "MAKASSAR", "MANADO", "PALU", "KENDARI", "GORONTALO", "MAMUJU", "MINAHASA", "GOWA", "BONE"]):
        return "Sulawesi"
    if any(k in txt for k in ["KALIMANTAN", "BANJARMASIN", "BALIKPAPAN", "SAMARINDA", "PONTIANAK", "PALANGKA", "TARAKAN", "KUTAI", "BONTANG", "NUSANTARA", "IKN"]):
        return "Kalimantan"
    if any(k in txt for k in ["SUMATERA", "SUMATRA", "ACEH", "MEDAN", "PADANG", "PEKANBARU", "RIAU", "JAMBI", "PALEMBANG", "BENGKULU", "LAMPUNG", "BANGKA", "BELITUNG", "BATAM", "NIAS"]):
        return "Sumatra"
    if any(k in txt for k in ["JAWA BARAT", "JAWA TENGAH", "JAWA TIMUR", "BANTEN", "YOGYAKARTA", "BANDUNG", "SURABAYA", "SEMARANG", "BOGOR", "BEKASI", "TANGERANG", "DEPOK", "MALANG", "SOLO", "SURAKARTA", "CIREBON", "GARUT", "KARAWANG", "SIDOARJO", "KEDIRI", "PURWAKARTA", "SLEMAN"]):
        return "Jawa (Non-DKI)"
    if any(k in txt for k in ["JAKARTA", "DKI", "DIREKTORAT JENDERAL", "SEKRETARIAT JENDERAL", "SEKRETARIAT UTAMA", "INSPEKTORAT JENDERAL", "DEPUTI BIDANG", "BIRO ", "PUSAT DATA", "KEMENTERIAN KEUANGAN (KEMENKEU)"]):
        return "Pusat/DKI"
    return "Nasional/Lainnya"


def build_master_formations() -> tuple[pd.DataFrame, dict]:
    print("[1/3] Processing nationwide SSCASN 2024 CSVs via DuckDB...")
    f_all = resolve_input("sscasn_formasi_cpns_2024.csv")
    f_sarj = resolve_input("data_formasi_sarjana_sscasn.csv")

    con = duckdb.connect()
    # Aggregate majors per formation_id from full SSCASN CSV (198 MB -> <2 seconds in DuckDB!)
    full_agg = con.execute(f"""
        WITH raw AS (
            SELECT
                formation_id,
                UPPER(COALESCE(education_major, '')) AS major_u,
                UPPER(COALESCE(education_level, '')) AS level_u,
                agency,
                fomation_category AS category,
                position,
                location,
                TRY_CAST(num_of_formation AS INTEGER) AS num_of_formation_full,
                TRY_CAST(minimum_salary_idr AS DOUBLE) AS smin_full,
                TRY_CAST(maximum_salary_idr AS DOUBLE) AS smax_full
            FROM read_csv_auto('{f_all.as_posix()}', ignore_errors=true)
        )
        SELECT
            formation_id,
            ANY_VALUE(agency) AS agency_full,
            ANY_VALUE(category) AS category_full,
            ANY_VALUE(position) AS position_full,
            ANY_VALUE(location) AS location_full,
            MAX(num_of_formation_full) AS num_of_formation_full,
            MAX(smin_full) AS smin_full,
            MAX(smax_full) AS smax_full,
            COUNT(DISTINCT major_u) AS n_prodi_diterima,
            STRING_AGG(DISTINCT major_u, ' | ' ORDER BY major_u) AS majors_all,
            MAX(CASE WHEN major_u LIKE '%TEKNIK INFORMATIKA%' OR major_u LIKE '%ILMU KOMPUTER%' OR major_u LIKE '%S-1 INFORMATIKA%' THEN 1 ELSE 0 END) AS accepts_strict_ti,
            MAX(CASE WHEN major_u LIKE '%INFORMATIKA%' OR major_u LIKE '%ILMU KOMPUTER%' OR major_u LIKE '%SISTEM INFORMASI%' OR major_u LIKE '%TEKNOLOGI INFORMASI%' OR major_u LIKE '%TEKNIK KOMPUTER%' OR major_u LIKE '%REKAYASA PERANGKAT LUNAK%' OR major_u LIKE '%ILMU DATA%' OR major_u LIKE '%SAINS DATA%' THEN 1 ELSE 0 END) AS accepts_s1_it,
            SUM(DISTINCT CASE WHEN major_u LIKE '%INFORMATIKA%' OR major_u LIKE '%KOMPUTER%' OR major_u LIKE '%SISTEM INFORMASI%' OR major_u LIKE '%TEKNOLOGI INFORMASI%' OR major_u LIKE '%PERANGKAT LUNAK%' OR major_u LIKE '%DATA%' OR major_u LIKE '%STATISTIK%' OR major_u LIKE '%MATEMATIKA%' OR major_u LIKE '%ELEKTRO%' OR major_u LIKE '%TELEKOMUNIKASI%' OR major_u LIKE '%SIBER%' THEN 1 ELSE 0 END) AS has_it_major_flag,
            COUNT(DISTINCT CASE WHEN major_u LIKE '%INFORMATIKA%' OR major_u LIKE '%KOMPUTER%' OR major_u LIKE '%SISTEM INFORMASI%' OR major_u LIKE '%TEKNOLOGI INFORMASI%' OR major_u LIKE '%PERANGKAT LUNAK%' OR major_u LIKE '%DATA%' OR major_u LIKE '%SIBER%' THEN major_u END) AS n_it_majors,
            MAX(CASE WHEN major_u LIKE '%AKUNTANSI%' OR major_u LIKE '%MANAJEMEN%' OR major_u LIKE '%EKONOMI%' OR major_u LIKE '%HUKUM%' OR major_u LIKE '%ADMINISTRASI%' THEN 1 ELSE 0 END) AS has_ekonomi_or_hukum
        FROM raw
        GROUP BY formation_id
    """).df()

    # Deduplicate Sarjana CSV with jumlah_ms
    sarj_raw_count = con.execute(f"SELECT COUNT(*) FROM read_csv_auto('{f_sarj.as_posix()}', ignore_errors=true)").fetchone()[0]
    sarj_dedup = con.execute(f"""
        SELECT
            formasi_id,
            ANY_VALUE(ins_nm) AS ins_nm,
            ANY_VALUE(jp_nama) AS jp_nama,
            ANY_VALUE(formasi_nm) AS formasi_nm,
            ANY_VALUE(jabatan_nm) AS jabatan_nm,
            ANY_VALUE(lokasi_nm) AS lokasi_nm,
            MAX(TRY_CAST(jumlah_formasi AS INTEGER)) AS jumlah_formasi,
            MAX(TRY_CAST(disable AS INTEGER)) AS allow_disability,
            MAX(TRY_CAST(gaji_min AS DOUBLE)) AS gaji_min,
            MAX(TRY_CAST(gaji_max AS DOUBLE)) AS gaji_max,
            MAX(TRY_CAST(jumlah_ms AS DOUBLE)) AS jumlah_ms
        FROM read_csv_auto('{f_sarj.as_posix()}', ignore_errors=true)
        GROUP BY formasi_id
    """).df()
    con.close()

    # Merge on formasi_id == formation_id
    df = sarj_dedup.merge(full_agg, left_on="formasi_id", right_on="formation_id", how="left")

    # Fill missing major flags for unmatched rows (~5%) via position name heuristic
    pos_u = df["jabatan_nm"].fillna("").str.upper()
    df["n_prodi_diterima"] = df["n_prodi_diterima"].fillna(0).astype(int)
    df["n_it_majors"] = df["n_it_majors"].fillna(0).astype(int)
    df["accepts_strict_ti"] = df["accepts_strict_ti"].fillna(0).astype(int)
    df["accepts_s1_it"] = df["accepts_s1_it"].fillna(0).astype(int)
    df["has_ekonomi_or_hukum"] = df["has_ekonomi_or_hukum"].fillna(0).astype(int)

    # Pure IT exclusivity feature
    df["it_major_share"] = np.where(df["n_prodi_diterima"] > 0, df["n_it_majors"] / df["n_prodi_diterima"], 0.0)
    df["is_it_exclusive"] = ((df["accepts_s1_it"] == 1) & (df["it_major_share"] >= 0.65) & (df["has_ekonomi_or_hukum"] == 0)).astype(int)

    # Core numeric & target features
    df = df[df["jumlah_formasi"].notna() & (df["jumlah_formasi"] > 0)].copy()
    df["jumlah_formasi"] = df["jumlah_formasi"].astype(int)
    df["log_formasi"] = np.log1p(df["jumlah_formasi"])
    df["quota_bucket"] = df["jumlah_formasi"].apply(quota_bucket)
    df["has_ms"] = df["jumlah_ms"].notna().astype(int)
    df["rasio_persaingan"] = np.where(df["jumlah_ms"].notna(), df["jumlah_ms"] / df["jumlah_formasi"], np.nan)
    df["log_rasio"] = np.where(df["rasio_persaingan"].notna(), np.log1p(df["rasio_persaingan"]), np.nan)

    # Salary cleanup (treat obviously broken values < 1M or > 100M as NaN for median calc)
    for col in ["gaji_min", "gaji_max"]:
        df.loc[(df[col] < 1_000_000) | (df[col] > 100_000_000), col] = np.nan
    df["gaji_mid"] = (df["gaji_min"].fillna(df["gaji_max"]) + df["gaji_max"].fillna(df["gaji_min"])) / 2.0
    df["gaji_spread"] = (df["gaji_max"] - df["gaji_min"]).clip(lower=0)
    df["gaji_max_jt"] = df["gaji_max"] / 1e6

    # Agency & location features
    df["agency_type"] = df["ins_nm"].apply(classify_agency_type)
    df["is_pusat"] = df["agency_type"].isin(["Kementerian", "Lembaga/Badan"]).astype(int)
    ag_totals = df.groupby("ins_nm").agg(
        total_kursi_instansi=("jumlah_formasi", "sum"),
        total_unit_instansi=("formasi_id", "count"),
    )
    df = df.merge(ag_totals, on="ins_nm", how="left")
    df["proporsi_unit_vs_instansi"] = df["jumlah_formasi"] / df["total_kursi_instansi"].clip(lower=1)
    df["island_group"] = [classify_island(a, l) for a, l in zip(df["ins_nm"].fillna(""), df["lokasi_nm"].fillna(""))]
    df["is_pusat_jakarta"] = (df["island_group"] == "Pusat/DKI").astype(int)
    df["is_luar_jawa"] = (~df["island_group"].isin(["Pusat/DKI", "Jawa (Non-DKI)", "Nasional/Lainnya"])).astype(int)
    loc_u = df["lokasi_nm"].fillna("").str.upper()
    df["is_upt_balai"] = loc_u.str.contains(r"BALAI|UPT|KANTOR WILAYAH|KANWIL|PERWAKILAN|STASIUN|LOKA|POLITEKNIK|UNIVERSITAS|RSUP|RUMAH SAKIT", regex=True).astype(int)
    df["location_depth"] = df["lokasi_nm"].fillna("").str.count(r"\|") + 1

    # Position NLP flags
    df["is_fungsional_prankom"] = pos_u.str.contains("PRANATA KOMPUTER").astype(int)
    df["is_penata_kelola_ti"] = pos_u.str.contains("SISTEM DAN TEKNOLOGI INFORMASI|TEKNOLOGI INFORMASI").astype(int)
    df["is_sandiman_siber"] = pos_u.str.contains("SANDIMAN|SIBER|PERSANDIAN").astype(int)
    df["is_auditor_analis"] = pos_u.str.contains("AUDITOR|ANALIS KEBIJAKAN|FASILITATOR|PENELAAH").astype(int)
    df["is_dosen_guru_nakes"] = pos_u.str.contains("DOSEN|GURU|DOKTER|PERAWAT|BIDAN|APOTEKER").astype(int)
    df["is_umum"] = (df["formasi_nm"].fillna("").str.upper() == "UMUM").astype(int)

    # CPNS 2026 Agency Metadata Mapping
    df["is_open_2026"] = df["ins_nm"].isin(AGENCY_2026_META.keys()).astype(int)
    df["agency_2026_name"] = df["ins_nm"].map(lambda x: AGENCY_2026_META[x]["name_2026"] if x in AGENCY_2026_META else x)
    df["requires_toefl_2026"] = df["ins_nm"].map(lambda x: int(AGENCY_2026_META[x]["requires_toefl"]) if x in AGENCY_2026_META else 0)
    df["max_age_s1_2026"] = df["ins_nm"].map(lambda x: AGENCY_2026_META[x]["max_age_s1"] if x in AGENCY_2026_META else 35)
    df["has_physical_skb_2026"] = df["ins_nm"].map(lambda x: int(AGENCY_2026_META[x]["has_physical_skb"]) if x in AGENCY_2026_META else 0)
    df["est_thp_s1_it_jt"] = df["ins_nm"].map(lambda x: AGENCY_2026_META[x]["est_thp_jt"] if x in AGENCY_2026_META else np.nan)
    df["est_thp_s1_it_jt"] = df["est_thp_s1_it_jt"].fillna(df["gaji_max_jt"])

    # Keep majors_sample compact for parquet readability
    df["majors_sample"] = df["majors_all"].fillna("").apply(lambda s: " | ".join(s.split(" | ")[:5]))
    df = df.drop(columns=["formation_id", "agency_full", "category_full", "position_full", "location_full", "num_of_formation_full", "smin_full", "smax_full", "majors_all", "has_it_major_flag"], errors="ignore")

    out_path = OUT_DIR / "master_formasi_2024.parquet"
    df.to_parquet(out_path, index=False)

    audit = {
        "sarjana_raw_rows": int(sarj_raw_count),
        "sarjana_unique_formations": int(len(df)),
        "dedup_inflation_factor": round(sarj_raw_count / max(len(df), 1), 2),
        "unique_agencies": int(df["ins_nm"].nunique()),
        "rows_with_jumlah_ms": int(df["has_ms"].sum()),
        "pct_with_jumlah_ms": round(100.0 * df["has_ms"].mean(), 2),
        "matched_majors_from_full_csv": int((df["n_prodi_diterima"] > 0).sum()),
        "umum_s1_it_units": int(((df["is_umum"] == 1) & (df["accepts_strict_ti"] == 1)).sum()),
        "umum_s1_it_seats": int(df.loc[(df["is_umum"] == 1) & (df["accepts_strict_ti"] == 1), "jumlah_formasi"].sum()),
        "open_2026_s1_it_units": int(((df["is_umum"] == 1) & (df["accepts_strict_ti"] == 1) & (df["is_open_2026"] == 1)).sum()),
        "open_2026_s1_it_seats": int(df.loc[(df["is_umum"] == 1) & (df["accepts_strict_ti"] == 1) & (df["is_open_2026"] == 1), "jumlah_formasi"].sum()),
    }
    print(f"  Saved {out_path} ({len(df):,} unique formations)")
    return df, audit


def build_skd_bogor() -> tuple[pd.DataFrame, pd.DataFrame, dict]:
    print("[2/3] Cleaning Pemkab Bogor 2024 SKD participant scores...")
    f_bogor = resolve_input("cpns_2024_skd_pemkab_bogor.csv")
    df = pd.read_csv(f_bogor, encoding="utf-8-sig")
    for col in ["twk", "tiu", "tkp", "total"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)
    df["keterangan"] = df["keterangan"].fillna("").str.strip()
    df["is_present"] = ((df["keterangan"] != "TH") & (df["total"] > 0)).astype(int)
    df["passed_pg"] = df["keterangan"].isin(["P", "P/L"]).astype(int)
    df["passed_skb_3x"] = (df["keterangan"] == "P/L").astype(int)
    df["is_umum"] = df["jenis_formasi"].fillna("").str.upper().str.contains("UMUM").astype(int)

    def parse_quota(s: str) -> int:
        m = re.search(r"(\d+)\s*$", str(s).strip())
        return int(m.group(1)) if m else 0

    df["quota"] = df["jenis_formasi"].apply(parse_quota)
    df["quota_bucket"] = df["quota"].apply(lambda q: quota_bucket(q) if q > 0 else "0")

    # Unit-level summary (UMUM)
    umum = df[(df["is_umum"] == 1) & (df["quota"] > 0)]
    units = []
    for (jab, lok, jf), g in umum.groupby(["jabatan_formasi", "lokasi_formasi", "jenis_formasi"]):
        q = int(g["quota"].iloc[0])
        pres = g[g["is_present"] == 1]
        pl = g[g["passed_skb_3x"] == 1]
        units.append({
            "jabatan": str(jab).strip(),
            "lokasi": str(lok).strip(),
            "quota": q,
            "quota_bucket": quota_bucket(q),
            "n_hadir": int(len(pres)),
            "ratio_hadir": len(pres) / q,
            "n_pass_pg": int(g["passed_pg"].sum()),
            "n_pl": int(len(pl)),
            "filled_3x": int(len(pl) >= 3 * q),
            "cutoff_3x": int(pl["total"].min()) if len(pl) > 0 else np.nan,
            "max_skd": int(pres["total"].max()) if len(pres) > 0 else np.nan,
            "mean_skd": float(pres["total"].mean()) if len(pres) > 0 else np.nan,
        })
    df_units = pd.DataFrame(units)

    df.to_parquet(OUT_DIR / "skd_bogor_clean.parquet", index=False)
    df_units.to_parquet(OUT_DIR / "skd_bogor_units.parquet", index=False)

    pres_all = df[df["is_present"] == 1]
    stats = {
        "total_rows": int(len(df)),
        "total_present": int(len(pres_all)),
        "pass_pg_rate_pct": round(100.0 * pres_all["passed_pg"].mean(), 2),
        "mean_skd": round(float(pres_all["total"].mean()), 2),
        "median_skd": float(pres_all["total"].median()),
        "std_skd": round(float(pres_all["total"].std()), 2),
        "pct_ge_390": round(100.0 * (pres_all["total"] >= 390).mean(), 2),
        "pct_ge_420": round(100.0 * (pres_all["total"] >= 420).mean(), 2),
        "pct_ge_450": round(100.0 * (pres_all["total"] >= 450).mean(), 2),
        "umum_units": int(len(df_units)),
    }
    print(f"  Saved skd_bogor_clean.parquet ({len(df):,} rows) & skd_bogor_units.parquet ({len(df_units):,} units)")
    return df, df_units, stats


def build_hasil_akhir_ma() -> tuple[pd.DataFrame, dict]:
    print("[3/3] Cleaning Mahkamah Agung 2024 SKD+SKB final results...")
    f_ma = resolve_input("cpns_2024_hasil_akhir_ma.csv")
    df = pd.read_csv(f_ma, encoding="utf-8-sig")
    for col in ["ipk", "twk", "tiu", "tkp", "nilai_skd", "nilai_skb", "nilai_akhir", "province_rank", "kuota_provinsi"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["nilai_skd", "nilai_skb", "province_rank", "kuota_provinsi"]).copy()
    df["kuota_provinsi"] = df["kuota_provinsi"].astype(int)
    df["province_rank"] = df["province_rank"].astype(int)
    df["won_final"] = (df["province_rank"] <= df["kuota_provinsi"]).astype(int)
    df["quota_bucket"] = df["kuota_provinsi"].apply(quota_bucket)
    df["skd_tier"] = pd.cut(
        df["nilai_skd"],
        bins=[-1, 389, 419, 449, 600],
        labels=["<390", "390-419", "420-449", "450+"],
    ).astype(str)

    df.to_parquet(OUT_DIR / "hasil_akhir_ma_clean.parquet", index=False)

    corr_skd_skb = float(df["nilai_skd"].corr(df["nilai_skb"]))
    stats = {
        "total_finalists": int(len(df)),
        "total_winners": int(df["won_final"].sum()),
        "corr_skd_skb": round(corr_skd_skb, 4),
        "mean_skd": round(float(df["nilai_skd"].mean()), 2),
        "mean_skb": round(float(df["nilai_skb"].mean()), 2),
        "std_skb": round(float(df["nilai_skb"].std()), 2),
    }
    print(f"  Saved hasil_akhir_ma_clean.parquet ({len(df):,} finalists, corr(SKD,SKB)={corr_skd_skb:.3f})")
    return df, stats


def main() -> None:
    _, audit_master = build_master_formations()
    _, _, stats_bogor = build_skd_bogor()
    _, stats_ma = build_hasil_akhir_ma()

    report = {
        "master_formations": audit_master,
        "skd_bogor": stats_bogor,
        "hasil_akhir_ma": stats_ma,
    }
    with open(OUT_DIR / "data_quality_audit.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
    print("\n=== DATA QUALITY AUDIT ===")
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
