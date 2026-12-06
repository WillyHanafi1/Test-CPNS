"""
validate_question_pack.py — Deterministic Quality Gate, Shuffler, & Exporter for TOCPNS Question Packs.

Memvalidasi paket soal offline (JSON / CSV / XLSX) sebelum diimpor ke TOCPNS:
1. Struktur BKN (110 soal: 30 TWK, 35 TIU, 45 TKP, nomor kontinu 1..110) — atau mode --partial untuk batch kecil.
2. Integritas opsi (5 opsi A-E lengkap, tidak ada opsi kosong kecuali figural bergambar, tidak ada 2 opsi identik).
3. Integritas bobot skor (TWK/TIU: tepat [0,0,0,0,5]; TKP: tepat 5 bobot unik [1,2,3,4,5]).
4. Konsistensi pembahasan <-> kunci jawaban (TWK/TIU/TKP — termasuk verifikasi seluruh 5 bobot TKP Opsi X=5..1).
5. Kebersihan LaTeX ($ berpasangan, deteksi pangkat/akar mentah di luar $...$, deteksi Rp di dalam $...$).
6. Deteksi artefak AI ("Sebagai AI...", "Berikut adalah pembahasannya:", dsb.) & validasi sub_category kanonik.
7. Audit bias panjang opsi (opsi skor tertinggi tidak boleh terlalu sering jadi opsi terpanjang).
8. Audit anti-plagiarisme / kemiripan teks terhadap SELURUH paket referensi (Packet 1 s.d. Packet 15) + duplikasi internal + deteksi salin angka deret.
9. Audit gambar figural (image_url wajib terisi, peringatan jika masih memakai 127.0.0.1).
10. Opsional:
    - --shuffle: mengacak kunci A-E non-figural secara seimbang (500 percobaan, bebas siklus, streak <= 3) + two-pass discussion remap.
    - --group-by-blocks: mengelompokkan TWK per blok sub-materi (urutan blok acak antar-paket), TIU per rumpun (Verbal -> Numerik -> Figural, dengan sub-materi berkelompok utuh & urutan sub-blok acak antar-paket), dan TKP per blok aspek (urutan blok acak antar-paket).
    - --shuffle-twk-order / --shuffle-tiu-order / --shuffle-tkp-order / --shuffle-all-orders: pengacakan penuh lintas sub-materi di dalam segmen.
    - --export-csv, --export-xlsx (sheet 'Impor'), --report, --export-blind-audit.

Penggunaan:
    python scripts/validate_question_pack.py data/generated/gen01/batches/twk_01_06.json --partial
    python scripts/validate_question_pack.py data/generated/gen01/gen01-bank-soal.json
    python scripts/validate_question_pack.py data/generated/gen01/gen01-bank-soal.json --shuffle --group-by-blocks --export-csv data/generated/gen01/gen01-impor-final.csv --export-xlsx data/generated/gen01/gen01-impor-final.xlsx --report data/generated/gen01/audit-report.md --export-blind-audit data/generated/gen01/cross_audit/
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from collections import Counter
from dataclasses import dataclass, field
from fractions import Fraction
from pathlib import Path
from typing import Any

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parent.parent


def _natural_sort_key(path: Path) -> list[Any]:
    return [int(tok) if tok.isdigit() else tok.lower() for tok in re.split(r"(\d+)", str(path))]


def discover_default_references() -> list[Path]:
    """Discover all reference bank-soal JSONs across data/Packet 1..N and prior data/generated/* packs."""
    data_dir = REPO_ROOT / "data"
    if not data_dir.exists():
        return []
    packet_refs = sorted(data_dir.glob("Packet */outputs/**/*-bank-soal.json"), key=_natural_sort_key)
    generated_refs = sorted(data_dir.glob("generated/*/*-bank-soal-final.json"), key=_natural_sort_key)
    return packet_refs + generated_refs


DEFAULT_REFERENCES = discover_default_references()

LETTERS = ["A", "B", "C", "D", "E"]
REQUIRED_SEGMENTS = {"TWK": 30, "TIU": 35, "TKP": 45}
FIGURAL_HINTS = ("figural", "analogi gambar", "serial gambar", "ketidaksamaan gambar", "penalaran matriks", "matriks 3×3")

# Editorial coverage of the indicators in Lampiran I.F.1. The regulation sets
# quotas per segment. It does not specify how many questions each indicator gets.
SKD_2026 = {
    "TWK": {"Nasionalisme", "Integritas", "Bela Negara", "Empat Konsensus Kebangsaan", "Bahasa Indonesia"},
    "TIU": {"Silogisme", "Penalaran Induktif", "Analitis", "Berhitung", "Deret Angka",
            "Perbandingan Kuantitatif", "Soal Cerita", "Serial Gambar", "Analogi Gambar", "Penalaran Matriks"},
    "TKP": {"Pelayanan Publik", "Jejaring Kerja", "Sosial Budaya", "Profesionalisme", "Anti Radikalisme",
            "Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi"},
}

CANONICAL_SUB_CATEGORIES: dict[str, set[str]] = {
    "TWK": {
        "Nasionalisme",
        "Integritas",
        "Bela Negara",
        "Pilar Negara",
        "Bahasa Indonesia",
    },
    "TIU": {
        # Granular TOCPNS production standard (data/csv/*.csv & BLUEPRINT.md)
        "Analogi",
        "Silogisme",
        "Analitis",
        "Berhitung",
        "Deret Angka",
        "Perbandingan Kuantitatif",
        "Soal Cerita",
        "Figural",
        # HOTS-UTBK profile (Packet 11-13 style)
        "Kecukupan Data",
        "Kesetaraan Operasi",
        "Pola Bilangan",
        # Macro labels used in Packet 1-15 extractions (kept valid)
        "Verbal",
        "Numerik",
        "Analogi Gambar",
        "Serial Gambar",
        "Ketidaksamaan Gambar",
    },
    "TKP": {
        "Pelayanan Publik",
        "Jejaring Kerja",
        "Sosial Budaya",
        "Teknologi Informasi dan Komunikasi",
        "Profesionalisme",
        "Anti Radikalisme",
    },
}

for segment, topics in SKD_2026.items():
    CANONICAL_SUB_CATEGORIES[segment].update(topics)

AI_ARTIFACT_PATTERNS = [
    (r"\bsebagai\s+(?:model\s+)?ai\b", "Terdeteksi frasa meta 'Sebagai AI'."),
    (r"^\s*(?:tentu,?\s+)?berikut\s+(?:adalah|merupakan)\s+(?:soal|pembahasan|jawaban)", "Terdeteksi pembuka meta AI ('Berikut adalah...')."),
    (r"\bsilakan\s+(?:pilih|periksa)\s+jawaban\s+di\s+bawah\b", "Terdeteksi frasa instruksi chat AI."),
    (r"\[TEMPEL\s+.+?\]", "Terdeteksi placeholder prompt yang belum diisi."),
]

STOPWORDS_ID = {
    "yang", "dan", "di", "ke", "dari", "pada", "dalam", "untuk", "dengan", "atau",
    "adalah", "itu", "ini", "sebagai", "oleh", "tersebut", "akan", "dapat", "tidak",
    "jika", "agar", "secara", "lebih", "paling", "karena", "namun", "tetapi", "seorang",
    "anda", "saat", "ketika", "suatu", "hari", "bahwa", "berikut", "manakah",
}


@dataclass
class Issue:
    severity: str  # ERROR | WARNING
    number: int | None
    code: str
    message: str


@dataclass
class ValidationSummary:
    total_questions: int = 0
    segment_counts: dict[str, int] = field(default_factory=dict)
    key_distribution: dict[str, dict[str, int]] = field(default_factory=dict)
    longest_correct_ratio: float = 0.0
    max_ref_similarity: float = 0.0
    max_internal_similarity: float = 0.0
    ref_pack_count: int = 0
    errors: list[Issue] = field(default_factory=list)
    warnings: list[Issue] = field(default_factory=list)


def normalize_text(text: str) -> str:
    cleaned = (text or "").lower()
    cleaned = re.sub(r"\\[a-z]+", " ", cleaned)
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def tokenize(text: str) -> list[str]:
    return [t for t in normalize_text(text).split() if (len(t) > 2 or t.isdigit()) and t not in STOPWORDS_ID]


def ngrams(tokens: list[str], n: int = 3) -> set[tuple[str, ...]]:
    if len(tokens) < n:
        return {tuple(tokens)} if tokens else set()
    return {tuple(tokens[i : i + n]) for i in range(len(tokens) - n + 1)}


def text_similarity(text_a: str, text_b: str) -> float:
    tok_a, tok_b = tokenize(text_a), tokenize(text_b)
    if len(tok_a) < 5 or len(tok_b) < 5:
        return 0.0
    set_a, set_b = set(tok_a), set(tok_b)
    jaccard_words = len(set_a & set_b) / max(1, len(set_a | set_b))
    ng_a, ng_b = ngrams(tok_a, 3), ngrams(tok_b, 3)
    jaccard_3 = len(ng_a & ng_b) / max(1, len(ng_a | ng_b))
    return round(0.55 * jaccard_words + 0.45 * jaccard_3, 4)


def word_count(text: str) -> int:
    return len(re.findall(r"\S+", (text or "").strip()))


def is_figural(q: dict[str, Any]) -> bool:
    sub = str(q.get("sub_category") or "").lower()
    return any(h in sub for h in FIGURAL_HINTS)


def _normalize_option_list(raw_opts: Any) -> list[dict[str, Any]]:
    if not isinstance(raw_opts, list):
        return []
    out = []
    for item in raw_opts:
        if not isinstance(item, dict):
            continue
        out.append(
            {
                "label": str(item.get("label") or "").strip().upper(),
                "content": str(item.get("content") or "").strip(),
                "score": int(float(item.get("score") or 0)),
                "image_url": (item.get("image_url") or item.get("image") or None),
            }
        )
    return sorted(out, key=lambda o: o["label"])


def load_questions(path: Path) -> list[dict[str, Any]]:
    suffix = path.suffix.lower()
    if suffix == ".json":
        with path.open("r", encoding="utf-8") as f:
            raw = json.load(f)
        items = raw if isinstance(raw, list) else raw.get("questions") or raw.get("items") or []
        normalized = []
        for idx, item in enumerate(items, 1):
            sub_cat = (
                item.get("sub_category")
                or item.get("topic")
                or item.get("materi")
                or ""
            )
            img = item.get("image_url")
            if img is None and item.get("image"):
                img = item.get("image")
            normalized.append(
                {
                    "id": str(item.get("id") or f"q-{idx:03d}"),
                    "number": int(item.get("number") or idx),
                    "segment": str(item.get("segment") or "").strip().upper(),
                    "sub_category": str(sub_cat).strip(),
                    "content": str(item.get("content") or "").strip(),
                    "image_url": str(img).strip() if img else None,
                    "discussion": str(item.get("discussion") or "").strip(),
                    "options": _normalize_option_list(item.get("options")),
                }
            )
        return normalized

    if suffix in (".csv", ".xlsx", ".xls"):
        df = pd.read_csv(path) if suffix == ".csv" else pd.read_excel(path)
        df = df.fillna("")
        cols = {str(c).lower().strip(): c for c in df.columns}

        def pick(candidates: list[str]) -> str | None:
            for c in candidates:
                if c in cols:
                    return cols[c]
            return None

        c_num = pick(["number", "no", "nomor"])
        c_seg = pick(["segment", "segmen"])
        c_con = pick(["content", "teks soal", "soal"])
        c_img = pick(["image_url", "url gambar soal", "gambar_soal"])
        c_dis = pick(["discussion", "teks pembahasan", "pembahasan"])
        c_sub = pick(["sub_category", "materi", "sub materi", "topic"])

        out = []
        for idx, row in df.iterrows():
            options = []
            for lbl in ["a", "b", "c", "d", "e"]:
                c_oc = pick([f"option_{lbl}", f"opsi {lbl}"])
                c_os = pick([f"score_{lbl}", f"nilai {lbl}"])
                c_oi = pick([f"option_image_{lbl}", f"url gambar opsi {lbl}"])
                raw_score = row[c_os] if c_os else 0
                try:
                    sc = int(float(raw_score)) if str(raw_score).strip() != "" else 0
                except ValueError:
                    sc = 0
                oi_val = str(row[c_oi]).strip() if c_oi and str(row[c_oi]).strip() else None
                options.append(
                    {
                        "label": lbl.upper(),
                        "content": str(row[c_oc]).strip() if c_oc else "",
                        "score": sc,
                        "image_url": oi_val,
                    }
                )
            num_val = int(float(row[c_num])) if c_num and str(row[c_num]).strip() != "" else idx + 1
            img_val = str(row[c_img]).strip() if c_img and str(row[c_img]).strip() else None
            out.append(
                {
                    "id": f"row-{num_val:03d}",
                    "number": num_val,
                    "segment": str(row[c_seg]).strip().upper() if c_seg else "",
                    "sub_category": str(row[c_sub]).strip() if c_sub else "",
                    "content": str(row[c_con]).strip() if c_con else "",
                    "image_url": img_val,
                    "discussion": str(row[c_dis]).strip() if c_dis else "",
                    "options": options,
                }
            )
        return out

    raise ValueError(f"Format file tidak didukung: {path.suffix}")


def check_latex(text: str) -> tuple[list[str], list[str]]:
    """Returns (errors, warnings) for LaTeX hygiene."""
    errors: list[str] = []
    warnings: list[str] = []
    if not text:
        return errors, warnings
    cleaned = text.replace(r"\$", "")
    block_count = len(re.findall(r"\$\$", cleaned))
    if block_count % 2 != 0:
        errors.append("Tanda block LaTeX $$ tidak berpasangan.")
    no_block = re.sub(r"\$\$.*?\$\$", " ", cleaned, flags=re.DOTALL)
    inline_count = no_block.count("$")
    if inline_count % 2 != 0:
        errors.append("Tanda inline LaTeX $ tidak berpasangan.")
    for math_span in re.findall(r"\$\$(.+?)\$\$", cleaned, flags=re.DOTALL):
        if re.search(r"(?:\bRp\.?|\\(?:text|mathrm)\s*\{\s*Rp\.?\s*\})\s*\d", math_span):
            warnings.append("Format Rupiah (Rp...) berada di dalam block math $$...$$; tulis Rupiah di luar KaTeX.")
            break
    for math_span in re.findall(r"\$(.+?)\$", no_block, flags=re.DOTALL):
        if re.search(r"(?:\bRp\.?|\\(?:text|mathrm)\s*\{\s*Rp\.?\s*\})\s*\d", math_span):
            warnings.append("Format Rupiah (Rp...) berada di dalam $...$; tulis Rupiah di luar KaTeX.")
            break
    outside_math = re.sub(r"\$.*?\$", " ", no_block, flags=re.DOTALL)
    if re.search(r"\b[a-zA-Z0-9]+\^[0-9a-zA-Z(]", outside_math):
        errors.append("Terdeteksi pangkat mentah (mis. x^2) di luar $...$.")
    if re.search(r"\bakar\s*\(", outside_math, flags=re.IGNORECASE):
        errors.append("Terdeteksi notasi akar(...) mentah di luar $...$ (gunakan $\\sqrt{...}$).")
    return errors, warnings


def extract_claimed_key(discussion: str) -> str | None:
    if not discussion:
        return None
    patterns = [
        # "Jawaban yang benar adalah **Opsi C**." / "Pilihan paling tepat: B"
        r"(?:jawaban|opsi|pilihan|kunci)\s+(?:yang\s+)?(?:paling\s+)?(?:benar|tepat|terbaik|tertinggi|sah|utama)(?:\s*\(\s*5(?:\s*poin)?\s*\))?\s*(?:adalah|yaitu|:)\s*\*{0,2}(?:opsi|pilihan)?\s*\*{0,2}\(?([A-E])\)?\*{0,2}(?![a-zA-Z])",
        # "Jawaban dengan skor tertinggi adalah **Opsi B** (5 poin)." / "Jawaban dengan skor tertinggi (5) adalah B"
        r"(?:jawaban|opsi|pilihan|kunci)\s+(?:dengan\s+)?(?:skor|poin|nilai)\s+tertinggi(?:\s*\(\s*5(?:\s*poin)?\s*\))?\s*(?:adalah|yaitu|:)\s*\*{0,2}(?:opsi|pilihan)?\s*\*{0,2}\(?([A-E])\)?\*{0,2}(?![a-zA-Z])",
        # "Jawaban: C" / "Kunci jawaban: **Opsi C**"
        r"(?:^|\n)\s*\*{0,2}(?:jawaban|kunci(?:\s+jawaban)?)\s*:\*{0,2}\s*\*{0,2}(?:opsi|pilihan)?\s*\*{0,2}\(?([A-E])\)?\*{0,2}(?![a-zA-Z])",
        # "Opsi B benar / bernilai 5"
        r"^\s*\*{0,2}(?:opsi|pilihan|jawaban)\s*\*{0,2}\(?([A-E])\)?\*{0,2}\s*(?:benar|tepat|bernilai\s*5|memperoleh\s*skor\s*5)",
    ]
    for pat in patterns:
        m = re.search(pat, discussion, flags=re.IGNORECASE)
        if m:
            return m.group(1).upper()
    return None


def extract_tkp_claimed_scores(discussion: str) -> dict[str, int]:
    """Extract TKP score mappings like 'Opsi B=5', 'B = 4', or '- **Opsi B (5 poin):**' from discussion."""
    if not discussion:
        return {}
    found: dict[str, int] = {}
    # Format 1: compact "Opsi B=5" / "**Opsi B = 4**"
    for m in re.finditer(
        r"(?:(?:opsi|pilihan)\s+\*{0,2})?(?<![a-zA-Z0-9_])([A-E])\*{0,2}\s*=\s*([1-5])(?![0-9])",
        discussion,
        flags=re.IGNORECASE,
    ):
        ltr = m.group(1).upper()
        sc = int(m.group(2))
        if ltr not in found:
            found[ltr] = sc
    # Format 2: readable bullet "- **Opsi B (5 poin):**" / "Opsi B (skor 4)"
    for m in re.finditer(
        r"(?:opsi|pilihan)\s+\*{0,2}([A-E])\*{0,2}\s*\(\s*(?:(?:skor|poin|nilai)\s*)?([1-5])(?:\s*(?:poin|skor|nilai))?\s*\)",
        discussion,
        flags=re.IGNORECASE,
    ):
        ltr = m.group(1).upper()
        sc = int(m.group(2))
        if ltr not in found:
            found[ltr] = sc
    return found


def canonical_linear_relation(option_text: str) -> tuple[str, tuple[tuple[str, Fraction], ...]] | None:
    """
    Canonicalize a pure linear algebraic equation/inequality option such as
    '$A>B$', '$A-B>0$', '$2X=3Y$', '$X=1{,}5Y$', '$-X<Y$', '$X>-Y$', '$X<\\frac{1}{2}Y$', '$2X<Y$'.
    Returns None if the option contains prose or nonlinear terms.
    """
    if not option_text:
        return None
    s = option_text.strip()
    if "$" not in s and not re.fullmatch(r"[A-Za-z0-9\s\+\-\*/\.,<>=\\\{\}]+", s):
        return None
    s = s.replace("$", "").strip()
    s = s.replace("{,}", ".").replace("{.}", "")
    s = re.sub(r"\\(?:le|leq)\b", "<=", s)
    s = re.sub(r"\\(?:ge|geq)\b", ">=", s)
    s = re.sub(r"\\(?:cdot|times)\b", "", s)
    s = re.sub(r"\s+", "", s)
    # Replace \frac{a}{b} with (a/b) token
    s = re.sub(r"\\frac\{(-?\d+(?:\.\d+)?)\}\{(-?\d+(?:\.\d+)?)\}", r"(\1/\2)", s)

    op_m = re.search(r"(<=|>=|=|<|>)", s)
    if not op_m:
        return None
    op = op_m.group(1)
    lhs_s, rhs_s = s[: op_m.start()], s[op_m.end() :]
    if not lhs_s or not rhs_s or re.search(r"[<>=]", rhs_s):
        return None

    def parse_side(expr: str) -> dict[str, Fraction] | None:
        expr = expr.replace(",", ".")
        if not expr:
            return None
        if expr[0] not in "+-":
            expr = "+" + expr
        # Split into signed terms
        terms = re.findall(r"[+-][^+-]+", expr)
        if "".join(terms) != expr:
            return None
        coeffs: dict[str, Fraction] = {}
        for term in terms:
            sign = -1 if term[0] == "-" else 1
            body = term[1:]
            # Match optional number/fraction and optional single variable
            m = re.fullmatch(r"(?:\((\d+(?:\.\d+)?)/(\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?))?([A-Za-z])?", body)
            if not m or (m.group(1) is None and m.group(3) is None and m.group(4) is None):
                return None
            if m.group(1) is not None:
                denom = Fraction(m.group(2))
                if denom == 0:
                    return None
                val = Fraction(m.group(1)) / denom
            elif m.group(3) is not None:
                val = Fraction(m.group(3))
            else:
                val = Fraction(1)
            key = m.group(4) or "__CONST__"
            coeffs[key] = coeffs.get(key, Fraction(0)) + sign * val
        return coeffs

    lhs = parse_side(lhs_s)
    rhs = parse_side(rhs_s)
    if lhs is None or rhs is None:
        return None

    diff: dict[str, Fraction] = {}
    for k in set(lhs) | set(rhs):
        v = lhs.get(k, Fraction(0)) - rhs.get(k, Fraction(0))
        if v != 0:
            diff[k] = v
    if not diff:
        return None

    # Require at least one variable so pure numeric comparisons aren't misread
    if all(k == "__CONST__" for k in diff):
        return None

    # Normalize direction: convert > to < and >= to <= by multiplying by -1
    if op == ">":
        op = "<"
        diff = {k: -v for k, v in diff.items()}
    elif op == ">=":
        op = "<="
        diff = {k: -v for k, v in diff.items()}

    ordered_keys = sorted(k for k in diff if k != "__CONST__") + (["__CONST__"] if "__CONST__" in diff else [])
    lead = diff[ordered_keys[0]]
    if op == "=":
        scale = lead
    else:
        scale = abs(lead)
    norm_items = tuple((k, diff[k] / scale) for k in ordered_keys)
    return (op, norm_items)


def check_ai_artifacts(text: str) -> list[str]:
    hits: list[str] = []
    if not text:
        return hits
    for pat, msg in AI_ARTIFACT_PATTERNS:
        if re.search(pat, text, flags=re.IGNORECASE):
            hits.append(msg)
    return hits


def validate_pack(
    questions: list[dict[str, Any]],
    *,
    partial: bool = False,
    profile: str = "legacy",
    reference_questions: list[tuple[str, dict[str, Any]]] | None = None,
    ref_pack_count: int = 0,
    similarity_threshold: float = 0.50,
    tiu_similarity_threshold: float = 0.85,
    internal_similarity_threshold: float = 0.55,
) -> ValidationSummary:
    summary = ValidationSummary(total_questions=len(questions), ref_pack_count=ref_pack_count)
    ref_list = reference_questions or []

    # Pre-index reference tokenized blobs & numeric sequences for fast checks across 15+ packs
    ref_indexed: list[tuple[str, dict[str, Any], set[str], set[tuple[str, ...]], list[str]]] = []
    for ref_label, ref_q in ref_list:
        ref_blob = ref_q["content"] + " " + " ".join(o["content"] for o in ref_q["options"])
        toks = tokenize(ref_blob)
        ref_nums = re.findall(r"-?\d+(?:[.,]\d+)?", ref_q["content"])
        ref_indexed.append((ref_label, ref_q, set(toks), ngrams(toks, 3), ref_nums))

    seg_counter = Counter(q["segment"] for q in questions)
    summary.segment_counts = dict(seg_counter)
    if profile == "skd-2026":
        for seg, required in SKD_2026.items():
            present = {q["sub_category"] for q in questions if q["segment"] == seg}
            missing = sorted(required - present)
            if missing and not partial:
                summary.errors.append(Issue("ERROR", None, "missing_2026_topics",
                                            f"{seg} belum mencakup {', '.join(missing)}."))
        for q in questions:
            if q["sub_category"] not in SKD_2026.get(q["segment"], set()):
                summary.errors.append(Issue("ERROR", q["number"], "topic_outside_2026",
                                            f"Materi di luar profil SKD 2026: {q['sub_category']}."))

    # 1. Full pack count & contiguous numbering
    numbers = [q["number"] for q in questions]
    if len(set(numbers)) != len(numbers):
        dups = [n for n, c in Counter(numbers).items() if c > 1]
        summary.errors.append(Issue("ERROR", None, "duplicate_numbers", f"Nomor soal duplikat: {dups}"))

    if not partial:
        if len(questions) != 110:
            summary.errors.append(Issue("ERROR", None, "question_count", f"Total soal harus 110; ditemukan {len(questions)}."))
        if sorted(numbers) != list(range(1, 111)):
            summary.errors.append(Issue("ERROR", None, "number_sequence", "Nomor soal harus berurutan kontinu 1 sampai 110."))
        for seg, expected in REQUIRED_SEGMENTS.items():
            actual = seg_counter.get(seg, 0)
            if actual != expected:
                summary.errors.append(Issue("ERROR", None, "segment_quota", f"Komposisi {seg} harus {expected} soal; ditemukan {actual}."))

    # Per-question validation
    longest_correct_hits = 0
    non_figural_count = 0
    key_by_seg: dict[str, list[str]] = {"TWK": [], "TIU": [], "TKP": []}

    for q in questions:
        num = q["number"]
        seg = q["segment"]
        opts = q["options"]
        fig = is_figural(q)

        if seg not in REQUIRED_SEGMENTS:
            summary.errors.append(Issue("ERROR", num, "invalid_segment", f"Segmen '{seg}' tidak valid (harus TWK/TIU/TKP)."))
        if not q["content"]:
            summary.errors.append(Issue("ERROR", num, "empty_content", "Teks pertanyaan kosong."))
        if not q["discussion"]:
            summary.errors.append(Issue("ERROR", num, "empty_discussion", "Pembahasan wajib diisi."))
        elif _sync_discussion_alt_number(q["discussion"], num) != q["discussion"]:
            summary.warnings.append(Issue("WARNING", num, "discussion_alt_number_mismatch",
                                          "Nomor soal pada deskripsi gambar pembahasan berbeda dari nomor tayang."))

        sub_cat = q["sub_category"]
        if not sub_cat:
            summary.warnings.append(Issue("WARNING", num, "missing_sub_category", "sub_category kosong (diperlukan untuk badge UI & Topic Mastery Analytics)."))
        elif seg in CANONICAL_SUB_CATEGORIES and sub_cat not in CANONICAL_SUB_CATEGORIES[seg]:
            summary.warnings.append(
                Issue("WARNING", num, "non_canonical_sub_category", f"sub_category '{sub_cat}' di luar daftar kanonik {seg}.")
            )
        elif seg == "TIU" and sub_cat in {"Verbal", "Numerik"}:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    num,
                    "generic_tiu_sub_category",
                    f"sub_category TIU '{sub_cat}' terlalu umum untuk paket baru; gunakan label granular (Analogi/Silogisme/Analitis/Berhitung/Deret Angka/Perbandingan Kuantitatif/Soal Cerita/Kecukupan Data/Kesetaraan Operasi/Pola Bilangan).",
                )
            )

        # AI artifact check
        for field_name, txt in [("soal", q["content"]), ("pembahasan", q["discussion"])]:
            for msg in check_ai_artifacts(txt):
                summary.errors.append(Issue("ERROR", num, "ai_artifact", f"[{field_name}] {msg}"))

        # Options completeness & uniqueness
        labels = [o["label"] for o in opts]
        if sorted(labels) != LETTERS:
            summary.errors.append(Issue("ERROR", num, "invalid_option_labels", f"Opsi A–E harus lengkap dan unik; ditemukan {labels}."))
        else:
            norm_opts = []
            for o in opts:
                if not o["content"] and not o["image_url"]:
                    summary.errors.append(Issue("ERROR", num, "empty_option", f"Opsi {o['label']} kosong (tanpa teks maupun gambar)."))
                if o["content"]:
                    stripped_opt = o["content"].strip()
                    norm_opts.append((o["label"], re.sub(r"\s+", " ", stripped_opt)))
                    if re.search(r"(?:[^\s-]-| -)$", stripped_opt):
                        summary.warnings.append(
                            Issue(
                                "WARNING",
                                num,
                                "trailing_hyphen_option",
                                f"Opsi {o['label']} diakhiri tanda hubung '-' menggantung ('{stripped_opt[-25:]}'); periksa typo/potongan kata.",
                            )
                        )
            text_counter = Counter(t for _, t in norm_opts)
            for dup_txt, cnt in text_counter.items():
                if cnt > 1:
                    dup_labels = [lbl for lbl, t in norm_opts if t == dup_txt]
                    summary.errors.append(Issue("ERROR", num, "duplicate_option", f"Opsi {' & '.join(dup_labels)} memiliki teks identik."))

            if seg == "TIU" and not fig:
                rel_groups: dict[Any, list[str]] = {}
                for o in opts:
                    sig = canonical_linear_relation(o["content"])
                    if sig is not None:
                        rel_groups.setdefault(sig, []).append(f"{o['label']} ({o['content']})")
                for members in rel_groups.values():
                    if len(members) > 1:
                        summary.errors.append(
                            Issue(
                                "ERROR",
                                num,
                                "equivalent_math_options",
                                f"Opsi ekuivalen secara matematis: {' ≡ '.join(members)}.",
                            )
                        )

            # Score integrity
            scores = sorted(o["score"] for o in opts)
            score_map = {o["label"]: o["score"] for o in opts}
            if seg in ("TWK", "TIU") and scores != [0, 0, 0, 0, 5]:
                summary.errors.append(Issue("ERROR", num, "invalid_score", f"Bobot {seg} harus tepat [0,0,0,0,5]; ditemukan {scores}."))
            elif seg == "TKP" and scores != [1, 2, 3, 4, 5]:
                summary.errors.append(Issue("ERROR", num, "invalid_tkp_score", f"Bobot TKP harus 5 nilai unik [1,2,3,4,5]; ditemukan {scores}."))

            # Key tracking & discussion alignment
            max_score = max((o["score"] for o in opts), default=0)
            best_opts = [o for o in opts if o["score"] == max_score]
            if len(best_opts) == 1 and max_score == 5:
                best_letter = best_opts[0]["label"]
                if seg in key_by_seg and not fig:
                    key_by_seg[seg].append(best_letter)

                claimed = extract_claimed_key(q["discussion"])
                if claimed and claimed != best_letter:
                    summary.errors.append(
                        Issue("ERROR", num, "discussion_key_mismatch", f"Pembahasan menyebut kunci '{claimed}', tetapi skor 5 ada di opsi '{best_letter}'.")
                    )
                elif not claimed:
                    hint = (
                        f"Jawaban dengan skor tertinggi adalah Opsi {best_letter} (5 poin)."
                        if seg == "TKP"
                        else f"Jawaban yang benar adalah Opsi {best_letter}."
                    )
                    summary.warnings.append(
                        Issue("WARNING", num, "discussion_key_unexplicit", f"Pembahasan tidak menyebut kunci '{best_letter}' secara eksplisit (disarankan mulai dengan '{hint}').")
                    )

                # TWK/TIU multi-option rejection bullet integrity check (catches duplicate letters or accidental key rejection)
                if seg in ("TWK", "TIU") and q.get("discussion"):
                    bullet_re = re.compile(
                        r"(?m)^\s*[-*]\s*\*{0,2}(?:opsi|pilihan|pengecoh)\s+([A-E](?:\s*(?:,\s*(?:(?:dan|atau|serta|&)\s+)?|(?:dan|atau|serta|&|/)\s*)[A-E])*)\b[^:\n]*:",
                        re.IGNORECASE,
                    )
                    for bm in bullet_re.finditer(q["discussion"]):
                        ltrs = re.findall(r"(?<![A-Za-z])([A-E])(?![A-Za-z])", bm.group(1).upper())
                        if len(ltrs) != len(set(ltrs)):
                            summary.errors.append(
                                Issue(
                                    "ERROR",
                                    num,
                                    "discussion_option_list_collision",
                                    f"Bullet penolakan pembahasan menduplikasi huruf opsi ({bm.group(0).strip()}).",
                                )
                            )
                        if best_letter in ltrs:
                            summary.errors.append(
                                Issue(
                                    "ERROR",
                                    num,
                                    "discussion_option_list_collision",
                                    f"Bullet penolakan pembahasan menyebut kunci jawaban benar '{best_letter}' ({bm.group(0).strip()}).",
                                )
                            )

                # TKP full 5-score breakdown consistency check (e.g. Opsi B=5, Opsi A=4, ...)
                if seg == "TKP":
                    claimed_scores = extract_tkp_claimed_scores(q["discussion"])
                    if claimed_scores:
                        bad_pairs = [
                            f"{ltr}: pembahasan={sc} vs bobot={score_map[ltr]}"
                            for ltr, sc in sorted(claimed_scores.items())
                            if score_map.get(ltr) != sc
                        ]
                        if bad_pairs:
                            summary.errors.append(
                                Issue("ERROR", num, "tkp_discussion_score_mismatch", f"Rincian bobot TKP di pembahasan tidak cocok dengan tabel skor ({'; '.join(bad_pairs)}).")
                            )

                # Length bias check (non-figural)
                if not fig:
                    non_figural_count += 1
                    wc_map = {o["label"]: word_count(o["content"]) for o in opts}
                    best_wc = wc_map[best_letter]
                    other_wcs = [w for lbl, w in wc_map.items() if lbl != best_letter]
                    if other_wcs and best_wc > max(other_wcs):
                        longest_correct_hits += 1
                    if seg == "TKP" and other_wcs:
                        avg_other = sum(other_wcs) / len(other_wcs)
                        if best_wc - avg_other > 7:
                            summary.warnings.append(
                                Issue("WARNING", num, "tkp_length_bias", f"Opsi skor 5 ({best_wc} kata) jauh lebih panjang dari rata-rata 4 opsi lain ({avg_other:.1f} kata).")
                            )

        # LaTeX check on content, options, discussion
        for field_name, txt in [
            ("soal", q["content"]),
            ("pembahasan", q["discussion"]),
            *[(f"opsi {o['label']}", o["content"]) for o in opts],
        ]:
            l_errs, l_warns = check_latex(txt)
            for prob in l_errs:
                summary.errors.append(Issue("ERROR", num, "latex_syntax", f"[{field_name}] {prob}"))
            for wprob in l_warns:
                summary.warnings.append(Issue("WARNING", num, "latex_rupiah", f"[{field_name}] {wprob}"))
            if field_name in ("soal", "pembahasan") and "$$" in txt:
                no_fenced = re.sub(r"\$\$[ \t]*\n[\s\S]*?\n[ \t]*\$\$", "", txt)
                if re.search(r"\$\$[^$\n]+\$\$", no_fenced):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "single_line_display_math",
                            f"[{field_name}] Terdeteksi block math 1 baris `$$...$$`; remark-math v6 mewajibkan `$$` buka & tutup pada baris terpisah (`$$\\n...\\n$$`) agar tampil sebagai display math.",
                        )
                    )

        # Discussion readability & embedded image hygiene
        disc_txt = q["discussion"]
        if disc_txt:
            sub_low = sub_cat.lower()
            step_heavy_tiu = seg == "TIU" and not fig and sub_low != "analogi"
            if step_heavy_tiu and len(disc_txt) >= 180 and "\n" not in disc_txt:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        num,
                        "discussion_wall_of_text",
                        "Pembahasan TIU berupa 1 paragraf padat tanpa jeda baris (\\n); pecah menjadi langkah bernomor (1., 2., ...) atau paragraf terpisah agar mudah dibaca.",
                    )
                )
            elif seg == "TKP" and len(disc_txt) >= 200 and "\n" not in disc_txt:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        num,
                        "discussion_wall_of_text",
                        "Pembahasan TKP menyatu dalam 1 paragraf; pecah rincian skor 5→1 menjadi daftar bullet per baris (- **Opsi X (5 poin):** ...) agar mudah dipindai.",
                    )
                )
            if seg == "TKP":
                disc_low = disc_txt.lower()
                boilerplate_hits = [
                    p
                    for p in (
                        "usulnya adalah",
                        "tindakan ini memberi respons terbatas",
                        "mendapat bobot paling rendah dalam rubrik",
                        "menjadi perhatian yang belum terjawab",
                    )
                    if p in disc_low
                ]
                if boilerplate_hits:
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "tkp_boilerplate_discussion",
                            f"Pembahasan TKP mengandung frasa template robotik ({', '.join(boilerplate_hits)}); tulis alasan substantif spesifik konteks dilema.",
                        )
                    )
            for m_img in re.finditer(r"!\[[^\]]*\]\(([^)]+)\)", disc_txt):
                d_url = m_img.group(1).strip()
                if "127.0.0.1" in d_url or "localhost" in d_url or d_url.startswith("gambar/"):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "local_discussion_image_url",
                            f"Gambar pembahasan ({d_url}) masih lokal; unggah ke bucket publik Supabase exam-assets sebelum produksi.",
                        )
                    )
                if re.search(r"(?:^|/)q\d+_pembahasan", d_url, re.IGNORECASE):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "diagram_filename_has_number",
                            f"Nama berkas diagram pembahasan ({d_url}) memuat nomor soal; gunakan nama berbasis topik bebas nomor (mis. diagram_meja_bundar.png) agar aman pasca --group-by-blocks.",
                        )
                    )

        # Figural image check
        if fig:
            has_any_img = bool(q["image_url"]) or any(o.get("image_url") for o in opts)
            if not has_any_img:
                summary.errors.append(Issue("ERROR", num, "figural_missing_image", "Soal Figural wajib memiliki image_url soal atau gambar opsi."))
            elif q["image_url"] and not any(o.get("image_url") for o in opts):
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        num,
                        "figural_legacy_composite",
                        "Soal Figural masih memakai format gambar komposit legacy (semua opsi tanpa image_url); gunakan format v2.0 ramah mobile (soal.png + opsi-a..e.png + pembahasan.png).",
                    )
                )
            for img_label, img_val in [("soal", q["image_url"]), *[(f"opsi {o['label']}", o.get("image_url")) for o in opts]]:
                if img_val and ("127.0.0.1" in img_val or "localhost" in img_val or img_val.startswith("gambar/")):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "local_image_url",
                            f"image_url [{img_label}] masih lokal ({img_val}); ganti ke URL publik Supabase exam-assets sebelum produksi.",
                        )
                    )

        # High-precision KBBI VI / EYD V typo guard (skip Bahasa Indonesia where nonstandard forms may be intentional distractors)
        if sub_cat.lower() != "bahasa indonesia":
            kbbi_rules = [
                (r"\bpengrajin\b", "pengrajin -> perajin (KBBI VI)"),
                (r"\bterlanjur\b", "terlanjur -> telanjur (KBBI VI)"),
                (r"\bantar-(?=[a-z])", "antar-... -> serangkai tanpa tanda hubung sebelum huruf kecil (EYD V)"),
                (r"\bnon-(?=[a-z])", "non-... -> serangkai tanpa tanda hubung sebelum huruf kecil (EYD V)"),
                (r"\banti-(?=[a-z])", "anti-... -> serangkai tanpa tanda hubung sebelum huruf kecil (EYD V)"),
            ]
            kbbi_hits: list[str] = []
            for field_name, txt in [
                ("soal", q["content"]),
                ("pembahasan", q["discussion"]),
                *[(f"opsi {o['label']}", o["content"]) for o in opts],
            ]:
                # Strip italicized foreign terms (e.g. *non-derogable rights*) without crossing bold **...** spans
                txt_id = re.sub(r"(?<!\*)\*[^*\n]{2,60}\*(?!\*)", " ", txt)
                for pat, note in kbbi_rules:
                    if re.search(pat, txt_id):
                        kbbi_hits.append(f"[{field_name}] {note}")
            if kbbi_hits:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        num,
                        "kbbi_eyd_nonstandard",
                        "Bentuk tidak baku KBBI VI / EYD V terdeteksi: " + "; ".join(kbbi_hits[:3]),
                    )
                )

        # TKP EYD V comma-splice & unnatural comma hygiene per option
        if seg == "TKP":
            for o in opts:
                otxt = o["content"]
                if not otxt:
                    continue
                if re.search(r",\s+yang\b[^,]{3,80},\s+[a-z]", otxt, flags=re.IGNORECASE):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "tkp_comma_splice",
                            f"Opsi {o['label']} memuat sisipan koma restriktif ', yang ..., ' yang melanggar EYD V.",
                        )
                    )
                elif re.search(
                    r",\s+(?:menunda|menghentikan|mengundang|mengurangi|membiarkan|memberi|memutus|membuka|menyimpan|menghindari)\b[^,]{3,65},\s+(?:agar|supaya|sampai|sehingga|hingga|serta)\b",
                    otxt,
                    flags=re.IGNORECASE,
                ):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "tkp_comma_splice",
                            f"Opsi {o['label']} memuat sisipan klausa partisipial tak gramatikal (comma splice).",
                        )
                    )
                elif re.search(r",\s+(?:karena|agar|supaya|sehingga|bahwa)\b", otxt, flags=re.IGNORECASE):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "tkp_eyd_comma",
                            f"Opsi {o['label']} menempatkan koma tidak baku sebelum konjungsi subordinatif (karena/agar/supaya/sehingga/bahwa).",
                        )
                    )
                elif otxt.count(",") == 1 and re.search(r",\s+atau\b", otxt, flags=re.IGNORECASE):
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "tkp_eyd_comma",
                            f"Opsi {o['label']} menempatkan koma tidak perlu sebelum 'atau' pada perincian dua unsur.",
                        )
                    )

        # Regression guards against OCR corruption, truncated discussions, missing bold markup, and 2026 obsolete terms
        full_fields = [
            ("soal", q["content"]),
            ("pembahasan", q["discussion"]),
            *[(f"opsi {o['label']}", o["content"]) for o in opts],
        ]
        if re.search(
            r"\b(?:sehingga hanya|belum sekuat|belum selengkap|Oleh karena itu, pilihan ini|serta|dan hanya|Oleh karena itu)\.\s*(?:\n|$)",
            q["discussion"] or "",
        ):
            summary.errors.append(
                Issue(
                    "ERROR",
                    num,
                    "truncated_discussion",
                    "Pembahasan terpotong di tengah klausa (diakhiri 'serta.'/'sehingga hanya.'/'belum sekuat.'/'Oleh karena itu.').",
                )
            )

        ocr_pat = re.compile(
            r"\b(?:I-JUD|IJU|IJMKM|I-Jntuk|RI-JU|RULI|88M|kesar-naan|menumt:xhkcm|llingkungan|llokasi|apa apo|soling)\b"
        )
        for field_name, txt in full_fields:
            m_ocr = ocr_pat.search(txt or "")
            if m_ocr:
                summary.errors.append(
                    Issue(
                        "ERROR",
                        num,
                        "ocr_corruption",
                        f"Terdeteksi artefak OCR '{m_ocr.group(0)}' pada {field_name}.",
                    )
                )
                break

        if re.search(r"(?:bercetak|dicetak)\s+tebal", q["content"] or "", flags=re.IGNORECASE):
            if "**" not in (q["content"] or "") and "<b>" not in (q["content"] or "").lower():
                summary.errors.append(
                    Issue(
                        "ERROR",
                        num,
                        "bold_ref_missing_markup",
                        "Pokok soal merujuk 'bercetak tebal' tetapi tidak ada markup **...** pada teks soal.",
                    )
                )

        dup_word_pat = re.compile(r"\b(?:searah\s+arah\s+jarum\s+jam|dan\s+dan)\b", flags=re.IGNORECASE)
        for field_name, txt in full_fields:
            m_dup = dup_word_pat.search(txt or "")
            if m_dup:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        num,
                        "duplicate_word_typo",
                        f"Terdeteksi typo kata ganda '{m_dup.group(0)}' pada {field_name}.",
                    )
                )
                break

        if profile == "skd-2026":
            obs_pat = re.compile(
                r"\b(?:pilar\s+negara|pilar\s+pancasila|kepmenpan[\s-]*rb\s*(?:no\.?|nomor)?\s*321|321/2024|kemenkominfo|puebi)\b",
                flags=re.IGNORECASE,
            )
            for field_name, txt in full_fields:
                m_obs = obs_pat.search(txt or "")
                if m_obs:
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "obsolete_2026_terms",
                            f"Istilah usang '{m_obs.group(0)}' terdeteksi pada {field_name} (perbarui sesuai 2026: Empat Konsensus Kebangsaan / Komdigi / EYD V).",
                        )
                    )
                    break

        # Mixed trailing-period giveaway guard on non-figural TKP/TWK options (e.g. ONLY key ends with '.')
        if not fig and len(opts) == 5 and seg in ("TWK", "TKP"):
            ends_dot = [bool((o["content"] or "").strip().endswith(".")) for o in opts]
            dot_cnt = sum(ends_dot)
            if dot_cnt in (1, 4):
                best_idx = max(range(5), key=lambda idx: int(opts[idx]["score"]))
                is_key_odd = (dot_cnt == 1 and ends_dot[best_idx]) or (dot_cnt == 4 and not ends_dot[best_idx])
                if is_key_odd:
                    summary.warnings.append(
                        Issue(
                            "WARNING",
                            num,
                            "mixed_option_period",
                            f"Sinyal format titik akhir opsi: hanya kunci Opsi {opts[best_idx]['label']} yang berbeda tanda titik akhirnya dibanding 4 pengecoh lain.",
                        )
                    )

        # Originality vs reference corpus (all Packet 1..N)
        if not fig and ref_indexed:
            q_blob = q["content"] + " " + " ".join(o["content"] for o in opts)
            q_toks = tokenize(q_blob)
            q_set = set(q_toks)
            q_ng = ngrams(q_toks, 3)
            q_nums = re.findall(r"-?\d+(?:[.,]\d+)?", q["content"])

            best_sim = 0.0
            best_ref_id = ""
            best_ref_nums: list[str] = []
            exact_seq_ref = ""

            for ref_label, ref_q, ref_set, ref_ng, ref_nums in ref_indexed:
                if ref_q["segment"] != seg:
                    continue
                # Catch verbatim copied number sequences (e.g. Deret Angka) even if stem has < 5 word tokens
                if seg == "TIU" and len(q_nums) >= 5 and q_nums == ref_nums and not exact_seq_ref:
                    exact_seq_ref = f"{ref_label}#{ref_q['number']}"
                if len(q_toks) < 5 or len(ref_set) < 5:
                    continue
                j_w = len(q_set & ref_set) / max(1, len(q_set | ref_set))
                j_3 = len(q_ng & ref_ng) / max(1, len(q_ng | ref_ng))
                sim = round(0.55 * j_w + 0.45 * j_3, 4)
                if sim > best_sim:
                    best_sim = sim
                    best_ref_id = f"{ref_label}#{ref_q['number']}"
                    best_ref_nums = ref_nums

            if best_sim > summary.max_ref_similarity:
                summary.max_ref_similarity = best_sim

            seg_limit = tiu_similarity_threshold if seg == "TIU" else similarity_threshold
            if exact_seq_ref:
                summary.errors.append(
                    Issue("ERROR", num, "unchanged_tiu_numbers", f"Urutan angka soal TIU identik dengan {exact_seq_ref} ({q_nums[:6]}); ubah angka serta hitung ulang jawabannya.")
                )
            elif best_sim >= seg_limit:
                summary.errors.append(
                    Issue("ERROR", num, "high_reference_similarity", f"Kemiripan terlalu tinggi ({best_sim*100:.1f}%) dengan soal referensi {best_ref_id} (batas {seg} < {seg_limit*100:.0f}%).")
                )
            elif seg == "TIU" and best_sim >= 0.65 and q_nums and q_nums == best_ref_nums:
                summary.errors.append(
                    Issue("ERROR", num, "unchanged_tiu_numbers", f"Soal TIU mirip {best_ref_id} ({best_sim*100:.1f}%) dan angka-angkanya masih identik ({q_nums}); ubah angka serta hitung ulang jawabannya.")
                )

    # Internal duplicate / near-duplicate check
    non_fig_qs = [q for q in questions if not is_figural(q)]
    for i in range(len(non_fig_qs)):
        blob_i = non_fig_qs[i]["content"]
        for j in range(i + 1, len(non_fig_qs)):
            sim = text_similarity(blob_i, non_fig_qs[j]["content"])
            if sim > summary.max_internal_similarity:
                summary.max_internal_similarity = sim
            if sim >= internal_similarity_threshold:
                summary.errors.append(
                    Issue(
                        "ERROR",
                        non_fig_qs[j]["number"],
                        "internal_duplicate",
                        f"Soal #{non_fig_qs[j]['number']} terlalu mirip ({sim*100:.1f}%) dengan soal #{non_fig_qs[i]['number']} di paket yang sama.",
                    )
                )

    # Global length bias ratio + TKP structural comma & char-length bias audit
    if non_figural_count > 0:
        summary.longest_correct_ratio = round(longest_correct_hits / non_figural_count, 4)
        if non_figural_count >= 10 and summary.longest_correct_ratio > 0.35:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "option_length_bias",
                    f"Opsi skor tertinggi adalah opsi terpanjang pada {summary.longest_correct_ratio*100:.1f}% soal ({longest_correct_hits}/{non_figural_count}; target <= 35%).",
                )
            )

    def _expected_blind_score(
        qs_subset: list[dict[str, Any]],
        key_fn: Any,
        *,
        pick_max: bool = True,
        scale_to: float | None = None,
    ) -> float:
        total_exp = 0.0
        for q_item in qs_subset:
            vals = [(key_fn(o["content"]), int(o["score"])) for o in q_item["options"]]
            target = max(v for v, _ in vals) if pick_max else min(v for v, _ in vals)
            tied = [s for v, s in vals if v == target]
            total_exp += sum(tied) / len(tied)
        if scale_to is not None and qs_subset:
            return total_exp * (scale_to / len(qs_subset))
        return total_exp

    # TWK bidirectional length-bias audit (forward & reverse vs BKN Passing Grade 65/150)
    twk_qs = [q for q in questions if q["segment"] == "TWK" and len(q["options"]) == 5]
    if len(twk_qs) >= 15:
        twk_long_char = _expected_blind_score(twk_qs, lambda s: len(s.strip()), pick_max=True, scale_to=30.0)
        twk_short_char = _expected_blind_score(twk_qs, lambda s: len(s.strip()), pick_max=False, scale_to=30.0)
        if twk_long_char >= 60.0:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "twk_forward_length_bias",
                    f"Bias panjang maju TWK: memilih opsi karakter terpanjang mencetak {twk_long_char:.1f}/150 (target < 60, PG BKN = 65).",
                )
            )
        if twk_short_char >= 55.0:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "twk_reverse_length_bias",
                    f"Over-koreksi bias panjang terbalik TWK: memilih opsi karakter terpendek mencetak {twk_short_char:.1f}/150 (target < 55, PG BKN = 65).",
                )
            )

    # Penalaran Induktif extreme length-bias guard (prevents all-shortest or all-longest giveaways)
    ind_qs = [
        q for q in questions
        if q.get("sub_category") == "Penalaran Induktif" and len(q["options"]) == 5
    ]
    if len(ind_qs) >= 3:
        ind_long = 0
        ind_short = 0
        for q_ind in ind_qs:
            opts_ind = q_ind["options"]
            best_ind = max(opts_ind, key=lambda o: o["score"])
            lens_ind = [len((o["content"] or "").strip()) for o in opts_ind]
            blen = len((best_ind["content"] or "").strip())
            if blen == max(lens_ind) and lens_ind.count(blen) == 1:
                ind_long += 1
            if blen == min(lens_ind) and lens_ind.count(blen) == 1:
                ind_short += 1
        if ind_long / len(ind_qs) >= 0.75:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "induktif_length_bias",
                    f"Bias panjang maju Penalaran Induktif: kunci menjadi opsi terpanjang pada {ind_long}/{len(ind_qs)} soal (target < 75%).",
                )
            )
        if ind_short / len(ind_qs) >= 0.75:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "induktif_length_bias",
                    f"Bias panjang terbalik Penalaran Induktif: kunci menjadi opsi terpendek pada {ind_short}/{len(ind_qs)} soal (target < 75%).",
                )
            )

    tkp_qs = [q for q in questions if q["segment"] == "TKP" and len(q["options"]) == 5]
    if len(tkp_qs) >= 10:
        tkp_char_longest = 0
        tkp_comma_strict_max = 0
        comma_heuristic_expected = 0.0
        excuse_low = 0
        excuse_high = 0
        excuse_re = re.compile(r"^\s*(?:karena|agar|demi|supaya|selama|asalkan|mengingat)\b", re.IGNORECASE)
        for q in tkp_qs:
            opts = q["options"]
            best = max(opts, key=lambda o: o["score"])
            others = [o for o in opts if o is not best]
            if len(best["content"]) > max(len(o["content"]) for o in others):
                tkp_char_longest += 1
            comma_counts = [(o["content"].count(","), o["score"], o is best) for o in opts]
            max_c = max(c for c, _, _ in comma_counts)
            top_c_items = [item for item in comma_counts if item[0] == max_c]
            comma_heuristic_expected += sum(item[1] for item in top_c_items) / len(top_c_items)
            if len(top_c_items) == 1 and top_c_items[0][2]:
                tkp_comma_strict_max += 1
            for o in opts:
                if excuse_re.search(o["content"]):
                    if o["score"] <= 3:
                        excuse_low += 1
                    else:
                        excuse_high += 1

        char_ratio = tkp_char_longest / len(tkp_qs)
        comma_ratio = tkp_comma_strict_max / len(tkp_qs)
        scaled_comma_max = comma_heuristic_expected * (45.0 / len(tkp_qs))
        scaled_comma_min = _expected_blind_score(tkp_qs, lambda s: s.count(","), pick_max=False, scale_to=45.0)
        scaled_word_max = _expected_blind_score(tkp_qs, word_count, pick_max=True, scale_to=45.0)
        scaled_char_max = _expected_blind_score(tkp_qs, lambda s: len(s.strip()), pick_max=True, scale_to=45.0)
        scaled_word_min = _expected_blind_score(tkp_qs, word_count, pick_max=False, scale_to=45.0)
        scaled_char_min = _expected_blind_score(tkp_qs, lambda s: len(s.strip()), pick_max=False, scale_to=45.0)

        if char_ratio > 0.35 or scaled_word_max >= 162.0 or scaled_char_max >= 162.0:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "tkp_char_length_bias",
                    f"Bias panjang maju TKP: skor 5 terpanjang (karakter) pada {char_ratio*100:.1f}% soal (buta kata+={scaled_word_max:.1f}, kar+={scaled_char_max:.1f}/225; target < 162 & rasio <= 35%).",
                )
            )
        if scaled_word_min >= 162.0 or scaled_char_min >= 162.0:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "tkp_reverse_length_bias",
                    f"Over-koreksi bias panjang terbalik TKP: memilih opsi terpendek mencetak kata-={scaled_word_min:.1f}/225, kar-={scaled_char_min:.1f}/225 (target < 162, PG BKN = 166).",
                )
            )
        if comma_ratio > 0.35 or scaled_comma_max >= 162.0:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "tkp_comma_bias",
                    f"Kebocoran sinyal koma/3-aksi paralel pada TKP: skor 5 memiliki koma terbanyak pada {comma_ratio*100:.1f}% soal (heuristik buta koma+ = {scaled_comma_max:.1f}/225; target < 162 & rasio <= 35%).",
                )
            )
        if scaled_comma_min >= 162.0:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "tkp_reverse_comma_bias",
                    f"Over-koreksi bias koma terbalik TKP: memilih opsi koma tersedikit mencetak {scaled_comma_min:.1f}/225 (target < 162, PG BKN = 166).",
                )
            )
        if excuse_low - excuse_high >= 5:
            summary.warnings.append(
                Issue(
                    "WARNING",
                    None,
                    "tkp_excuse_starter_bias",
                    f"Asimetri pembuka klausa alasan (Karena/Agar/Demi/Supaya/Selama/Asalkan): {excuse_low} pada skor 1–3 vs {excuse_high} pada skor 4–5; ubah ke kalimat aktif berawalan verba.",
                )
            )

        # Open-vocabulary single-token ceiling + multi-token conjunction tell scanner (prevents lexical tell migration!)
        if len(tkp_qs) >= 20:
            vocab_freq: Counter[str] = Counter()
            for q in tkp_qs:
                for o in q["options"]:
                    for tok in set(re.findall(r"[a-z]{3,}", o["content"].lower())):
                        vocab_freq[tok] += 1
            worst_tok = ""
            worst_tok_score = 0.0
            for tok, freq in vocab_freq.items():
                if freq < 5:
                    continue
                tok_re = re.compile(rf"\b{tok}\b", re.IGNORECASE)
                sc = _expected_blind_score(
                    tkp_qs,
                    lambda s, r=tok_re: 1 if r.search(s) else 0,
                    pick_max=True,
                    scale_to=45.0,
                )
                if sc > worst_tok_score:
                    worst_tok_score = sc
                    worst_tok = tok
            if worst_tok_score >= 166.0:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        None,
                        "tkp_open_vocab_lexical_tell",
                        f"Kebocoran lexical tell 1-kata TKP: memilih opsi mengandung '{worst_tok}' secara buta mencetak {worst_tok_score:.1f}/225 (>= PG BKN 166); seimbangkan distribusi kata tersebut lintas bobot 5→1.",
                    )
                )
            dan_bersama_score = _expected_blind_score(
                tkp_qs,
                lambda s: (1 if re.search(r"\bdan\b", s, re.I) else 0) + (2 if re.search(r"\bbersama\b", s, re.I) else 0),
                pick_max=True,
                scale_to=45.0,
            )
            if dan_bersama_score >= 166.0:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        None,
                        "tkp_conjunction_pair_bias",
                        f"Kebocoran pasangan leksikal 'dan'+'bersama' pada TKP: heuristik buta mencetak {dan_bersama_score:.1f}/225 (>= PG BKN 166).",
                    )
                )
            sambil_serta_excuse = _expected_blind_score(
                tkp_qs,
                lambda s: (
                    (2 if re.search(r"\bsambil\b", s, re.I) else 0)
                    + (1 if re.search(r"\bserta\b", s, re.I) else 0)
                    + (1 if re.search(r"\bsekaligus\b", s, re.I) else 0)
                    - (2 if excuse_re.search(s) else 0)
                ),
                pick_max=True,
                scale_to=45.0,
            )
            if sambil_serta_excuse >= 166.0:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        None,
                        "tkp_lexical_surface_bias",
                        f"Kebocoran sinyal permukaan (sambil/serta/sekaligus vs pembuka alasan) pada TKP: heuristik buta mencetak {sambil_serta_excuse:.1f}/225 (>= PG BKN 166).",
                    )
                )

    # Key distribution & consecutive streaks (check ALL questions per segment in exact number order)
    all_keys_by_seg: dict[str, list[str]] = {"TWK": [], "TIU": [], "TKP": []}
    for q in sorted(questions, key=lambda x: x["number"]):
        seg = q["segment"]
        opts = q["options"]
        if seg in all_keys_by_seg and len(opts) == 5:
            best_opts = [o for o in opts if o["score"] == 5]
            if len(best_opts) == 1:
                all_keys_by_seg[seg].append(best_opts[0]["label"])

    for seg, keys in key_by_seg.items():
        if not keys:
            continue
        dist = {ltr: keys.count(ltr) for ltr in LETTERS}
        summary.key_distribution[seg] = dist
        full_keys = all_keys_by_seg.get(seg, keys)
        if not partial and len(full_keys) >= 20:
            max_streak = 1
            cur = 1
            for idx in range(1, len(full_keys)):
                if full_keys[idx] == full_keys[idx - 1]:
                    cur += 1
                    max_streak = max(max_streak, cur)
                else:
                    cur = 1
            if max_streak >= 3:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        None,
                        "key_streak",
                        f"Segmen {seg} memiliki {max_streak} kunci huruf sama berturut-turut (batas RULES.md <= 2; jalankan --shuffle).",
                    )
                )
            full_dist = {ltr: full_keys.count(ltr) for ltr in LETTERS}
            spread = max(full_dist.values()) - min(full_dist.values())
            max_allowed_spread = 2 if seg == "TIU" else 1
            if spread > max_allowed_spread:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        None,
                        "key_imbalance",
                        f"Distribusi kunci {seg} kurang seimbang: {full_dist} (spread={spread}, target <= {max_allowed_spread}; jalankan --shuffle).",
                    )
                )

    # Sub-category block contiguity check (BLUEPRINT.md standard for full SKD 2026 packs)
    if not partial and profile == "skd-2026":
        ordered_qs = sorted(questions, key=lambda x: x["number"])

        def _find_split_subs(sub_seq: list[str]) -> list[str]:
            seen: set[str] = set()
            prev: str | None = None
            broken: list[str] = []
            for item in sub_seq:
                if item != prev:
                    if item in seen and item not in broken:
                        broken.append(item)
                    seen.add(item)
                    prev = item
            return broken

        twk_split = _find_split_subs([q["sub_category"] for q in ordered_qs if q["segment"] == "TWK"])
        tiu_nf_split = _find_split_subs([q["sub_category"] for q in ordered_qs if q["segment"] == "TIU" and not is_figural(q)])
        tkp_split = _find_split_subs([q["sub_category"] for q in ordered_qs if q["segment"] == "TKP"])
        for seg_lbl, broken in (("TWK", twk_split), ("TIU", tiu_nf_split), ("TKP", tkp_split)):
            if broken:
                summary.warnings.append(
                    Issue(
                        "WARNING",
                        None,
                        "split_sub_category_blocks",
                        f"Blok sub_category {seg_lbl} terpecah lintas nomor: {', '.join(broken)} (jalankan --group-by-blocks).",
                    )
                )

    return summary


def to_dataframe(questions: list[dict[str, Any]]) -> pd.DataFrame:
    has_opt_images = any(o.get("image_url") for q in questions for o in q["options"])
    rows = []
    for q in sorted(questions, key=lambda x: x["number"]):
        opt_by_lbl = {o["label"]: o for o in q["options"]}
        row: dict[str, Any] = {
            "number": q["number"],
            "segment": q["segment"],
            "content": q["content"],
            "image_url": q["image_url"] or "",
            "discussion": q["discussion"],
            "sub_category": q["sub_category"],
        }
        for lbl in LETTERS:
            o = opt_by_lbl.get(lbl, {"content": "", "score": 0, "image_url": None})
            low = lbl.lower()
            row[f"option_{low}"] = o["content"]
            row[f"score_{low}"] = o["score"]
            if has_opt_images:
                row[f"option_image_{low}"] = o.get("image_url") or ""
        rows.append(row)
    return pd.DataFrame(rows)


def shuffle_pack_in_memory(
    questions: list[dict[str, Any]],
    max_attempts: int = 500,
    seed: int = 42,
) -> list[dict[str, Any]]:
    """Use scripts/shuffle_answers.py balanced 500-attempt shuffler with two-pass discussion remap."""
    sys.path.insert(0, str(REPO_ROOT / "scripts"))
    import shuffle_answers as shuf  # type: ignore

    df = to_dataframe(questions)
    best_df = shuf.shuffle_dataframe(df, max_attempts=max_attempts, seed=seed)

    id_by_num = {q["number"]: q["id"] for q in questions}
    out = []
    for _, row in best_df.iterrows():
        opts = []
        for lbl in LETTERS:
            low = lbl.lower()
            opts.append(
                {
                    "label": lbl,
                    "content": str(row.get(f"option_{low}", "")),
                    "score": int(float(row.get(f"score_{low}", 0) or 0)),
                    "image_url": str(row.get(f"option_image_{low}", "")).strip() or None,
                }
            )
        num = int(row["number"])
        out.append(
            {
                "id": id_by_num.get(num, f"q-{num:03d}"),
                "number": num,
                "segment": str(row["segment"]),
                "sub_category": str(row.get("sub_category", "")),
                "content": str(row["content"]),
                "image_url": str(row.get("image_url", "")).strip() or None,
                "discussion": str(row["discussion"]),
                "options": opts,
            }
        )
    return out


def _sync_discussion_alt_number(discussion: str, new_num: int) -> str:
    """Update Markdown image alt text like '![Diagram pembahasan soal 39]' to match new_num."""
    if not discussion or "![" not in discussion:
        return discussion
    return re.sub(
        r"(!\[[^\]\n]*\bsoal\s*(?:(?:nomor|no\.)\s*)?#?\s*)(\d+)([^\]\n]*\])",
        lambda m: m.group(0) if int(m.group(2)) == new_num else f"{m.group(1)}{new_num}{m.group(3)}",
        discussion,
        flags=re.IGNORECASE,
    )


def _interleave_question_block(
    block: list[dict[str, Any]],
    numbers: list[int],
    rng: random.Random,
    tries: int = 300,
) -> list[dict[str, Any]]:
    if len(block) < 2:
        return [dict(q) for q in block]
    best_order = list(block)
    best_adjacent = len(block)
    for _ in range(tries):
        cand = list(block)
        rng.shuffle(cand)
        adj = sum(
            1
            for i in range(1, len(cand))
            if (cand[i].get("sub_category") or "") == (cand[i - 1].get("sub_category") or "")
        )
        if adj < best_adjacent:
            best_adjacent = adj
            best_order = cand
            if adj == 0:
                break
    out = []
    for new_num, q in zip(numbers, best_order):
        q_copy = dict(q)
        q_copy["number"] = new_num
        if q_copy.get("discussion"):
            q_copy["discussion"] = _sync_discussion_alt_number(q_copy["discussion"], new_num)
        out.append(q_copy)
    return out


def shuffle_twk_question_order(questions: list[dict[str, Any]], seed: int = 42) -> list[dict[str, Any]]:
    """Interleave TWK question order (#1-30) so sub-categories are mixed naturally across packages."""
    non_twk = [q for q in questions if q["segment"] != "TWK"]
    twk = [q for q in questions if q["segment"] == "TWK"]
    if len(twk) < 4:
        return questions
    twk_numbers = sorted(q["number"] for q in twk)
    rng = random.Random(seed + 101)
    reordered = _interleave_question_block(twk, twk_numbers, rng)
    return sorted(non_twk + reordered, key=lambda x: x["number"])


def shuffle_tiu_question_order(questions: list[dict[str, Any]], seed: int = 42) -> list[dict[str, Any]]:
    """
    Interleave TIU non-figural (#31-59) across their numbers and independently shuffle
    TIU figural (#60-65) across their numbers so no archetype or answer pattern is locked to a fixed slot.
    """
    non_tiu = [q for q in questions if q["segment"] != "TIU"]
    tiu = [q for q in questions if q["segment"] == "TIU"]
    if len(tiu) < 4:
        return questions

    tiu_fig = [q for q in tiu if is_figural(q)]
    tiu_nonfig = [q for q in tiu if not is_figural(q)]
    rng_nf = random.Random(seed + 202)
    rng_fig = random.Random(seed + 303)

    reordered_nf = _interleave_question_block(
        tiu_nonfig, sorted(q["number"] for q in tiu_nonfig), rng_nf
    )
    reordered_fig = _interleave_question_block(
        tiu_fig, sorted(q["number"] for q in tiu_fig), rng_fig, tries=50
    )
    return sorted(non_tiu + reordered_nf + reordered_fig, key=lambda x: x["number"])


TIU_VERBAL_SUBS = {"Analogi", "Penalaran Induktif", "Silogisme", "Analitis", "Verbal"}
TIU_FIGURAL_SUBS = {"Figural", "Analogi Gambar", "Serial Gambar", "Ketidaksamaan Gambar", "Matriks 3×3", "Penalaran Matriks"}


def _tiu_rumpun(q: dict[str, Any]) -> str:
    sub = (q.get("sub_category") or "").strip()
    if is_figural(q) or sub in TIU_FIGURAL_SUBS:
        return "Figural"
    if sub in TIU_VERBAL_SUBS:
        return "Verbal"
    return "Numerik"


def order_pack_by_blocks(questions: list[dict[str, Any]], seed: int = 42) -> list[dict[str, Any]]:
    """
    Standard CPNS block-grouped ordering:
    - TWK (#1-30): Contiguous blocks per sub_category; block order & intra-block order randomized per seed.
    - TIU (#31-65): Grouped by macro rumpun (Verbal -> Numerik -> Figural); inside Verbal and Numerik,
      grouped into contiguous sub_category blocks with randomized sub-block order & intra-block order;
      Figural grouped at end with randomized puzzle order.
    - TKP (#66-110): Contiguous blocks per sub_category; block order & intra-block order randomized per seed.
    Automatically updates Markdown discussion image alt-text question numbers ('soal XX').
    """
    rng = random.Random(seed)
    out: list[dict[str, Any]] = []

    def group_and_shuffle(seg_qs: list[dict[str, Any]], numbers: list[int]) -> list[dict[str, Any]]:
        buckets: dict[str, list[dict[str, Any]]] = {}
        for q in seg_qs:
            key = (q.get("sub_category") or "").strip() or "Lainnya"
            buckets.setdefault(key, []).append(q)
        block_keys = sorted(buckets.keys())
        rng.shuffle(block_keys)
        ordered: list[dict[str, Any]] = []
        for bk in block_keys:
            items = list(buckets[bk])
            rng.shuffle(items)
            ordered.extend(items)
        result = []
        for new_num, q in zip(numbers, ordered):
            q_copy = dict(q)
            q_copy["number"] = new_num
            if q_copy.get("discussion"):
                q_copy["discussion"] = _sync_discussion_alt_number(q_copy["discussion"], new_num)
            result.append(q_copy)
        return result

    twk_qs = [q for q in questions if q["segment"] == "TWK"]
    if twk_qs:
        out.extend(group_and_shuffle(twk_qs, sorted(q["number"] for q in twk_qs)))

    tiu_qs = [q for q in questions if q["segment"] == "TIU"]
    if tiu_qs:
        tiu_nums = sorted(q["number"] for q in tiu_qs)
        ordered_tiu: list[dict[str, Any]] = []
        for rumpun in ("Verbal", "Numerik", "Figural"):
            r_qs = [q for q in tiu_qs if _tiu_rumpun(q) == rumpun]
            if not r_qs:
                continue
            if rumpun == "Figural":
                items = list(r_qs)
                rng.shuffle(items)
                ordered_tiu.extend(items)
            else:
                buckets: dict[str, list[dict[str, Any]]] = {}
                for q in r_qs:
                    key = (q.get("sub_category") or "").strip() or rumpun
                    buckets.setdefault(key, []).append(q)
                sub_keys = sorted(buckets.keys())
                rng.shuffle(sub_keys)
                for sk in sub_keys:
                    items = list(buckets[sk])
                    rng.shuffle(items)
                    ordered_tiu.extend(items)
        for new_num, q in zip(tiu_nums, ordered_tiu):
            q_copy = dict(q)
            q_copy["number"] = new_num
            if q_copy.get("discussion"):
                q_copy["discussion"] = _sync_discussion_alt_number(q_copy["discussion"], new_num)
            out.append(q_copy)

    tkp_qs = [q for q in questions if q["segment"] == "TKP"]
    if tkp_qs:
        out.extend(group_and_shuffle(tkp_qs, sorted(q["number"] for q in tkp_qs)))

    return sorted(out, key=lambda x: x["number"])


def shuffle_tkp_question_order(questions: list[dict[str, Any]], seed: int = 42) -> list[dict[str, Any]]:
    """
    Interleave TKP question order (#66-110) so topics are mixed like authentic BKN CAT
    (avoiding consecutive topic clumping), while preserving TWK (#1-30) and TIU (#31-65).
    """
    non_tkp = [q for q in questions if q["segment"] != "TKP"]
    tkp = [q for q in questions if q["segment"] == "TKP"]
    if len(tkp) < 6:
        return questions

    tkp_numbers = sorted(q["number"] for q in tkp)
    rng = random.Random(seed)
    reordered_tkp = _interleave_question_block(tkp, tkp_numbers, rng)
    return sorted(non_tkp + reordered_tkp, key=lambda x: x["number"])


def render_markdown_report(source: Path, summary: ValidationSummary) -> str:
    status = "LULUS (0 ERROR)" if not summary.errors else f"GAGAL ({len(summary.errors)} ERROR)"
    ref_label = f"{summary.ref_pack_count} paket referensi (Packet 1–{summary.ref_pack_count})" if summary.ref_pack_count else "tanpa referensi"
    lines = [
        f"# Audit Quality Gate — `{source.name}`",
        "",
        f"- **Status:** **{status}**",
        f"- **Total Soal:** `{summary.total_questions}` ({summary.segment_counts})",
        f"- **Rasio Opsi Kunci Terpanjang:** `{summary.longest_correct_ratio*100:.1f}%` *(target `<= 35%`)*",
        f"- **Kemiripan Maksimum vs {ref_label}:** `{summary.max_ref_similarity*100:.1f}%` *(batas TWK/TKP `< 50%`, TIU `< 85%`)*",
        f"- **Kemiripan Maksimum Internal:** `{summary.max_internal_similarity*100:.1f}%` *(batas `< 55%`)*",
        "",
        "## Distribusi Kunci Jawaban (Non-Figural)",
        "",
        "| Segmen | A | B | C | D | E |",
        "| :--- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for seg in ("TWK", "TIU", "TKP"):
        d = summary.key_distribution.get(seg)
        if d:
            lines.append(f"| {seg} | {d['A']} | {d['B']} | {d['C']} | {d['D']} | {d['E']} |")

    lines.append("")
    lines.append(f"## Hard Errors ({len(summary.errors)})")
    if not summary.errors:
        lines.append("- Tidak ada error keras.")
    else:
        for e in summary.errors:
            prefix = f"Soal #{e.number}" if e.number is not None else "Paket"
            lines.append(f"- **[{e.code}]** {prefix}: {e.message}")

    lines.append("")
    lines.append(f"## Warnings ({len(summary.warnings)})")
    if not summary.warnings:
        lines.append("- Tidak ada peringatan.")
    else:
        for w in summary.warnings:
            prefix = f"Soal #{w.number}" if w.number is not None else "Paket"
            lines.append(f"- **[{w.code}]** {prefix}: {w.message}")
    lines.append("")
    return "\n".join(lines)


def _strip_answers(q: dict[str, Any]) -> dict[str, Any]:
    return {
        "number": q["number"],
        "segment": q["segment"],
        "sub_category": q["sub_category"],
        "content": q["content"],
        "image_url": q["image_url"],
        "options": [
            {
                "label": o["label"],
                "content": o["content"],
                "image_url": o.get("image_url"),
            }
            for o in q["options"]
        ],
    }


def _extract_key_entry(q: dict[str, Any]) -> dict[str, Any]:
    best = [o["label"] for o in q["options"] if o["score"] == 5]
    return {
        "number": q["number"],
        "sub_category": q["sub_category"],
        "answer_key": best[0] if len(best) == 1 else best,
        "discussion": q["discussion"],
    }


def export_blind_audit_bundles(questions: list[dict[str, Any]], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    twk = [q for q in questions if q["segment"] == "TWK"]
    tiu_nonfig = [q for q in questions if q["segment"] == "TIU" and not is_figural(q)]
    tiu_fig = [q for q in questions if q["segment"] == "TIU" and is_figural(q)]
    tkp = [q for q in questions if q["segment"] == "TKP"]

    bundles = {
        "audit_01_twk.json": twk,
        "audit_02_tiu_blind.json": [_strip_answers(q) for q in tiu_nonfig],
        "audit_02_tiu_key.json": [_extract_key_entry(q) for q in tiu_nonfig],
        "audit_03_figural_blind.json": [_strip_answers(q) for q in tiu_fig],
        "audit_03_figural_key.json": [_extract_key_entry(q) for q in tiu_fig],
        "audit_04_tkp.json": tkp,
    }
    for fname, payload in bundles.items():
        (out_dir / fname).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="TOCPNS Question Pack Quality Gate & Exporter")
    parser.add_argument("input_file", help="Path ke file JSON, CSV, atau XLSX paket soal.")
    parser.add_argument("--partial", action="store_true", help="Mode batch parsial (tidak wajib 110 soal penuh).")
    parser.add_argument("--profile", choices=["legacy", "skd-2026"], default="legacy",
                        help="Gunakan skd-2026 untuk memeriksa label dan cakupan simulasi kebutuhan umum.")
    parser.add_argument("--no-ref", action="store_true", help="Lewati cek kemiripan terhadap seluruh paket referensi.")
    parser.add_argument("--similarity-threshold", type=float, default=0.50, help="Ambang batas kemiripan TWK/TKP terhadap referensi (default 0.50; TIU otomatis < 0.85).")
    parser.add_argument("--shuffle", action="store_true", help="Acak posisi opsi A-E non-figural secara seimbang (500x) & remap pembahasan.")
    parser.add_argument("--group-by-blocks", action="store_true", help="Kelompokkan TWK per blok (urutan blok acak), TIU per rumpun Verbal->Numerik->Figural (sub-blok utuh, urutan acak), dan TKP per blok aspek (urutan blok acak).")
    parser.add_argument("--shuffle-twk-order", action="store_true", help="Acak penuh urutan nomor soal TWK (#1-30).")
    parser.add_argument("--shuffle-tiu-order", action="store_true", help="Acak penuh urutan nomor soal TIU non-figural (#31-59) dan figural (#60-65).")
    parser.add_argument("--shuffle-tkp-order", action="store_true", help="Acak penuh urutan nomor soal TKP (#66-110).")
    parser.add_argument("--shuffle-all-orders", action="store_true", help="Acak penuh urutan nomor soal di dalam TWK, TIU, dan TKP sekaligus.")
    parser.add_argument("--seed", type=int, default=42, help="Random seed deterministik untuk --shuffle dan pengurutan blok/soal.")
    parser.add_argument("--export-json", help="Opsional: path keluaran JSON final setelah shuffle.")
    parser.add_argument("--export-csv", help="Path keluaran CSV siap import TOCPNS.")
    parser.add_argument("--export-xlsx", help="Path keluaran XLSX siap import TOCPNS (sheet 'Impor').")
    parser.add_argument("--report", help="Path keluaran laporan audit Markdown.")
    parser.add_argument("--export-blind-audit", help="Direktori keluaran 6 berkas JSON untuk Review Silang Beda Model.")
    args = parser.parse_args()

    source = Path(args.input_file)
    if not source.exists():
        print(f"[ERROR] File tidak ditemukan: {source}", file=sys.stderr)
        return 2

    questions = load_questions(source)

    ref_questions: list[tuple[str, dict[str, Any]]] = []
    ref_pack_count = 0
    if not args.no_ref:
        resolved_source = source.resolve()
        source_parents = {resolved_source.parent, resolved_source.parent.parent}
        for ref_path in discover_default_references():
            resolved_ref = ref_path.resolve()
            if not ref_path.exists() or resolved_ref == resolved_source:
                continue
            # Avoid self-comparing a generated draft/batch/export against its own package folder's *-final.json
            if "generated" in resolved_ref.parts and resolved_ref.parent in source_parents:
                continue
            # Use folder name like 'Packet 10' or 'gen02' for readable error messages
            pkt_label = next((p for p in ref_path.parts if p.lower().startswith("packet ")), ref_path.parent.name)
            ref_pack_count += 1
            for rq in load_questions(ref_path):
                ref_questions.append((pkt_label, rq))

    if args.group_by_blocks:
        questions = order_pack_by_blocks(questions, seed=args.seed)
    else:
        if args.shuffle_all_orders or args.shuffle_twk_order:
            questions = shuffle_twk_question_order(questions, seed=args.seed)

        if args.shuffle_all_orders or args.shuffle_tiu_order:
            questions = shuffle_tiu_question_order(questions, seed=args.seed)

        if args.shuffle_all_orders or args.shuffle_tkp_order:
            questions = shuffle_tkp_question_order(questions, seed=args.seed)

    if args.shuffle:
        questions = shuffle_pack_in_memory(questions, seed=args.seed)

    summary = validate_pack(
        questions,
        partial=args.partial,
        profile=args.profile,
        reference_questions=ref_questions,
        ref_pack_count=ref_pack_count,
        similarity_threshold=args.similarity_threshold,
    )

    print(f"=== TOCPNS Quality Gate: {source.name} ===")
    print(f"Total soal      : {summary.total_questions} {summary.segment_counts}")
    print(f"Distribusi kunci: {summary.key_distribution}")
    print(f"Opsi kunci terpanjang: {summary.longest_correct_ratio*100:.1f}% (target <= 35%)")
    print(f"Max similarity vs {ref_pack_count} paket ref: {summary.max_ref_similarity*100:.1f}% (batas TWK/TKP < {args.similarity_threshold*100:.0f}%, TIU < 85%)")
    print(f"Max similarity internal        : {summary.max_internal_similarity*100:.1f}% (batas < 55%)")
    print(f"Hard Errors: {len(summary.errors)} | Warnings: {len(summary.warnings)}")

    for issue in summary.errors[:25]:
        prefix = f"#{issue.number}" if issue.number is not None else "PACK"
        print(f"  [ERROR:{issue.code}] {prefix} - {issue.message}")
    if len(summary.errors) > 25:
        print(f"  ... dan {len(summary.errors) - 25} error lainnya.")

    for issue in summary.warnings[:15]:
        prefix = f"#{issue.number}" if issue.number is not None else "PACK"
        print(f"  [WARN:{issue.code}]  {prefix} - {issue.message}")
    if len(summary.warnings) > 15:
        print(f"  ... dan {len(summary.warnings) - 15} warning lainnya.")

    if args.report:
        rp = Path(args.report)
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(render_markdown_report(source, summary), encoding="utf-8")
        print(f"Laporan audit disimpan ke: {rp}")

    if args.export_blind_audit:
        audit_dir = Path(args.export_blind_audit)
        export_blind_audit_bundles(questions, audit_dir)
        print(f"Paket Review Silang Beda Model (6 berkas) disimpan ke: {audit_dir}")

    if args.export_json:
        jp = Path(args.export_json)
        jp.parent.mkdir(parents=True, exist_ok=True)
        jp.write_text(json.dumps({"questions": questions}, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Ekspor JSON: {jp}")

    if args.export_csv or args.export_xlsx:
        df = to_dataframe(questions)
        if args.export_csv:
            cp = Path(args.export_csv)
            cp.parent.mkdir(parents=True, exist_ok=True)
            df.to_csv(cp, index=False, encoding="utf-8-sig")
            print(f"Ekspor CSV: {cp}")
        if args.export_xlsx:
            xp = Path(args.export_xlsx)
            xp.parent.mkdir(parents=True, exist_ok=True)
            with pd.ExcelWriter(xp, engine="openpyxl") as writer:
                df.to_excel(writer, sheet_name="Impor", index=False)
            print(f"Ekspor XLSX (sheet 'Impor'): {xp}")

    return 0 if not summary.errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
