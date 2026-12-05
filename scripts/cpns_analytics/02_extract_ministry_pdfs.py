"""
Phase 2: Official BKN PDF Extractor for CPNS 2024 Final Results (Integrasi SKD + SKB)
Extracts participant-level TWK, TIU, TKP, SKD, SKB, Final Score, Status, Quota, and Formation
from official BKN-generated PDFs for:
  1. Badan Pemeriksa Keuangan (BPK RI) - ALL formations (297 pages)
  2. Kementerian Kesehatan (Kemenkes RI) - ALL IT / Informatika / Pranata Komputer formations (scanned from 8,740 pages)
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pandas as pd
import pymupdf

ROOT = Path(__file__).resolve().parents[2]
PDF_DIR = ROOT / "data" / "cpns_2024" / "pdfs"
OUT_DIR = ROOT / "data" / "cpns_2024" / "processed"
OUT_DIR.mkdir(parents=True, exist_ok=True)

NO_PESERTA_RE = re.compile(r"\b(24\d{15})\b")
STATUS_RE = re.compile(r"\b(P/L(?:-[A-Z0-9]+)?|P/TL|P/TH|TL|TH|TMS(?:-1)?|APS)\b")
IT_PAGE_KEYWORDS = (
    "PRANATA KOMPUTER",
    "TEKNOLOGI INFORMASI",
    "TEKNIK INFORMATIKA",
    "ILMU KOMPUTER",
    "SISTEM INFORMASI",
    "S-1 INFORMATIKA",
    "REKAYASA PERANGKAT LUNAK",
)


def parse_header(words: list[tuple]) -> dict:
    """Extract header metadata (instansi, jabatan, lokasi, jenis_formasi, pendidikan, quota) from top of BKN page."""
    # Group words by rounded y-line in header region (y < 275)
    lines: dict[int, list[tuple]] = {}
    for w in words:
        x0, y0, x1, y1, text = w[:5]
        if y0 < 140 or y0 > 272:
            continue
        yk = round(y0 / 4.0) * 4
        lines.setdefault(yk, []).append((x0, text))

    def line_text_range(y_min: float, y_max: float, x_min: float = 0, x_max: float = 999) -> str:
        ws = [
            (w[1], w[0], w[4])
            for w in words
            if y_min <= w[1] <= y_max and x_min <= w[0] <= x_max
        ]
        ws.sort(key=lambda t: (round(t[0] / 4.0), t[1]))
        return " ".join(t[2] for t in ws).strip()

    # Locate label y positions
    y_map = {}
    for w in words:
        if w[0] < 95 and 140 <= w[1] <= 265:
            t = w[4].strip()
            if t == "Instansi":
                y_map["instansi"] = w[1]
            elif t == "Jabatan":
                y_map["jabatan"] = w[1]
            elif t == "Lokasi":
                y_map["lokasi"] = w[1]
            elif t == "Jenis":
                y_map["jenis"] = w[1]
            elif t == "Pendidikan":
                y_map["pendidikan"] = w[1]

    instansi = ""
    jabatan = ""
    lokasi = ""
    jenis = ""
    pendidikan = ""
    quota = 0

    if "instansi" in y_map:
        y = y_map["instansi"]
        instansi = line_text_range(y - 4, y + 6, 170, 520)
    if "jabatan" in y_map:
        y = y_map["jabatan"]
        jabatan = line_text_range(y - 4, y + 10, 180, 520)
    if "lokasi" in y_map:
        y0 = y_map["lokasi"]
        y1 = y_map.get("jenis", y0 + 22) - 4
        lokasi = line_text_range(y0 - 4, y1, 180, 520)
    if "jenis" in y_map:
        y = y_map["jenis"]
        jenis = line_text_range(y - 4, y + 6, 160, 520)
    if "pendidikan" in y_map:
        y0 = y_map["pendidikan"]
        pendidikan = line_text_range(y0 - 4, y0 + 18, 120, 520)
        q_str = line_text_range(y0 - 5, y0 + 14, 520, 600)
        m = re.search(r"\b(\d+)\b", q_str)
        if m:
            quota = int(m.group(1))
    if quota == 0 and "jenis" in y_map:
        y = y_map["jenis"]
        q_str = line_text_range(y - 5, y + 8, 520, 600)
        m = re.search(r"\b(\d+)\b", q_str)
        if m:
            quota = int(m.group(1))

    # Clean leading dash/colon noise
    for s in [instansi, jabatan, lokasi, jenis]:
        pass
    instansi = re.sub(r"^[:\-\s]+", "", instansi)
    jabatan = re.sub(r"^[:\-\s]+", "", jabatan)
    lokasi = re.sub(r"^[:\-\s]+", "", lokasi)
    jenis = re.sub(r"^[:\-\s]+", "", jenis)
    pendidikan = re.sub(r"^[:\-\s]+", "", pendidikan)

    return {
        "instansi": instansi,
        "jabatan": jabatan,
        "lokasi": lokasi,
        "jenis_formasi": jenis,
        "pendidikan_formasi": pendidikan,
        "quota": quota,
    }


def parse_detail_page(page: pymupdf.Page, agency_tag: str, inherited_header: dict | None = None) -> tuple[list[dict], dict]:
    words = page.get_text("words")
    if not words:
        return [], inherited_header or {}
    parsed_h = parse_header(words)
    if parsed_h["jabatan"]:
        header = parsed_h
        body_y_min = 275.0
    else:
        header = inherited_header or parsed_h
        body_y_min = 100.0

    # Find participant anchors (17-digit no_peserta in body)
    anchors = []
    for w in words:
        x0, y0, x1, y1, text = w[:5]
        if y0 >= body_y_min and x0 < 160:
            m = NO_PESERTA_RE.fullmatch(text.strip())
            if m:
                anchors.append((y0, m.group(1)))
    anchors.sort(key=lambda t: t[0])
    if not anchors:
        return [], header

    records = []
    for i, (y_start, no_peserta) in enumerate(anchors):
        y_end = anchors[i + 1][0] - 8 if i + 1 < len(anchors) else 830.0
        seg = [w for w in words if (y_start - 12) <= w[1] < y_end]

        # Extract Nama (same row as no_peserta, x in 180..410)
        nama_ws = sorted([w for w in seg if abs(w[1] - y_start) <= 10 and 180 <= w[0] <= 410], key=lambda w: (round(w[1] / 5.0), w[0]))
        nama = " ".join(w[4] for w in nama_ws).strip()

        # Extract IPK (x >= 530 near y_start)
        ipk_ws = [w[4] for w in seg if abs(w[1] - y_start) <= 10 and w[0] >= 520]
        ipk = None
        for t in ipk_ws:
            if re.fullmatch(r"\d\.\d{1,2}", t):
                ipk = float(t)
                break

        # Extract TWK, TIU, TKP by matching their label y-coordinates
        twk = tiu = tkp = None
        y_twk = y_tiu = y_tkp = None
        for w in seg:
            if w[0] < 240:
                if w[4] == "(TWK)":
                    y_twk = w[1]
                elif w[4] == "(TIU)":
                    y_tiu = w[1]
                elif w[4] == "(TKP)":
                    y_tkp = w[1]

        def find_num_near_y(y_ref: float | None, x_min: float, x_max: float) -> float | None:
            if y_ref is None:
                return None
            cands = [w for w in seg if abs(w[1] - y_ref) <= 6 and x_min <= w[0] <= x_max]
            for w in sorted(cands, key=lambda t: t[0]):
                t = w[4].replace(",", ".")
                if re.fullmatch(r"\d+(?:\.\d+)?", t):
                    return float(t)
            return None

        twk = find_num_near_y(y_twk, 240, 320)
        tiu = find_num_near_y(y_tiu, 240, 320)
        tkp = find_num_near_y(y_tkp, 240, 320)

        skd_total = None
        if twk is not None and tiu is not None and tkp is not None:
            skd_total = int(round(twk + tiu + tkp))
        else:
            # Fallback: read total SKD column (x 335..385 near y_tiu)
            v = find_num_near_y(y_tiu, 335, 390)
            if v is not None:
                skd_total = int(round(v))

        # Extract SKD Bobot 40% (x 435..485 near y_tiu)
        skd_40 = find_num_near_y(y_tiu, 430, 488)
        if skd_40 is None and skd_total is not None:
            skd_40 = round((skd_total / 550.0) * 40.0, 3)

        # Extract Total Nilai Akhir (x 488..540 in body) and Status (x >= 530)
        # In BKN layout, Total Nilai Akhir sits around y_tiu..y_tkp+40 at x ~ 490..538,
        # and Keterangan (P/L, P/TL, etc.) sits at x >= 535.
        status = ""
        for w in seg:
            if w[0] >= 525 and w[1] > y_start + 15:
                m = STATUS_RE.fullmatch(w[4].strip())
                if m:
                    status = m.group(1)
                    break

        # Total Nilai Akhir: numeric at x 485..538 below y_start + 25
        na_cands = []
        for w in seg:
            if 485 <= w[0] <= 538 and w[1] > y_start + 25:
                t = w[4].replace(",", ".")
                if re.fullmatch(r"\d{1,2}\.\d{2,3}", t):
                    val = float(t)
                    if 10.0 <= val <= 100.0:
                        na_cands.append((w[1], val))
        nilai_akhir = na_cands[0][1] if na_cands else None

        # Derive SKB scale-100 accurately from nilai_akhir and skd_40!
        # BKN formula: nilai_akhir = skd_40 + 0.60 * skb_100  =>  skb_100 = (nilai_akhir - skd_40) / 0.60
        skb_100 = None
        if nilai_akhir is not None and skd_40 is not None:
            skb_calc = (nilai_akhir - skd_40) / 0.60
            if 0.0 <= skb_calc <= 105.0:
                skb_100 = round(skb_calc, 2)

        if skd_total is None and nilai_akhir is None:
            continue

        records.append({
            "agency_tag": agency_tag,
            "instansi": header["instansi"] or agency_tag,
            "jabatan": header["jabatan"],
            "lokasi": header["lokasi"],
            "jenis_formasi": header["jenis_formasi"],
            "pendidikan_formasi": header["pendidikan_formasi"],
            "quota": header["quota"],
            "no_peserta": no_peserta,
            "nama": nama,
            "ipk": ipk,
            "twk": int(twk) if twk is not None else None,
            "tiu": int(tiu) if tiu is not None else None,
            "tkp": int(tkp) if tkp is not None else None,
            "nilai_skd": skd_total,
            "skd_40pct": round(skd_40, 3) if skd_40 is not None else None,
            "nilai_skb_100": skb_100,
            "nilai_akhir": nilai_akhir,
            "keterangan": status,
            "lulus_akhir": int(status.startswith("P/L")),
        })
    return records, header


def extract_pdf(pdf_path: Path, agency_tag: str, filter_it_only: bool = False) -> pd.DataFrame:
    doc = pymupdf.open(pdf_path)
    n_pages = len(doc)
    print(f"Scanning {pdf_path.name} ({n_pages:,} pages, filter_it_only={filter_it_only})...")
    rows = []
    matched_pages = 0
    current_header: dict = {}
    current_unit_is_it = False

    for pidx in range(n_pages):
        page = doc[pidx]
        txt = page.get_text("text")
        # Rekap summary page starts a new unit; skip participant parsing on Rekap pages
        if "REKAP HASIL INTEGRASI" in txt:
            current_header = {}
            current_unit_is_it = any(k in txt.upper() for k in IT_PAGE_KEYWORDS)
            continue
        # Unit first detail page
        if "HASIL INTEGRASI SKD DAN SKB (RINCIAN)" in txt:
            current_unit_is_it = any(k in txt.upper() for k in IT_PAGE_KEYWORDS)
            if filter_it_only and not current_unit_is_it:
                current_header = {}
                continue
            recs, current_header = parse_detail_page(page, agency_tag, None)
            if recs:
                matched_pages += 1
                rows.extend(recs)
        elif "Seleksi Kompetensi Dasar (SKD)" in txt and current_header:
            if filter_it_only and not current_unit_is_it:
                continue
            recs, current_header = parse_detail_page(page, agency_tag, current_header)
            if recs:
                matched_pages += 1
                rows.extend(recs)
    doc.close()
    df = pd.DataFrame(rows)
    if not df.empty:
        df = df.drop_duplicates(subset=["no_peserta", "jabatan", "lokasi"]).reset_index(drop=True)
    print(f"  -> Matched {matched_pages:,} detail pages, extracted {len(df):,} unique finalists!")
    return df


def summarize_df(df: pd.DataFrame, label: str) -> dict:
    if df.empty:
        return {"label": label, "rows": 0}
    win = df[df["lulus_akhir"] == 1]
    lose = df[df["lulus_akhir"] == 0]
    corr = float(df["nilai_skd"].corr(df["nilai_skb_100"])) if df["nilai_skb_100"].notna().sum() > 10 else None
    return {
        "label": label,
        "total_finalists": int(len(df)),
        "total_lulus": int(len(win)),
        "pass_rate_among_finalists_pct": round(100.0 * len(win) / len(df), 1),
        "skd_lulus_min": int(win["nilai_skd"].min()) if len(win) else None,
        "skd_lulus_p25": round(float(win["nilai_skd"].quantile(0.25)), 1) if len(win) else None,
        "skd_lulus_median": round(float(win["nilai_skd"].median()), 1) if len(win) else None,
        "skd_lulus_p75": round(float(win["nilai_skd"].quantile(0.75)), 1) if len(win) else None,
        "skd_lulus_max": int(win["nilai_skd"].max()) if len(win) else None,
        "skb_lulus_median": round(float(win["nilai_skb_100"].median()), 2) if win["nilai_skb_100"].notna().any() else None,
        "na_lulus_min": round(float(win["nilai_akhir"].min()), 2) if win["nilai_akhir"].notna().any() else None,
        "na_lulus_median": round(float(win["nilai_akhir"].median()), 2) if win["nilai_akhir"].notna().any() else None,
        "skd_gugur_median": round(float(lose["nilai_skd"].median()), 1) if len(lose) else None,
        "corr_skd_skb": round(corr, 3) if corr is not None else None,
    }


def main() -> None:
    bpk_pdf = PDF_DIR / "bpk_2024_rincian_integrasi_skd_skb.pdf"
    kes_pdf = PDF_DIR / "kemenkes_2024_rincian_integrasi_skd_skb.pdf"

    df_bpk = extract_pdf(bpk_pdf, "BPK RI", filter_it_only=False)
    df_bpk.to_parquet(OUT_DIR / "bpk_2024_hasil_akhir.parquet", index=False)
    df_bpk.to_csv(OUT_DIR / "bpk_2024_hasil_akhir.csv", index=False)

    df_kes = extract_pdf(kes_pdf, "Kemenkes RI", filter_it_only=True)
    df_kes.to_parquet(OUT_DIR / "kemenkes_2024_it_hasil_akhir.parquet", index=False)
    df_kes.to_csv(OUT_DIR / "kemenkes_2024_it_hasil_akhir.csv", index=False)

    # Combine with MA 2024 for unified real-cutoff benchmark table
    df_ma = pd.read_parquet(OUT_DIR / "hasil_akhir_ma_clean.parquet")
    df_ma_std = pd.DataFrame({
        "agency_tag": "Mahkamah Agung RI",
        "instansi": "Mahkamah Agung RI",
        "jabatan": df_ma["jabatan"].astype(str),
        "lokasi": df_ma["LOKASI_SKB"].astype(str),
        "jenis_formasi": "UMUM",
        "pendidikan_formasi": "",
        "quota": df_ma["kuota_provinsi"].astype(int),
        "no_peserta": df_ma["nomor_peserta"].astype(str),
        "nama": df_ma["nama"].astype(str),
        "ipk": df_ma["ipk"],
        "twk": df_ma["twk"],
        "tiu": df_ma["tiu"],
        "tkp": df_ma["tkp"],
        "nilai_skd": df_ma["nilai_skd"],
        "skd_40pct": (df_ma["nilai_skd"] / 550.0 * 40.0).round(3),
        "nilai_skb_100": df_ma["nilai_skb"],
        "nilai_akhir": df_ma["nilai_akhir"],
        "keterangan": df_ma["won_final"].map({1: "P/L", 0: "P/TL"}),
        "lulus_akhir": df_ma["won_final"].astype(int),
    })

    combined = pd.concat([df_bpk, df_kes, df_ma_std], ignore_index=True)
    combined.to_parquet(OUT_DIR / "ministry_real_cutoffs_2024.parquet", index=False)

    # Also filter IT-specific rows in BPK
    bpk_it = df_bpk[
        df_bpk["pendidikan_formasi"].fillna("").str.upper().str.contains("INFORMATIKA|KOMPUTER|SISTEM INFORMASI")
        | df_bpk["jabatan"].fillna("").str.upper().str.contains("KOMPUTER|INFORMASI")
    ]
    summary = {
        "BPK_ALL_2024": summarize_df(df_bpk, "BPK RI (Semua Formasi)"),
        "BPK_IT_2024": summarize_df(bpk_it, "BPK RI (Khusus Rumpun IT/Komputer)"),
        "KEMENKES_IT_2024": summarize_df(df_kes, "Kemenkes RI (Khusus Rumpun IT/Prankom)"),
        "MA_2024": summarize_df(df_ma_std, "Mahkamah Agung RI"),
    }
    with open(OUT_DIR / "ministry_pdf_benchmarks_summary.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print("\n=== REAL 2024 MINISTRY CUTOFF BENCHMARKS (FROM OFFICIAL BKN PDFs) ===")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
