"""
Extract newly added root PDFs cleanly into both Markdown (.md) and CSV (.csv):
  1. LAMPIRAN II - Materi SKB dengan CAT BKN.pdf (Kemenkeu PENG-09/PANREK/2024)
     -> data/cpns_2024/extracted/kemenkeu_materi_skb_cat_bkn.md
     -> data/cpns_2024/extracted/kemenkeu_materi_skb_cat_bkn.csv
  2. 27e7475622718ecd354190ffd545ab77.pdf (Hasil SKD CPNS Perpustakaan Nasional RI TA 2024, 309 pages)
     -> data/cpns_2024/extracted/perpusnas_2024_skd_peserta.csv
     -> data/cpns_2024/extracted/perpusnas_2024_skd_rekap_unit.csv
     -> data/cpns_2024/extracted/perpusnas_2024_skd_summary.md
"""
from __future__ import annotations

import re
from pathlib import Path

import pandas as pd
import pymupdf

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "data" / "cpns_2024" / "extracted"
OUT_DIR.mkdir(parents=True, exist_ok=True)


# =============================================================================
# 1. EXTRACT: LAMPIRAN II - Materi SKB dengan CAT BKN.pdf (Kemenkeu)
# =============================================================================
def parse_skb_items(raw_text: str) -> list[tuple[str, str, str]]:
    """
    Split a position's syllabus cell into structured tuples: (kategori, no_butir, materi_pokok).
    Preserves exact numbered items and handles both 'Kemampuan Umum:' and 'Kemampuan Khusus:'.
    """
    text = re.sub(r"\r\n?", "\n", raw_text).strip()
    # Fix soft line wraps inside sentences while keeping numbered bullets and section headers intact
    lines = [ln.strip() for ln in text.split("\n") if ln.strip()]
    joined = "\n".join(lines)

    # Split into sections by Kemampuan Umum / Kemampuan Khusus
    sec_pattern = re.compile(r"(Kemampuan\s+Umum\s*:|Kemampuan\s+Khusus\s*:)", re.I)
    parts = sec_pattern.split(joined)

    results: list[tuple[str, str, str]] = []
    current_cat = "Umum"
    for part in parts:
        p = part.strip()
        if not p:
            continue
        if re.fullmatch(r"Kemampuan\s+Umum\s*:", p, re.I):
            current_cat = "Kemampuan Umum"
            continue
        if re.fullmatch(r"Kemampuan\s+Khusus\s*:", p, re.I):
            current_cat = "Kemampuan Khusus"
            continue

        # Normalize wrapped lines inside numbered items:
        # Insert newline before any "<num>." that starts a line or follows a newline/sentence
        norm_lines = []
        for ln in p.split("\n"):
            ln_s = ln.strip()
            if not ln_s:
                continue
            if re.match(r"^\d+\.\s*", ln_s):
                norm_lines.append(ln_s)
            elif norm_lines:
                # Continuation of previous bullet line
                sep = "" if norm_lines[-1].endswith("-") else " "
                norm_lines[-1] = norm_lines[-1] + sep + ln_s
            else:
                norm_lines.append(ln_s)

        for idx, item in enumerate(norm_lines, start=1):
            m = re.match(r"^(\d+)\.\s*(.+)$", item)
            if m:
                no_b = m.group(1)
                body = re.sub(r"\s+", " ", m.group(2)).strip()
                results.append((current_cat, no_b, body))
            else:
                body = re.sub(r"\s+", " ", item).strip()
                results.append((current_cat, str(idx), body))
    return results


def extract_kemenkeu_skb() -> pd.DataFrame:
    pdf_path = ROOT / "LAMPIRAN II - Materi SKB dengan CAT BKN.pdf"
    doc = pymupdf.open(pdf_path)

    records_raw: list[dict] = []
    for page in doc:
        tabs = page.find_tables()
        for tab in tabs.tables:
            for row in tab.extract():
                if not row or len(row) < 3:
                    continue
                c0 = (row[0] or "").strip()
                c1 = (row[1] or "").strip()
                c2 = (row[2] or "").strip()
                if c0.upper().startswith("NO") and "JABATAN" in c1.upper():
                    continue
                if c0 and c0.isdigit():
                    jab_clean = re.sub(r"\s+", " ", c1.replace("-\n", "-").replace("\n", " ")).strip()
                    records_raw.append({"no": int(c0), "jabatan": jab_clean, "raw_materi": c2})
                elif records_raw and c2:
                    # Continuation row from previous page
                    if c1:
                        records_raw[-1]["jabatan"] = re.sub(
                            r"\s+", " ", records_raw[-1]["jabatan"] + " " + c1.replace("\n", " ")
                        ).strip()
                    records_raw[-1]["raw_materi"] += "\n" + c2
    doc.close()

    csv_rows = []
    md_lines = [
        "# Materi Pokok SKB dengan CAT BKN — Rekrutmen CPNS Kementerian Keuangan",
        "",
        "- **Sumber**: Lampiran II Pengumuman Ketua Panitia Pusat Nomor `PENG-09/PANREK/2024` (19 November 2024)",
        f"- **Total Jabatan**: {len(records_raw)} jabatan",
        "",
        "## Daftar Isi Jabatan",
        "",
    ]
    for rec in records_raw:
        anchor = re.sub(r"[^a-z0-9]+", "-", f"{rec['no']}-{rec['jabatan'].lower()}").strip("-")
        md_lines.append(f"{rec['no']}. [{rec['jabatan']}](#{anchor})")
    md_lines.append("")

    for rec in records_raw:
        anchor = re.sub(r"[^a-z0-9]+", "-", f"{rec['no']}-{rec['jabatan'].lower()}").strip("-")
        md_lines.append(f"---")
        md_lines.append(f"<a id=\"{anchor}\"></a>")
        md_lines.append(f"## {rec['no']}. {rec['jabatan']}")
        md_lines.append("")

        items = parse_skb_items(rec["raw_materi"])
        last_cat = None
        for cat, no_b, body in items:
            if cat != last_cat:
                md_lines.append(f"### {cat}")
                md_lines.append("")
                last_cat = cat
            md_lines.append(f"{no_b}. {body}")
            csv_rows.append({
                "no_jabatan": rec["no"],
                "jabatan": rec["jabatan"],
                "kategori": cat,
                "no_butir": no_b,
                "materi_pokok": body,
            })
        md_lines.append("")

    df_skb = pd.DataFrame(csv_rows)
    csv_out = OUT_DIR / "kemenkeu_materi_skb_cat_bkn.csv"
    md_out = OUT_DIR / "kemenkeu_materi_skb_cat_bkn.md"
    df_skb.to_csv(csv_out, index=False, encoding="utf-8-sig")
    md_out.write_text("\n".join(md_lines), encoding="utf-8")
    print(f"[1/2] Kemenkeu SKB Extracted: {len(records_raw)} jabatan, {len(df_skb)} butir materi")
    print(f"      MD : {md_out}")
    print(f"      CSV: {csv_out}")
    return df_skb


# =============================================================================
# 2. EXTRACT: 27e7475622718ecd354190ffd545ab77.pdf (SKD Perpusnas RI 2024)
# =============================================================================
def parse_bkn_skd_header(page: pymupdf.Page) -> dict:
    words = page.get_text("words")
    y_map = {}
    for w in words:
        if w[0] < 105 and 110 <= w[1] <= 265:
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

    def txt_range(y0: float, y1: float, x0: float, x1: float) -> str:
        ws = [(w[1], w[0], w[4]) for w in words if y0 <= w[1] <= y1 and x0 <= w[0] <= x1]
        ws.sort(key=lambda t: (round(t[0] / 4.0), t[1]))
        return re.sub(r"^[:\-\s]+", "", " ".join(t[2] for t in ws)).strip()

    h = {"instansi": "", "jabatan": "", "lokasi": "", "jenis_formasi": "", "pendidikan_formasi": "", "quota": 0}
    if "instansi" in y_map:
        y = y_map["instansi"]
        h["instansi"] = txt_range(y - 4, y + 6, 165, 515)
    if "jabatan" in y_map:
        y = y_map["jabatan"]
        h["jabatan"] = txt_range(y - 4, y + 10, 175, 515)
    if "lokasi" in y_map:
        y0 = y_map["lokasi"]
        # Next label below lokasi
        below = [v for k, v in y_map.items() if v > y0 + 5]
        y1 = min(below) - 4 if below else y0 + 26
        h["lokasi"] = txt_range(y0 - 4, y1, 175, 515)
    if "jenis" in y_map:
        y = y_map["jenis"]
        h["jenis_formasi"] = txt_range(y - 4, y + 6, 155, 515)
    if "pendidikan" in y_map:
        y0 = y_map["pendidikan"]
        h["pendidikan_formasi"] = txt_range(y0 - 4, y0 + 22, 115, 515)
        q_str = txt_range(y0 - 5, y0 + 15, 520, 600)
        m = re.search(r"\b(\d+)\b", q_str)
        if m:
            h["quota"] = int(m.group(1))
    if h["quota"] == 0 and "jenis" in y_map:
        y = y_map["jenis"]
        q_str = txt_range(y - 5, y + 8, 520, 600)
        m = re.search(r"\b(\d+)\b", q_str)
        if m:
            h["quota"] = int(m.group(1))
    return h


def extract_perpusnas_skd() -> tuple[pd.DataFrame, pd.DataFrame]:
    pdf_path = ROOT / "27e7475622718ecd354190ffd545ab77.pdf"
    doc = pymupdf.open(pdf_path)
    n_pages = len(doc)
    print(f"[2/2] Extracting Perpusnas RI SKD 2024 ({n_pages} pages)...")

    rows = []
    cur_header: dict = {}
    no_peserta_re = re.compile(r"^24\d{15}$")

    for pidx in range(n_pages):
        page = doc[pidx]
        txt = page.get_text("text")
        if pidx < 2 or "REKAPITULASI HASIL SELEKSI KOMPETENSI DASAR" in txt:
            if "REKAPITULASI HASIL SELEKSI KOMPETENSI DASAR" in txt:
                cur_header = {}
            continue

        if "HASIL SELEKSI KOMPETENSI DASAR" in txt:
            parsed = parse_bkn_skd_header(page)
            if parsed["jabatan"]:
                cur_header = parsed

        tabs = page.find_tables()
        for tab in tabs.tables:
            for r in tab.extract():
                if not r or len(r) < 10:
                    continue
                no_p = re.sub(r"\s+", "", str(r[1] or ""))
                if not no_peserta_re.fullmatch(no_p):
                    continue
                nama = re.sub(r"\s+", " ", str(r[2] or "")).strip()
                pend = re.sub(r"\s+", " ", str(r[3] or "")).strip()
                tahun = re.sub(r"\s+", "", str(r[4] or ""))
                twk = pd.to_numeric(str(r[5] or "").strip(), errors="coerce")
                tiu = pd.to_numeric(str(r[6] or "").strip(), errors="coerce")
                tkp = pd.to_numeric(str(r[7] or "").strip(), errors="coerce")
                total = pd.to_numeric(str(r[8] or "").strip(), errors="coerce")
                ket = re.sub(r"\s+", "", str(r[9] or "")).strip()

                rows.append({
                    "instansi": cur_header.get("instansi", "Perpustakaan Nasional RI"),
                    "jabatan_formasi": cur_header.get("jabatan", ""),
                    "lokasi_formasi": cur_header.get("lokasi", ""),
                    "jenis_formasi": cur_header.get("jenis_formasi", ""),
                    "pendidikan_formasi": cur_header.get("pendidikan_formasi", ""),
                    "kuota": cur_header.get("quota", 0),
                    "no_peserta": no_p,
                    "nama": nama,
                    "pendidikan_peserta": pend,
                    "tahun_skd": tahun,
                    "twk": int(twk) if pd.notna(twk) else 0,
                    "tiu": int(tiu) if pd.notna(tiu) else 0,
                    "tkp": int(tkp) if pd.notna(tkp) else 0,
                    "total": int(total) if pd.notna(total) else 0,
                    "keterangan": ket,
                })
    doc.close()

    df = pd.DataFrame(rows).drop_duplicates(subset=["no_peserta", "jabatan_formasi", "lokasi_formasi"]).reset_index(drop=True)
    peserta_csv = OUT_DIR / "perpusnas_2024_skd_peserta.csv"
    df.to_csv(peserta_csv, index=False, encoding="utf-8-sig")

    # Build unit-level summary table
    unit_rows = []
    for (jab, lok, jf, pend_f), g in df.groupby(["jabatan_formasi", "lokasi_formasi", "jenis_formasi", "pendidikan_formasi"]):
        q = int(g["kuota"].max())
        pres = g[(g["keterangan"] != "TH") & (g["total"] > 0)]
        pg = g[g["keterangan"].isin(["P", "P/L"])]
        pl = g[g["keterangan"] == "P/L"]
        unit_rows.append({
            "jabatan_formasi": jab,
            "lokasi_formasi": lok,
            "jenis_formasi": jf,
            "pendidikan_formasi": pend_f,
            "kuota": q,
            "total_terdaftar": int(len(g)),
            "hadir": int(len(pres)),
            "tidak_hadir": int((g["keterangan"] == "TH").sum()),
            "rasio_hadir_per_kuota": round(len(pres) / max(q, 1), 2),
            "lulus_pg": int(len(pg)),
            "lolos_skb_pl": int(len(pl)),
            "skd_tertinggi": int(pres["total"].max()) if len(pres) else 0,
            "cutoff_skb_terendah_pl": int(pl["total"].min()) if len(pl) else 0,
            "median_skd_hadir": round(float(pres["total"].median()), 1) if len(pres) else 0.0,
        })
    df_unit = pd.DataFrame(unit_rows).sort_values(["cutoff_skb_terendah_pl", "hadir"], ascending=[False, False]).reset_index(drop=True)
    unit_csv = OUT_DIR / "perpusnas_2024_skd_rekap_unit.csv"
    df_unit.to_csv(unit_csv, index=False, encoding="utf-8-sig")

    # Summary Markdown
    pres_all = df[(df["keterangan"] != "TH") & (df["total"] > 0)]
    pl_all = df[df["keterangan"] == "P/L"]
    it_units = df_unit[
        df_unit["jabatan_formasi"].str.upper().str.contains("KOMPUTER|INFORMASI|TI|SIBER")
        | df_unit["pendidikan_formasi"].str.upper().str.contains("INFORMATIKA|KOMPUTER|SISTEM INFORMASI")
    ]

    md = [
        "# Ringkasan Hasil SKD CPNS Perpustakaan Nasional RI TA 2024",
        "",
        "- **Sumber**: `27e7475622718ecd354190ffd545ab77.pdf` (Pengumuman Nomor `13188/2/KPG.01.00/XI.2024`, 309 halaman)",
        f"- **Total Peserta Terdaftar**: {len(df):,} orang ({len(pres_all):,} hadir, {(df['keterangan']=='TH').sum():,} tidak hadir)",
        f"- **Total Unit Formasi**: {len(df_unit):,} unit ({int(df_unit['kuota'].sum()):,} kursi)",
        f"- **Lulus Passing Grade (P + P/L)**: {int(df['keterangan'].isin(['P','P/L']).sum()):,} ({100*df['keterangan'].isin(['P','P/L']).mean():.1f}% dari terdaftar, {100*pres_all['keterangan'].isin(['P','P/L']).mean():.1f}% dari hadir)",
        f"- **Lolos ke SKB (P/L)**: {len(pl_all):,} orang",
        f"- **Statistik SKD Hadir**: Mean = {pres_all['total'].mean():.1f} | Median = {pres_all['total'].median():.1f} | P90 = {pres_all['total'].quantile(0.9):.0f} | Max = {pres_all['total'].max()}",
        f"- **Statistik SKD Lolos SKB (P/L)**: Min = {pl_all['total'].min()} | P25 = {pl_all['total'].quantile(0.25):.0f} | Median = {pl_all['total'].median():.0f} | P75 = {pl_all['total'].quantile(0.75):.0f} | Max = {pl_all['total'].max()}",
        "",
        "## Formasi Rumpun IT / Informatika / Komputer di Perpusnas 2024",
        "",
    ]
    if len(it_units):
        md.append("| Jabatan | Jenis | Kuota | Hadir | Rasio | Lolos SKB (P/L) | SKD Tertinggi | Cutoff SKB (Min P/L) |")
        md.append("| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |")
        for _, r in it_units.iterrows():
            md.append(
                f"| {r['jabatan_formasi']} | {r['jenis_formasi']} | {r['kuota']} | {r['hadir']} | "
                f"{r['rasio_hadir_per_kuota']:.1f}x | {r['lolos_skb_pl']} | {r['skd_tertinggi']} | **{r['cutoff_skb_terendah_pl']}** |"
            )
    else:
        md.append("*Tidak ditemukan formasi spesifik rumpun IT.*")

    md.append("")
    md.append("## Top 15 Unit Formasi dengan Cutoff SKB Tertinggi")
    md.append("")
    md.append("| Jabatan | Jenis | Kuota | Hadir | Rasio | SKD Tertinggi | Cutoff SKB (Min P/L) |")
    md.append("| :--- | :--- | :---: | :---: | :---: | :---: | :---: |")
    for _, r in df_unit.head(15).iterrows():
        md.append(
            f"| {r['jabatan_formasi']} | {r['jenis_formasi']} | {r['kuota']} | {r['hadir']} | "
            f"{r['rasio_hadir_per_kuota']:.1f}x | {r['skd_tertinggi']} | **{r['cutoff_skb_terendah_pl']}** |"
        )

    md_out = OUT_DIR / "perpusnas_2024_skd_summary.md"
    md_out.write_text("\n".join(md), encoding="utf-8")
    print(f"      Peserta CSV: {peserta_csv} ({len(df):,} peserta)")
    print(f"      Unit CSV   : {unit_csv} ({len(df_unit):,} unit)")
    print(f"      Summary MD : {md_out}")
    return df, df_unit


def main() -> None:
    extract_kemenkeu_skb()
    extract_perpusnas_skd()


if __name__ == "__main__":
    main()
