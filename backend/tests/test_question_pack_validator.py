"""Unit tests for hardened P2 anti-bias, EYD V, KBBI VI, Figural v2.0, and streak guards in validate_question_pack.py & shuffle_answers.py."""
from __future__ import annotations

import random
import sys
from pathlib import Path

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import shuffle_answers as shuf  # noqa: E402
import validate_question_pack as vqp  # noqa: E402


def _make_twk(num: int, best_idx: int, opt_texts: list[str], *, sub_cat: str = "Integritas") -> dict:
    labels = ["A", "B", "C", "D", "E"]
    best_lbl = labels[best_idx]
    return {
        "id": f"twk-{num:03d}",
        "number": num,
        "segment": "TWK",
        "sub_category": sub_cat,
        "content": f"Kasus integritas unik nomor {num} di instansi daerah tertentu.",
        "image_url": None,
        "discussion": f"Jawaban yang benar adalah **Opsi {best_lbl}**. Penjelasan kasus nomor {num}.",
        "options": [
            {"label": lbl, "content": opt_texts[i], "score": 5 if i == best_idx else 0, "image_url": None}
            for i, lbl in enumerate(labels)
        ],
    }


def _make_tkp(num: int, texts_by_score: dict[int, str], order: tuple[int, ...] = (5, 4, 3, 2, 1)) -> dict:
    labels = ["A", "B", "C", "D", "E"]
    opts = [
        {"label": labels[i], "content": texts_by_score[sc], "score": sc, "image_url": None}
        for i, sc in enumerate(order)
    ]
    best_lbl = next(o["label"] for o in opts if o["score"] == 5)
    disc_lines = [f"Jawaban dengan skor tertinggi adalah **Opsi {best_lbl}** (5 poin).", ""]
    for o in sorted(opts, key=lambda x: -x["score"]):
        disc_lines.append(f"- **Opsi {o['label']} ({o['score']} poin):** Alasan spesifik konteks kasus nomor {num}.")
    return {
        "id": f"tkp-{num:03d}",
        "number": num,
        "segment": "TKP",
        "sub_category": "Pelayanan Publik",
        "content": f"Skenario layanan publik unik nomor {num} untuk uji psikometris.",
        "image_url": None,
        "discussion": "\n".join(disc_lines),
        "options": opts,
    }


def test_latex_rupiah_detected_in_block_math():
    errs, warns = vqp.check_latex("Hitung:\n\n$$\n\\text{Rp}128.000 \\times 2 = \\text{Rp}256.000\n$$")
    assert not errs
    assert any("$$" in w for w in warns)


def test_discussion_image_question_numbers_follow_renumbering():
    question = _make_twk(4, 0, ["Membuka rapat", "Menutup loket", "Meninjau laporan", "Mengantar surat", "Memanggil saksi"])
    discussion = (
        "Lihat soal nomor 17. ![Diagram pembahasan soal #17](https://example.org/17.png) "
        "![Diagram pola dua larik soal nomor 19](https://example.org/19.png) "
        "![Pola kali 2 pada soal no. 04](https://example.org/4.png)"
    )
    question["discussion"] += "\n" + discussion
    assert "discussion_alt_number_mismatch" in {
        issue.code for issue in vqp.validate_pack([question], partial=True).warnings
    }
    question["discussion"] = vqp._sync_discussion_alt_number(question["discussion"], 4)
    assert discussion.replace("soal #17]", "soal #4]").replace("soal nomor 19]", "soal nomor 4]") in question["discussion"]
    assert "discussion_alt_number_mismatch" not in {
        issue.code for issue in vqp.validate_pack([question], partial=True).warnings
    }


def test_figural_legacy_composite_warns():
    q = {
        "id": "fig-60",
        "number": 60,
        "segment": "TIU",
        "sub_category": "Figural",
        "content": "Pilih gambar lanjutan.",
        "image_url": "https://example.supabase.co/storage/v1/object/public/exam-assets/q60_figural.png",
        "discussion": "Jawaban yang benar adalah **Opsi A**.",
        "options": [
            {"label": lbl, "content": f"Gambar {lbl}", "score": 5 if lbl == "A" else 0, "image_url": None}
            for lbl in "ABCDE"
        ],
    }
    summary = vqp.validate_pack([q], partial=True)
    assert any(w.code == "figural_legacy_composite" for w in summary.warnings)


def test_kbbi_eyd_guard_catches_typos_and_ignores_italic_english():
    q_bad = _make_twk(
        1,
        0,
        [
            "mendukung komunitas pengrajin lokal secara adil",
            "menolak ajakan tidak transparan dari rekan kerja",
            "melaporkan potensi konflik kepentingan secara tertulis",
            "menjaga tata kelola arsip instansi dengan tertib",
            "mengutamakan pelayanan publik secara akuntabel",
        ],
    )
    q_ok = _make_twk(
        2,
        1,
        [
            "menjalankan prosedur layanan sesuai aturan berlaku",
            "menghormati hak hidup sebagai prinsip hukum utama",
            "menyampaikan laporan kerja tepat pada waktunya",
            "menjaga kerahasiaan dokumen instansi pemerintah",
            "melayani pemohon tanpa membeda-bedakan golongan",
        ],
    )
    q_ok["discussion"] = "Jawaban yang benar adalah **Opsi B**. Prinsip *non-derogable rights* wajib dilindungi."
    s_bad = vqp.validate_pack([q_bad], partial=True)
    s_ok = vqp.validate_pack([q_ok], partial=True)
    assert any(w.code == "kbbi_eyd_nonstandard" for w in s_bad.warnings)
    assert not any(w.code == "kbbi_eyd_nonstandard" for w in s_ok.warnings)


def test_twk_reverse_and_forward_length_bias_detected():
    rev_qs = [
        _make_twk(
            i,
            i % 5,
            [
                "jawaban singkat tepat" if j == i % 5 else f"pengecoh nomor {i} pilihan {j} yang ditulis jauh lebih panjang bertele-tele sekali"
                for j in range(5)
            ],
        )
        for i in range(1, 21)
    ]
    fwd_qs = [
        _make_twk(
            i,
            i % 5,
            [
                f"jawaban benar nomor {i} pilihan {j} yang sangat panjang rinci komprehensif mendalam sekali"
                if j == i % 5
                else "pengecoh pendek biasa"
                for j in range(5)
            ],
        )
        for i in range(1, 21)
    ]
    assert any(w.code == "twk_reverse_length_bias" for w in vqp.validate_pack(rev_qs, partial=True).warnings)
    assert any(w.code == "twk_forward_length_bias" for w in vqp.validate_pack(fwd_qs, partial=True).warnings)


def test_tkp_reverse_length_excuse_comma_splice_and_open_vocab_detected():
    biased_tkp = []
    for i in range(1, 26):
        biased_tkp.append(
            _make_tkp(
                65 + i,
                {
                    5: f"Menyelesaikan perkara {i} secara terbuka bersama mitra dan warga.",
                    4: f"Menjelaskan prosedur perkara {i} kepada pemohon dengan ramah, karena antrean sedang cukup padat hari ini.",
                    3: f"Mencatat laporan perkara {i} di buku register, yang menjadi kewajiban Anda, untuk ditinjau minggu depan nanti.",
                    2: f"Agar jadwal kerja harian tidak terganggu, menunda pemeriksaan berkas perkara {i} sampai rekan unit lain kembali bertugas.",
                    1: f"Karena keterbatasan petugas loket hari ini, meminta pemohon perkara {i} datang kembali pada hari kerja berikutnya saja.",
                },
                order=(5, 4, 3, 2, 1),
            )
        )
    summary = vqp.validate_pack(biased_tkp, partial=True)
    codes = {w.code for w in summary.warnings}
    assert "tkp_reverse_length_bias" in codes
    assert "tkp_excuse_starter_bias" in codes
    assert "tkp_comma_splice" in codes
    assert "tkp_eyd_comma" in codes
    assert "tkp_open_vocab_lexical_tell" in codes
    assert "tkp_conjunction_pair_bias" in codes


def test_shuffle_dataframe_guarantees_max_streak_le_2_and_accounts_for_figural():
    rows = []
    # 29 non-figural TIU + 6 figural TIU (fixed keys C, C, D, A, E, B)
    for num in range(31, 60):
        rows.append(
            {
                "number": num,
                "segment": "TIU",
                "sub_category": "Berhitung",
                "content": f"Hitung soal {num}",
                "discussion": "Jawaban yang benar adalah **Opsi A**.",
                "option_a": "10",
                "score_a": 5,
                "option_b": "20",
                "score_b": 0,
                "option_c": "30",
                "score_c": 0,
                "option_d": "40",
                "score_d": 0,
                "option_e": "50",
                "score_e": 0,
            }
        )
    fig_keys = ["C", "C", "D", "A", "E", "B"]
    for idx, fk in enumerate(fig_keys, 60):
        row = {
            "number": idx,
            "segment": "TIU",
            "sub_category": "Figural",
            "content": f"Figural {idx}",
            "discussion": f"Jawaban yang benar adalah **Opsi {fk}**.",
        }
        for ltr in "abcde":
            row[f"option_{ltr}"] = ""
            row[f"score_{ltr}"] = 5 if ltr.upper() == fk else 0
        rows.append(row)

    df = pd.DataFrame(rows)
    shuffled = shuf.shuffle_dataframe(df, seed=77)
    all_keys = []
    for _, r in shuffled.iterrows():
        all_keys.append(max("ABCDE", key=lambda letter: int(r[f"score_{letter.lower()}"])))
    # Check full 35 TIU distribution spread <= 1 (exact 7-7-7-7-7!) and max_streak <= 2
    counts = {letter: all_keys.count(letter) for letter in "ABCDE"}
    assert max(counts.values()) - min(counts.values()) <= 1, f"Unbalanced TIU keys: {counts}"
    max_st, cur = 1, 1
    for i in range(1, len(all_keys)):
        cur = cur + 1 if all_keys[i] == all_keys[i - 1] else 1
        max_st = max(max_st, cur)
    assert max_st <= 2, f"Streak > 2 detected: {all_keys}"


def test_skewed_fixed_keys_leave_all_movable_slots_available():
    keys = shuf._balanced_key_sequence(3, random.Random(1), fixed_counts={"A": 6})
    assert len(keys) == len(set(keys)) == 3
    assert "A" not in keys


def test_skd_2026_checks_topics_per_segment_and_allows_partial_batches():
    legacy = _make_twk(1, 0, list("abcde"), sub_cat="Pilar Negara")
    assert not vqp.validate_pack([legacy], partial=True).errors
    result = vqp.validate_pack([legacy], partial=True, profile="skd-2026")
    assert {e.code for e in result.errors} == {"topic_outside_2026"}
    legacy["sub_category"] = "Empat Konsensus Kebangsaan"
    assert not vqp.validate_pack([legacy], partial=True, profile="skd-2026").errors
    result = vqp.validate_pack([legacy], profile="skd-2026")
    missing = [e.message for e in result.errors if e.code == "missing_2026_topics"]
    assert len(missing) == 3
    assert any("Penalaran Induktif" in message for message in missing)


def test_skd_2026_matrix_stays_with_fixed_image_answers_and_induction_with_verbal():
    matrix = {"sub_category": "Penalaran Matriks"}
    assert vqp.is_figural(matrix)
    assert matrix["sub_category"] in shuf.EXCLUDED_SUB_CATS
    assert matrix["sub_category"] in vqp.TIU_FIGURAL_SUBS
    assert vqp._tiu_rumpun(matrix) == "Figural"
    assert vqp._tiu_rumpun({"sub_category": "Penalaran Induktif"}) == "Verbal"


def test_regression_guards_catch_truncation_ocr_bold_dup_obsolete_and_induktif_bias():
    # 1. Truncated discussion + OCR + obsolete term + duplicate word
    bad = _make_twk(1, 0, ["Opsi A cukup panjang.", "Opsi B cukup panjang.", "Opsi C cukup panjang.", "Opsi D cukup panjang.", "Opsi E cukup panjang."], sub_cat="Empat Konsensus Kebangsaan")
    bad["content"] = "Makna kata bercetak tebal menurut I-JUD 1945 dan pilar negara adalah?"
    bad["discussion"] = "Jawaban yang benar adalah **Opsi A**. Pola searah arah jarum jam serta."
    res = vqp.validate_pack([bad], partial=True, profile="skd-2026")
    err_codes = {e.code for e in res.errors}
    warn_codes = {w.code for w in res.warnings}
    assert {"truncated_discussion", "ocr_corruption", "bold_ref_missing_markup"} <= err_codes
    assert {"duplicate_word_typo", "obsolete_2026_terms"} <= warn_codes

    # 2. Penalaran Induktif extreme length bias (4/4 shortest)
    ind_qs = []
    for i in range(1, 5):
        ind_qs.append({
            "number": i,
            "segment": "TIU",
            "sub_category": "Penalaran Induktif",
            "content": f"Pengamatan induktif nomor {i} di tiga lokasi berbeda menunjukkan pola yang menarik untuk diuji.",
            "options": [
                {"label": "A", "content": "Kunci sangat pendek.", "score": 5},
                {"label": "B", "content": "Pengecoh pertama sengaja dibuat jauh lebih panjang daripada opsi kunci.", "score": 0},
                {"label": "C", "content": "Pengecoh kedua juga jauh lebih panjang daripada opsi kunci jawaban.", "score": 0},
                {"label": "D", "content": "Pengecoh ketiga dibuat panjang untuk menguji deteksi bias terbalik.", "score": 0},
                {"label": "E", "content": "Pengecoh keempat tetap jauh lebih panjang daripada opsi kunci asli.", "score": 0},
            ],
            "discussion": "Jawaban yang benar adalah **Opsi A**. Opsi A paling didukung data pengamatan.",
        })
    res_ind = vqp.validate_pack(ind_qs, partial=True, profile="skd-2026")
    assert any(w.code == "induktif_length_bias" for w in res_ind.warnings)

    # 3. Key-only trailing period giveaway on TKP/TWK
    mp = _make_twk(2, 0, ["Opsi A dengan titik.", "Opsi B tanpa titik", "Opsi C tanpa titik", "Opsi D tanpa titik", "Opsi E tanpa titik"], sub_cat="Nasionalisme")
    res_mp = vqp.validate_pack([mp], partial=True, profile="skd-2026")
    assert any(w.code == "mixed_option_period" for w in res_mp.warnings)


def test_equivalent_math_options_guard_catches_algebraic_duplicates():
    cases = [
        (["$A>B$", "$A=B$", "$A-B>0$", "$A-B<0$", "$B-A>250{.}000$"], 3),
        (["$X=Y$", "$X<Y$", "$-X<Y$", "$-X>Y$", "$X>-Y$"], 3),
        (["$X<Y$", "$0{,}5X=Y$", "$2X=3Y$", "$X>Y$", "$X=1{,}5Y$"], 3),
        (["$A = B$", "$A > B$", "$A < B$", "$2A = B$", "$2A = 2B$"], 1),
        (["$X=Y$", "$X>2Y$", "$X<\\frac{1}{2}Y$", "$X>Y$", "$2X<Y$"], 3),
    ]
    for idx, (opts, key_idx) in enumerate(cases, 1):
        q = {
            "number": idx,
            "segment": "TIU",
            "sub_category": "Perbandingan Kuantitatif",
            "content": "Tentukan hubungan antara dua kuantitas berikut.",
            "options": [
                {"label": "ABCDE"[i], "content": opts[i], "score": 5 if i == key_idx else 0}
                for i in range(5)
            ],
            "discussion": f"Jawaban yang benar adalah **Opsi {'ABCDE'[key_idx]}**.\n\n1. Perbandingan langsung.",
        }
        res = vqp.validate_pack([q], partial=True, profile="skd-2026")
        assert any(e.code == "equivalent_math_options" for e in res.errors), f"Case {idx} missed: {opts}"

    clean_q = {
        "number": 9,
        "segment": "TIU",
        "sub_category": "Perbandingan Kuantitatif",
        "content": "Tentukan hubungan antara X dan Y.",
        "options": [
            {"label": "A", "content": "$X > Y$", "score": 5},
            {"label": "B", "content": "$X < Y$", "score": 0},
            {"label": "C", "content": "$X = Y$", "score": 0},
            {"label": "D", "content": "$2X = 3Y$", "score": 0},
            {"label": "E", "content": "$X = 2Y$", "score": 0},
        ],
        "discussion": "Jawaban yang benar adalah **Opsi A**.\n\n1. Diperoleh X lebih besar dari Y.",
    }
    res_clean = vqp.validate_pack([clean_q], partial=True, profile="skd-2026")
    assert not any(e.code == "equivalent_math_options" for e in res_clean.errors)


def test_split_sub_category_blocks_warns_on_fragmented_full_pack():
    qs = []
    # 30 TWK contiguous
    twk_plan = [("Nasionalisme", 6), ("Integritas", 5), ("Bela Negara", 5), ("Empat Konsensus Kebangsaan", 8), ("Bahasa Indonesia", 6)]
    num = 1
    for sub, cnt in twk_plan:
        for _ in range(cnt):
            qs.append(_make_twk(num, num % 5, [f"Opsi A soal {num} cukup", f"Opsi B soal {num} cukup", f"Opsi C soal {num} cukup", f"Opsi D soal {num} cukup", f"Opsi E soal {num} cukup"], sub_cat=sub))
            num += 1
    # 35 TIU with Deret Angka intentionally split across Berhitung
    tiu_subs = (
        ["Penalaran Induktif"] * 4
        + ["Silogisme"] * 4
        + ["Analitis"] * 4
        + ["Deret Angka"] * 2
        + ["Berhitung"] * 4
        + ["Deret Angka"] * 1
        + ["Perbandingan Kuantitatif"] * 4
        + ["Soal Cerita"] * 6
        + ["Analogi Gambar"] * 2
        + ["Serial Gambar"] * 2
        + ["Penalaran Matriks"] * 2
    )
    for sub in tiu_subs:
        is_f = sub in ("Analogi Gambar", "Serial Gambar", "Penalaran Matriks")
        key_idx = num % 5
        qs.append({
            "number": num,
            "segment": "TIU",
            "sub_category": sub,
            "content": f"Soal TIU {num} untuk uji blok.",
            "image_url": "https://example.com/s.png" if is_f else None,
            "options": [
                {"label": "ABCDE"[i], "content": "" if is_f else f"Nilai {num}-{i}", "score": 5 if i == key_idx else 0, "image_url": f"https://example.com/o{i}.png" if is_f else None}
                for i in range(5)
            ],
            "discussion": f"Jawaban yang benar adalah **Opsi {'ABCDE'[key_idx]}**.\n\n1. Langkah uji.",
        })
        num += 1
    # 45 TKP contiguous
    tkp_plan = [
        ("Pelayanan Publik", 9), ("Jejaring Kerja", 8), ("Sosial Budaya", 7),
        ("Adaptasi terhadap Perkembangan Teknologi Informasi dan Komunikasi", 7),
        ("Profesionalisme", 7), ("Anti Radikalisme", 7),
    ]
    for sub, cnt in tkp_plan:
        for _ in range(cnt):
            qs.append({
                "number": num,
                "segment": "TKP",
                "sub_category": sub,
                "content": f"Kasus TKP {num} untuk uji blok.",
                "options": [
                    {"label": "ABCDE"[i], "content": f"Menjalankan langkah kerja {num} varian {i}.", "score": ((i + num) % 5) + 1}
                    for i in range(5)
                ],
                "discussion": f"Jawaban dengan skor tertinggi adalah **Opsi {'ABCDE'[(4 - num) % 5]}** (5 poin).",
            })
            num += 1
    res = vqp.validate_pack(qs, partial=False, profile="skd-2026")
    assert any(w.code == "split_sub_category_blocks" and "Deret Angka" in w.message for w in res.warnings)


def test_shuffle_remap_discussion_handles_ampersand_and_slash_lists():
    mapping = {"A": "D", "B": "C", "C": "E", "D": "B", "E": "A"}
    disc = (
        "Jawaban yang benar adalah **Opsi C**.\n\n"
        "- **Opsi A & B:** Keliru.\n"
        "- **Opsi D, A, & E:** Keliru juga.\n"
        "- **Opsi B/D:** Salah."
    )
    out = shuf.remap_discussion(disc, mapping)
    assert "Jawaban yang benar adalah **Opsi E**." in out
    assert "- **Opsi D & C:** Keliru." in out
    assert "- **Opsi B, D, & A:** Keliru juga." in out
    assert "- **Opsi C/B:** Salah." in out


def test_validator_catches_discussion_option_list_collision():
    q_dup = _make_twk(1, 2, ["Satu", "Dua", "Tiga", "Empat", "Lima"])
    q_dup["discussion"] = (
        "Jawaban yang benar adalah **Opsi C**.\n\n"
        "- **Opsi B & B:** Duplikat huruf.\n"
        "- **Opsi D & C:** Keliru menyebut kunci C."
    )
    res = vqp.validate_pack([q_dup], partial=True)
    collision_errs = [e for e in res.errors if e.code == "discussion_option_list_collision"]
    assert len(collision_errs) == 2


