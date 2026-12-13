/**
 * Unified PDF generator CLI for TOCPNS SKD guides (TIU, TWK, TKP).
 *
 * Usage:
 *   node frontend/scripts/generate-guide.mjs --guide tiu|twk|tkp|all [--output <path>]
 */

import path from "node:path";
import { FRONTEND_DIR, renderGuidePdf } from "./lib/pdf-guide-engine.mjs";
import { renderTiuDiagram } from "./lib/diagrams/tiu.mjs";
import { renderTwkDiagram } from "./lib/diagrams/twk.mjs";
import { renderTkpDiagram } from "./lib/diagrams/tkp.mjs";

export const GUIDE_CONFIGS = {
  tiu: {
    id: "tiu",
    docTag: "PANDUAN TIU 2026",
    coverLead:
      "Ringkasan pola cepat, contoh langkah demi langkah, dan latihan untuk 10 sub-materi TIU CPNS 2026.",
    formulaBoxLabel: "POLA CEPAT",
    ctaHead: "Uji kecepatanmu di simulasi CAT asli.",
    ctaBody:
      "Kerjakan Tryout SKD CPNS 2026 gratis (110 soal, timer 100 menit, pembahasan langkah demi langkah) di",
    sourcePath: path.join(FRONTEND_DIR, "src", "content", "tiu-guide.json"),
    defaultOutput: path.join(FRONTEND_DIR, "public", "panduan", "cara-cepat-tiu-cpns.pdf"),
    renderDiagram: renderTiuDiagram,
    colors: {
      ink: "#15213A",
      muted: "#4D5B75",
      accent: "#4033A0",
      accentSoft: "#6358C7",
      teal: "#0F766E",
      pale: "#F1EFFF",
      paleBorder: "#D5CEF7",
      formulaBg: "#F5F4FF",
      stepBar: "#DCD7FA",
      line: "#D7DBE7",
      paper: "#F7F8FC",
      tierBestBg: "#F0FDFA",
      tierBestBorder: "#99F6E4",
      tierBestBadge: "#0F766E",
    },
  },
  twk: {
    id: "twk",
    docTag: "PANDUAN TWK 2026",
    coverLead:
      "Lima bidang TWK sesuai KepmenPANRB 674/2026. Pelajari 12 contoh, jawab soal singkat tiap bab, lalu uji dua pilihan terdekat dalam 6 sesi berisi 60 soal latihan mandiri.",
    formulaBoxLabel: "PETA KONSEP & ATURAN KUNCI",
    ctaHead: "Bandingkan alasan di balik kelima pilihan.",
    ctaBody:
      "Kerjakan versi interaktif dengan urutan acak dan ulangi soal yang salah di",
    reviewTip: "Seperti pada TIU, cek cara berpikir saat latihan. Untuk TWK, catat penyebab tiap kesalahan atau tebakan. Apakah kamu lupa fakta, salah menangkap perintah, atau menarik simpulan terlalu jauh? Tulis satu perubahan pada kasus yang membuat pilihan kedua tepat. Ulangi beberapa hari kemudian, lalu uji dengan kasus baru.",
    ctaPath: "tocpns.my.id/panduan/latihan-twk",
    practicePath: path.join(FRONTEND_DIR, "src", "content", "twk-practice.json"),
    sourcePath: path.join(FRONTEND_DIR, "src", "content", "twk-guide.json"),
    defaultOutput: path.join(FRONTEND_DIR, "public", "panduan", "cara-cepat-twk-cpns.pdf"),
    renderDiagram: renderTwkDiagram,
    colors: {
      ink: "#15213A",
      muted: "#4D5B75",
      accent: "#9F1239",
      accentSoft: "#BE123C",
      teal: "#0F766E",
      pale: "#FFF1F2",
      paleBorder: "#FECDD3",
      formulaBg: "#FFF5F6",
      stepBar: "#FDA4AF",
      line: "#D7DBE7",
      paper: "#F8F9FC",
      tierBestBg: "#ECFDF5",
      tierBestBorder: "#A7F3D0",
      tierBestBadge: "#047857",
    },
  },
  tkp: {
    id: "tkp",
    docTag: "PANDUAN TKP 2026",
    coverLead:
      "Kompas keputusan Skor 5 vs Skor 4, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP sesuai KepmenPANRB 674/2026.",
    formulaBoxLabel: "KOMPAS SKOR 5",
    ctaHead: "Targetkan skor TKP ≥ 190 di simulasi CAT asli.",
    ctaBody:
      "Latih ritme 45 soal TKP dalam 35 menit lengkap dengan pembobotan 1–5 dan bedah alasan tiap opsi di",
    sourcePath: path.join(FRONTEND_DIR, "src", "content", "tkp-guide.json"),
    defaultOutput: path.join(FRONTEND_DIR, "public", "panduan", "cara-cepat-tkp-cpns.pdf"),
    renderDiagram: renderTkpDiagram,
    colors: {
      ink: "#15213A",
      muted: "#4D5B75",
      accent: "#0F766E",
      accentSoft: "#0D9488",
      teal: "#0F766E",
      pale: "#F0FDFA",
      paleBorder: "#99F6E4",
      formulaBg: "#F2FBF9",
      stepBar: "#5EEAD4",
      line: "#D7DBE7",
      paper: "#F7F9FB",
      tierBestBg: "#ECFDF5",
      tierBestBorder: "#6EE7B7",
      tierBestBadge: "#0F766E",
    },
  },
};

function parseArgs(argv) {
  let guide = "all";
  let output = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--guide" && argv[i + 1]) {
      guide = argv[i + 1].toLowerCase();
      i += 1;
    } else if (argv[i] === "--output" && argv[i + 1]) {
      output = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { guide, output };
}

export async function runGuideGenerator(guide, output = null) {
  const targets = guide === "all" ? ["tiu", "twk", "tkp"] : [guide];
  if (targets.length > 1 && output) {
    throw new Error("--output can only be used with a single --guide target.");
  }
  for (const id of targets) {
    const config = GUIDE_CONFIGS[id];
    if (!config) {
      throw new Error(`Unknown guide "${id}". Expected one of: tiu, twk, tkp, all.`);
    }
    await renderGuidePdf(config, { output: output || config.defaultOutput });
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isMain) {
  const { guide, output } = parseArgs(process.argv.slice(2));
  runGuideGenerator(guide, output).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
