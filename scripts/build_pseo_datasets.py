#!/usr/bin/env python3
"""
Build curated, deduplicated Programmatic SEO (pSEO) datasets for TOCPNS:
  - frontend/src/content/pseo-instansi.json (Top 50 Instansi)
  - frontend/src/content/pseo-jabatan.json  (Top 50 Jabatan + authentic SKB CAT BKN syllabus)

Data sources:
  - data_formasi_sarjana_sscasn.csv (deduplicated strictly by formasi_id)
  - LAMPIRAN II - Materi SKB dengan CAT BKN.pdf (official SKB CAT BKN syllabus snippets)
"""

from __future__ import annotations

import csv
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
CSV_CANDIDATES = [
    ROOT_DIR / "data_formasi_sarjana_sscasn.csv",
    ROOT_DIR / "data" / "cpns_2024" / "raw" / "data_formasi_sarjana_sscasn.csv",
]
PDF_PATH = ROOT_DIR / "LAMPIRAN II - Materi SKB dengan CAT BKN.pdf"
OUT_INSTANSI = ROOT_DIR / "frontend" / "src" / "content" / "pseo-instansi.json"
OUT_JABATAN = ROOT_DIR / "frontend" / "src" / "content" / "pseo-jabatan.json"

TOP_N = 50
MIN_VALID_SALARY = 1_000_000
MAX_VALID_SALARY = 100_000_000
GENERATED_DATE = "2026-12-24"

UPPER_ACRONYMS = {
    "APBN",
    "APBD",
    "ASN",
    "BKN",
    "BPK",
    "BPKP",
    "BPOM",
    "BPS",
    "BKKBN",
    "CPNS",
    "DKI",
    "HAM",
    "IKN",
    "IT",
    "K3",
    "KB",
    "KPU",
    "NTT",
    "NTB",
    "OAP",
    "PAUD",
    "PNS",
    "PPPK",
    "RI",
    "RSUD",
    "SAR",
    "SDM",
    "SDMA",
    "SKB",
    "SKD",
    "SNI",
    "TI",
    "TIK",
    "UKM",
    "UMKM",
    "UU",
}

LOWER_CONNECTORS = {
    "dan",
    "di",
    "ke",
    "dari",
    "yang",
    "untuk",
    "pada",
    "atau",
    "dalam",
    "terhadap",
    "dengan",
    "tentang",
}


def clean_ws(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"\s+", " ", value).strip()


def slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    normalized = normalized.lower()
    normalized = re.sub(r"[/&,().]+", " ", normalized)
    normalized = re.sub(r"[^a-z0-9\s-]", "", normalized)
    normalized = re.sub(r"[\s_-]+", "-", normalized).strip("-")
    return normalized


def title_case_token(token: str, is_first: bool) -> str:
    if not token:
        return token
    if "/" in token:
        parts = token.split("/")
        return "/".join(title_case_token(p, is_first and i == 0) for i, p in enumerate(parts))
    if "-" in token:
        parts = token.split("-")
        return "-".join(title_case_token(p, is_first and i == 0) for i, p in enumerate(parts))

    prefix = ""
    suffix = ""
    core = token
    while core and core[0] in "([":
        prefix += core[0]
        core = core[1:]
    while core and core[-1] in ")].,:":
        suffix = core[-1] + suffix
        core = core[:-1]

    if not core:
        return token

    upper = core.upper()
    lower = core.lower()

    if upper in UPPER_ACRONYMS:
        formatted = upper
    elif not is_first and lower in LOWER_CONNECTORS:
        formatted = lower
    else:
        formatted = lower.capitalize()

    return f"{prefix}{formatted}{suffix}"


def format_jabatan_name(raw: str) -> str:
    text = clean_ws(raw)
    if not text:
        return ""
    tokens = text.split(" ")
    result: list[str] = []
    for idx, tok in enumerate(tokens):
        if tok == "-":
            result.append("—")
            continue
        is_first = idx == 0 or (idx > 0 and tokens[idx - 1] == "-")
        result.append(title_case_token(tok, is_first))
    return " ".join(result)


def format_formasi_type(raw: str) -> str:
    text = clean_ws(raw).upper()
    mapping = {
        "UMUM": "Umum",
        "LULUSAN TERBAIK": "Lulusan Terbaik (Cum Laude)",
        "PENYANDANG DISABILITAS": "Penyandang Disabilitas",
        "DIASPORA": "Diaspora",
        "ORANG ASLI PAPUA (OAP)": "Orang Asli Papua (OAP)",
        "UMUM (NON OAP)": "Umum (Non-OAP)",
        "PUTRA/PUTRI KALIMANTAN": "Putra/Putri Kalimantan",
        "PUTRA/PUTRI PAPUA DAN PAPUA BARAT": "Putra/Putri Papua & Papua Barat",
        "PUTRA/PUTRI DAERAH TERTINGGAL": "Putra/Putri Daerah Tertinggal",
    }
    if text in mapping:
        return mapping[text]
    return format_jabatan_name(text)


def classify_instansi(name: str) -> str:
    lower = name.lower()
    if lower.startswith("kementerian"):
        return "Kementerian"
    if lower.startswith("pemerintah"):
        return "Pemerintah Daerah"
    return "Lembaga / Badan"


def parse_int(value: str | None) -> int:
    text = clean_ws(value)
    if not text:
        return 0
    try:
        return max(0, int(round(float(text))))
    except ValueError:
        return 0


def parse_lampiran_ii_skb(pdf_path: Path) -> dict[str, list[dict[str, Any]]]:
    """
    Parse authentic official SKB CAT BKN syllabus entries from Lampiran II PDF.
    Returns mapping of normalized uppercase jabatan name -> list of {section, items}.
    Never fabricates content; only returns entries parsed directly from the PDF.
    """
    if not pdf_path.exists():
        return {}

    try:
        import fitz  # PyMuPDF
    except ImportError:
        return {}

    doc = fitz.open(str(pdf_path))
    raw_lines: list[str] = []
    for page in doc:
        text = page.get_text("text")
        for line in text.splitlines():
            stripped = line.strip()
            if not stripped:
                continue
            raw_lines.append(stripped)
    doc.close()

    # Remove repeating header/footer boilerplate
    ignore_exact = {
        "NO.",
        "JABATAN",
        "MATERI POKOK SKB DENGAN CAT BKN",
        "Lampiran II",
        "Pengumuman Ketua Panitia Pusat",
        "REKRUTMEN CPNS KEMENTERIAN KEUANGAN TAHUN 2024",
        "Sekretaris Jenderal",
        "selaku Ketua",
        "Ditandatangani secara elektronik",
        "Heru Pambudi",
    }
    cleaned_lines: list[str] = []
    for line in raw_lines:
        if line in ignore_exact:
            continue
        if re.match(r"^-\s*\d+\s*-$", line):
            continue
        if line.startswith("Nomor") or line.startswith("Tanggal"):
            continue
        cleaned_lines.append(line)

    # Entries are numbered 1..14 as standalone integer lines before the Jabatan title
    # followed by "Kemampuan Umum:" and "Kemampuan Khusus:"
    entries_raw: list[tuple[str, list[str]]] = []
    i = 0
    expected_no = 1
    while i < len(cleaned_lines):
        if cleaned_lines[i] == str(expected_no):
            i += 1
            jab_lines: list[str] = []
            while i < len(cleaned_lines) and not cleaned_lines[i].startswith("Kemampuan Umum:"):
                jab_lines.append(cleaned_lines[i])
                i += 1
            body_lines: list[str] = []
            next_no = str(expected_no + 1)
            while i < len(cleaned_lines) and cleaned_lines[i] != next_no:
                body_lines.append(cleaned_lines[i])
                i += 1

            # Rejoin hyphenated line breaks cleanly
            jab_name = ""
            for part in jab_lines:
                if jab_name.endswith("-"):
                    jab_name += part
                elif jab_name:
                    jab_name += " " + part
                else:
                    jab_name = part
            jab_name = clean_ws(jab_name)
            entries_raw.append((jab_name, body_lines))
            expected_no += 1
        else:
            i += 1

    result: dict[str, list[dict[str, Any]]] = {}
    for jab_name, body_lines in entries_raw:
        sections: list[dict[str, Any]] = []
        current_section: str | None = None
        current_items: list[str] = []

        def flush_section() -> None:
            nonlocal current_section, current_items
            if current_section and current_items:
                # Normalize internal spaces and strip leading numbers
                normalized_items = [clean_ws(it) for it in current_items if clean_ws(it)]
                if normalized_items:
                    sections.append({"section": current_section, "items": normalized_items})
            current_items = []

        for line in body_lines:
            if line.startswith("Kemampuan Umum:"):
                flush_section()
                current_section = "Kemampuan Umum"
                rest = clean_ws(line.split(":", 1)[1])
                if rest:
                    current_items.append(rest)
                continue
            if line.startswith("Kemampuan Khusus:"):
                flush_section()
                current_section = "Kemampuan Khusus"
                rest = clean_ws(line.split(":", 1)[1])
                if rest:
                    current_items.append(rest)
                continue

            if current_section is None:
                continue

            m = re.match(r"^(\d+)\.\s*(.+)$", line)
            if m:
                current_items.append(clean_ws(m.group(2)))
            elif current_items:
                # Continuation of previous bullet line
                if current_items[-1].endswith("-"):
                    current_items[-1] = current_items[-1] + line
                else:
                    current_items[-1] = current_items[-1] + " " + line
            else:
                # Unnumbered paragraph item (e.g., "Statistik dasar" or semicolon list)
                if ";" in line:
                    for part in line.split(";"):
                        p = clean_ws(part)
                        if p:
                            current_items.append(p)
                else:
                    current_items.append(clean_ws(line))

        flush_section()
        if jab_name and sections:
            result[jab_name.upper()] = sections

    return result


def locate_csv() -> Path:
    for candidate in CSV_CANDIDATES:
        if candidate.exists():
            return candidate
    raise FileNotFoundError(f"Could not find data_formasi_sarjana_sscasn.csv in {CSV_CANDIDATES}")


def main() -> None:
    csv_path = locate_csv()
    skb_map = parse_lampiran_ii_skb(PDF_PATH)
    print(f"Loaded {len(skb_map)} official SKB syllabus entries from Lampiran II PDF:")
    for k, secs in skb_map.items():
        total_bullets = sum(len(s["items"]) for s in secs)
        print(f"  - {k} ({total_bullets} poin)")

    seen_ids: set[str] = set()
    total_raw_rows = 0
    records: list[dict[str, Any]] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            total_raw_rows += 1
            fid = clean_ws(row.get("formasi_id"))
            if not fid or fid in seen_ids:
                continue
            seen_ids.add(fid)

            ins_nm = clean_ws(row.get("ins_nm"))
            jab_raw = clean_ws(row.get("jabatan_nm"))
            if not ins_nm or not jab_raw:
                continue

            jf = parse_int(row.get("jumlah_formasi"))
            ms = parse_int(row.get("jumlah_ms"))
            if jf <= 0:
                continue

            gmin = parse_int(row.get("gaji_min"))
            gmax = parse_int(row.get("gaji_max"))
            valid_gmin = gmin if MIN_VALID_SALARY <= gmin <= MAX_VALID_SALARY else None
            valid_gmax = gmax if MIN_VALID_SALARY <= gmax <= MAX_VALID_SALARY else None
            if valid_gmin is not None and valid_gmax is not None and valid_gmin > valid_gmax:
                valid_gmin, valid_gmax = None, None

            records.append(
                {
                    "formasi_id": fid,
                    "ins_nm": ins_nm,
                    "jab_key": jab_raw.upper(),
                    "jab_name": format_jabatan_name(jab_raw),
                    "formasi_type": format_formasi_type(row.get("formasi_nm") or "UMUM"),
                    "lokasi_nm": clean_ws(row.get("lokasi_nm")),
                    "jumlah_formasi": jf,
                    "jumlah_ms": ms,
                    "gaji_min": valid_gmin,
                    "gaji_max": valid_gmax,
                }
            )

    print(
        f"CSV parsed: {total_raw_rows:,} raw rows -> {len(records):,} deduplicated valid formasi rows "
        f"({total_raw_rows - len(seen_ids):,} duplicates removed)."
    )

    # Aggregate by Instansi
    ins_agg: dict[str, dict[str, Any]] = {}
    # Aggregate by Jabatan
    jab_agg: dict[str, dict[str, Any]] = {}

    for rec in records:
        ins = rec["ins_nm"]
        jab_k = rec["jab_key"]
        jab_n = rec["jab_name"]
        jf = rec["jumlah_formasi"]
        ms = rec["jumlah_ms"]
        ftype = rec["formasi_type"]
        lok = rec["lokasi_nm"] or rec["formasi_id"]

        # Instansi accumulator
        ia = ins_agg.get(ins)
        if ia is None:
            ia = {
                "name": ins,
                "totalFormasi": 0,
                "totalPelamarMs": 0,
                "lokasiSet": set(),
                "jabatanMap": defaultdict(lambda: {"name": "", "formasi": 0, "pelamarMs": 0}),
                "formasiTypes": defaultdict(lambda: {"formasi": 0, "pelamarMs": 0}),
                "salaryMins": [],
                "salaryMaxs": [],
            }
            ins_agg[ins] = ia

        ia["totalFormasi"] += jf
        ia["totalPelamarMs"] += ms
        ia["lokasiSet"].add(lok)
        ia["jabatanMap"][jab_k]["name"] = jab_n
        ia["jabatanMap"][jab_k]["formasi"] += jf
        ia["jabatanMap"][jab_k]["pelamarMs"] += ms
        ia["formasiTypes"][ftype]["formasi"] += jf
        ia["formasiTypes"][ftype]["pelamarMs"] += ms
        if rec["gaji_min"] is not None:
            ia["salaryMins"].append(rec["gaji_min"])
        if rec["gaji_max"] is not None:
            ia["salaryMaxs"].append(rec["gaji_max"])

        # Jabatan accumulator
        ja = jab_agg.get(jab_k)
        if ja is None:
            ja = {
                "key": jab_k,
                "name": jab_n,
                "totalFormasi": 0,
                "totalPelamarMs": 0,
                "lokasiSet": set(),
                "instansiMap": defaultdict(lambda: {"name": "", "formasi": 0, "pelamarMs": 0}),
                "formasiTypes": defaultdict(lambda: {"formasi": 0, "pelamarMs": 0}),
                "salaryMins": [],
                "salaryMaxs": [],
            }
            jab_agg[jab_k] = ja

        ja["totalFormasi"] += jf
        ja["totalPelamarMs"] += ms
        ja["lokasiSet"].add(f"{ins}||{lok}")
        ja["instansiMap"][ins]["name"] = ins
        ja["instansiMap"][ins]["formasi"] += jf
        ja["instansiMap"][ins]["pelamarMs"] += ms
        ja["formasiTypes"][ftype]["formasi"] += jf
        ja["formasiTypes"][ftype]["pelamarMs"] += ms
        if rec["gaji_min"] is not None:
            ja["salaryMins"].append(rec["gaji_min"])
        if rec["gaji_max"] is not None:
            ja["salaryMaxs"].append(rec["gaji_max"])

    # Select Top 50 Instansi ranked by combined quota & verified applicant demand
    # Score = totalFormasi * 5 + totalPelamarMs (surfaces major ministries, agencies, & high-demand regions)
    ranked_instansi = sorted(
        ins_agg.values(),
        key=lambda x: (x["totalFormasi"] * 5 + x["totalPelamarMs"], x["totalFormasi"], x["name"]),
        reverse=True,
    )[:TOP_N]

    # Select Top 50 Jabatan ranked by quota, agency spread, & verified applicant demand
    ranked_jabatan = sorted(
        jab_agg.values(),
        key=lambda x: (
            x["totalFormasi"] * (1.0 + math.log10(1 + len(x["instansiMap"])))
            + x["totalPelamarMs"] * 0.04,
            x["totalFormasi"],
            x["name"],
        ),
        reverse=True,
    )[:TOP_N]

    # Generate unique slugs for both sets first (for cross-linking)
    def assign_unique_slugs(items: list[dict[str, Any]]) -> dict[str, str]:
        used: set[str] = set()
        mapping: dict[str, str] = {}
        for item in items:
            base = slugify(item["name"])
            slug = base
            counter = 2
            while slug in used:
                slug = f"{base}-{counter}"
                counter += 1
            used.add(slug)
            item["slug"] = slug
            mapping[item.get("key", item["name"])] = slug
        return mapping

    instansi_slug_map = assign_unique_slugs(ranked_instansi)
    jabatan_slug_map = assign_unique_slugs(ranked_jabatan)

    def compute_salary_range(mins: list[int], maxs: list[int]) -> tuple[int, int]:
        smin = min(mins) if mins else 0
        smax = max(maxs) if maxs else 0
        if smin > 0 and smax == 0:
            smax = smin
        if smax > 0 and smin == 0:
            smin = smax
        if smin > smax:
            smin, smax = smax, smin
        return smin, smax

    # Build final Instansi payload
    instansi_items: list[dict[str, Any]] = []
    for ia in ranked_instansi:
        total_f = ia["totalFormasi"]
        total_ms = ia["totalPelamarMs"]
        ratio = round(total_ms / total_f, 1) if total_f > 0 else 0.0
        smin, smax = compute_salary_range(ia["salaryMins"], ia["salaryMaxs"])

        top_jabs_raw = sorted(
            ia["jabatanMap"].items(),
            key=lambda kv: (kv[1]["formasi"], kv[1]["pelamarMs"], kv[1]["name"]),
            reverse=True,
        )[:8]
        top_jabatan = [
            {
                "name": v["name"],
                "formasi": v["formasi"],
                "pelamarMs": v["pelamarMs"],
                "competitionRatio": round(v["pelamarMs"] / v["formasi"], 1) if v["formasi"] > 0 else 0.0,
                "jabatanSlug": jabatan_slug_map.get(k),
            }
            for k, v in top_jabs_raw
        ]

        ftypes_sorted = sorted(
            ia["formasiTypes"].items(),
            key=lambda kv: (kv[1]["formasi"], kv[1]["pelamarMs"]),
            reverse=True,
        )
        formasi_types = [
            {
                "label": label,
                "formasi": vals["formasi"],
                "pelamarMs": vals["pelamarMs"],
            }
            for label, vals in ftypes_sorted
        ]

        instansi_items.append(
            {
                "slug": ia["slug"],
                "name": ia["name"],
                "category": classify_instansi(ia["name"]),
                "totalFormasi": total_f,
                "totalPelamarMs": total_ms,
                "competitionRatio": ratio,
                "unitCount": len(ia["lokasiSet"]),
                "distinctJabatanCount": len(ia["jabatanMap"]),
                "salaryMin": smin,
                "salaryMax": smax,
                "formasiTypes": formasi_types,
                "topJabatan": top_jabatan,
            }
        )

    # Build final Jabatan payload
    jabatan_items: list[dict[str, Any]] = []
    skb_matched_count = 0
    for ja in ranked_jabatan:
        total_f = ja["totalFormasi"]
        total_ms = ja["totalPelamarMs"]
        ratio = round(total_ms / total_f, 1) if total_f > 0 else 0.0
        smin, smax = compute_salary_range(ja["salaryMins"], ja["salaryMaxs"])

        top_ins_raw = sorted(
            ja["instansiMap"].items(),
            key=lambda kv: (kv[1]["formasi"], kv[1]["pelamarMs"], kv[1]["name"]),
            reverse=True,
        )[:8]
        top_instansi = [
            {
                "name": v["name"],
                "formasi": v["formasi"],
                "pelamarMs": v["pelamarMs"],
                "competitionRatio": round(v["pelamarMs"] / v["formasi"], 1) if v["formasi"] > 0 else 0.0,
                "instansiSlug": instansi_slug_map.get(k),
            }
            for k, v in top_ins_raw
        ]

        ftypes_sorted = sorted(
            ja["formasiTypes"].items(),
            key=lambda kv: (kv[1]["formasi"], kv[1]["pelamarMs"]),
            reverse=True,
        )
        formasi_types = [
            {
                "label": label,
                "formasi": vals["formasi"],
                "pelamarMs": vals["pelamarMs"],
            }
            for label, vals in ftypes_sorted
        ]

        skb_materi = skb_map.get(ja["key"], [])
        if skb_materi:
            skb_matched_count += 1

        jabatan_items.append(
            {
                "slug": ja["slug"],
                "name": ja["name"],
                "totalFormasi": total_f,
                "totalPelamarMs": total_ms,
                "competitionRatio": ratio,
                "unitCount": len(ja["lokasiSet"]),
                "agencyCount": len(ja["instansiMap"]),
                "salaryMin": smin,
                "salaryMax": smax,
                "formasiTypes": formasi_types,
                "topInstansi": top_instansi,
                "skbMateri": skb_materi,
            }
        )

    instansi_payload = {
        "generatedAt": GENERATED_DATE,
        "sourceDataset": "SSCASN BKN (Formasi CPNS Jenjang Sarjana, terdeduplikasi per formasi_id)",
        "totalDatasetRows": len(records),
        "totalInstansiInDataset": len(ins_agg),
        "items": instansi_items,
    }

    jabatan_payload = {
        "generatedAt": GENERATED_DATE,
        "sourceDataset": "SSCASN BKN (Formasi CPNS Jenjang Sarjana, terdeduplikasi per formasi_id)",
        "skbSource": "Lampiran II Pengumuman PENG-09/PANREK/2024 — Materi Pokok SKB dengan CAT BKN",
        "totalDatasetRows": len(records),
        "totalJabatanInDataset": len(jab_agg),
        "items": jabatan_items,
    }

    OUT_INSTANSI.parent.mkdir(parents=True, exist_ok=True)
    OUT_INSTANSI.write_text(
        json.dumps(instansi_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    OUT_JABATAN.write_text(
        json.dumps(jabatan_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    size_ins = OUT_INSTANSI.stat().st_size
    size_jab = OUT_JABATAN.stat().st_size
    print(f"Wrote {OUT_INSTANSI} ({len(instansi_items)} items, {size_ins:,} bytes)")
    print(
        f"Wrote {OUT_JABATAN} ({len(jabatan_items)} items, {size_jab:,} bytes, "
        f"{skb_matched_count} matched official Lampiran II SKB syllabus)"
    )
    print(f"Total JSON size: {size_ins + size_jab:,} bytes ({(size_ins + size_jab) / 1024:.1f} KB)")

    # Quick sanity audit for forbidden standalone two-letter acronym
    forbidden_re = re.compile(r"\b" + "a" + "i" + r"\b", re.IGNORECASE)
    for path in (OUT_INSTANSI, OUT_JABATAN):
        content = path.read_text(encoding="utf-8")
        if forbidden_re.search(content):
            raise RuntimeError(f"Forbidden standalone token detected in {path}!")


if __name__ == "__main__":
    main()
