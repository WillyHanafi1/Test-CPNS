/**
 * Render the public TIU CPNS guide PDF with real KaTeX math typesetting and
 * crisp vector SVG diagrams using Playwright Chromium.
 *
 * Usage:
 *   node frontend/scripts/generate-tiu-guide.mjs [--output <path>]
 */

import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const katex = require("katex");
const { chromium } = require("playwright");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIR = path.resolve(__dirname, "..");
const ROOT_DIR = path.resolve(FRONTEND_DIR, "..");
const SOURCE_PATH = path.join(FRONTEND_DIR, "src", "content", "tiu-guide.json");
const DEFAULT_OUTPUT = path.join(FRONTEND_DIR, "public", "panduan", "cara-cepat-tiu-cpns.pdf");

const COLORS = {
  ink: "#15213A",
  muted: "#4D5B75",
  accent: "#4033A0",
  accentSoft: "#6358C7",
  teal: "#0F766E",
  pale: "#F1EFFF",
  formulaBg: "#F5F4FF",
  line: "#D7DBE7",
  paper: "#F7F8FC",
};

function parseArgs(argv) {
  let output = DEFAULT_OUTPUT;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--output" && argv[i + 1]) {
      output = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { output };
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Render inline $...$ (and block $$...$$) KaTeX expressions inside a single line.
 */
function renderInlineKatex(line) {
  let out = "";
  let i = 0;
  while (i < line.length) {
    if (line[i] === "$" && line[i + 1] === "$") {
      const end = line.indexOf("$$", i + 2);
      if (end !== -1) {
        const expr = line.slice(i + 2, end);
        out += katex.renderToString(expr, {
          displayMode: true,
          throwOnError: true,
          strict: false,
        });
        i = end + 2;
        continue;
      }
    }
    if (line[i] === "$") {
      const end = line.indexOf("$", i + 1);
      if (end !== -1) {
        const expr = line.slice(i + 1, end);
        const rendered = katex.renderToString(expr, {
          displayMode: false,
          throwOnError: true,
          strict: false,
        });
        // Glue immediately trailing punctuation (e.g. ?, ., ,) so it never orphans on a new line.
        let pEnd = end + 1;
        while (pEnd < line.length && /[.,?!:;)\]”»]/.test(line[pEnd])) {
          pEnd += 1;
        }
        const trailing = line.slice(end + 1, pEnd);
        if (trailing) {
          out += `<span class="math-nowrap">${rendered}${escapeHtml(trailing)}</span>`;
        } else {
          out += rendered;
        }
        i = pEnd;
        continue;
      }
    }
    // Accumulate plain text until next '$'
    const nextDollar = line.indexOf("$", i + 1);
    const sliceEnd = nextDollar === -1 ? line.length : nextDollar;
    out += escapeHtml(line.slice(i, sliceEnd));
    i = sliceEnd;
  }
  return out;
}

/**
 * Render multi-line text with KaTeX.
 * When `stepMode` is true:
 *   - If line 1 ends with ":" (explanation leading into equation lines),
 *     subsequent lines render as indented `.step-eq` lines with a soft left guide bar.
 *   - Otherwise, lines render as evenly weighted stacked `.step-line` rows.
 */
function renderRichText(text, { stepMode = false } = {}) {
  const lines = String(text).split("\n");
  if (lines.length === 1) {
    return renderInlineKatex(lines[0]);
  }
  if (!stepMode) {
    return lines.map((l) => renderInlineKatex(l)).join("<br/>");
  }
  const hasColonLead = lines[0].trim().endsWith(":");
  return lines
    .map((line, idx) => {
      const rendered = renderInlineKatex(line);
      if (idx === 0) {
        return `<span class="step-line">${rendered}</span>`;
      }
      const cls = hasColonLead ? "step-eq" : "step-line step-line-next";
      return `<span class="${cls}">${rendered}</span>`;
    })
    .join("");
}

function buildKatexCss() {
  const katexCssPath = require.resolve("katex/dist/katex.min.css");
  const katexDistDir = path.dirname(katexCssPath);
  const rawCss = fs.readFileSync(katexCssPath, "utf8");
  const fontsDirUrl = pathToFileURL(path.join(katexDistDir, "fonts")).href;
  return rawCss.replaceAll("url(fonts/", `url(${fontsDirUrl}/`);
}

function triangleSvg(cx, cy, filled, stroke = COLORS.accent, size = 7) {
  const pts = `${cx},${cy - size} ${cx - size},${cy + size * 0.78} ${cx + size},${cy + size * 0.78}`;
  return `<polygon points="${pts}" fill="${filled ? stroke : "none"}" stroke="${stroke}" stroke-width="1.35" stroke-linejoin="round"/>`;
}

function renderDiagram(kind) {
  if (!kind) return "";

  if (kind === "venn") {
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 116" width="460" height="112" aria-label="Diagram himpunan silogisme">
          <circle cx="176" cy="58" r="39" fill="#EFEDFF" stroke="${COLORS.accent}" stroke-width="1.3"/>
          <text x="176" y="13" text-anchor="middle" font-size="9.5" font-weight="700" fill="${COLORS.accent}">Punya kartu akses</text>

          <circle cx="178" cy="61" r="23" fill="#FFFFFF" stroke="${COLORS.accent}" stroke-width="1.2"/>
          <text x="180" y="59" text-anchor="middle" font-size="8.6" fill="${COLORS.ink}">Relawan</text>
          <text x="180" y="70" text-anchor="middle" font-size="8.6" fill="${COLORS.ink}">malam</text>

          <circle cx="126" cy="63" r="26" fill="none" stroke="${COLORS.teal}" stroke-width="1.4" stroke-dasharray="4 2.5"/>
          <text x="86" y="34" text-anchor="middle" font-size="9.5" font-weight="700" fill="${COLORS.teal}">Tim arsip</text>

          <circle cx="156" cy="61" r="3.8" fill="${COLORS.teal}"/>
          <text x="148" y="110" text-anchor="middle" font-size="8.8" font-weight="700" fill="${COLORS.teal}">● anggota irisan (punya kartu akses, bukan tamu)</text>

          <text x="258" y="56" text-anchor="middle" font-size="8.5" fill="${COLORS.muted}">terpisah</text>
          <text x="258" y="67" text-anchor="middle" font-size="8.5" fill="${COLORS.muted}">(tidak beririsan)</text>

          <circle cx="332" cy="58" r="28" fill="#FFFFFF" stroke="${COLORS.muted}" stroke-width="1.2"/>
          <text x="332" y="61" text-anchor="middle" font-size="9.5" font-weight="700" fill="${COLORS.muted}">Tamu</text>
        </svg>
      </div>`;
  }

  if (kind === "slots") {
    const names = ["Ema", "Beni", "Dara", "Nara"];
    const boxW = 84;
    const boxH = 30;
    const gap = 12;
    const totalW = 4 * boxW + 3 * gap;
    const startX = (460 - totalW) / 2;
    const boxY = 26;
    const cards = names
      .map((name, idx) => {
        const x = startX + idx * (boxW + gap);
        const isTarget = idx === 2;
        return `
          <rect x="${x}" y="${boxY}" width="${boxW}" height="${boxH}" rx="6"
                fill="${isTarget ? COLORS.pale : "#FFFFFF"}"
                stroke="${isTarget ? COLORS.accent : COLORS.line}"
                stroke-width="${isTarget ? "1.5" : "1"}"/>
          <text x="${x + boxW / 2}" y="${boxY + 19}" text-anchor="middle" font-size="11" font-weight="700"
                fill="${isTarget ? COLORS.accent : COLORS.ink}">${name}</text>
          <text x="${x + boxW / 2}" y="${boxY + boxH + 14}" text-anchor="middle" font-size="9"
                fill="${COLORS.muted}">Slot ${idx + 1}</text>`;
      })
      .join("");
    const x1 = startX + 1 * (boxW + gap) + 8;
    const x2 = startX + 2 * (boxW + gap) + boxW - 8;
    const x4 = startX + 3 * (boxW + gap) + boxW / 2;
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 74" width="460" height="72" aria-label="Diagram 4 slot urutan">
          <path d="M ${x1} 22 L ${x1} 16 L ${x2} 16 L ${x2} 22" fill="none" stroke="${COLORS.accent}" stroke-width="1.2"/>
          <text x="${(x1 + x2) / 2}" y="11" text-anchor="middle" font-size="9.2" font-weight="700" fill="${COLORS.accent}">Blok [Beni–Dara]</text>
          <text x="${x4}" y="11" text-anchor="middle" font-size="9.2" font-weight="700" fill="${COLORS.teal}">Posisi pasti</text>
          ${cards}
        </svg>
      </div>`;
  }

  if (kind === "graf") {
    const nodes = {
      S: { x: 88, y: 58, cnt: "1 cara", ly: 30 },
      A: { x: 214, y: 32, cnt: "1 cara", ly: 6 },
      B: { x: 214, y: 84, cnt: "2 cara", ly: 111 },
      T: { x: 356, y: 58, cnt: "1 + 2 = 3 rute", ly: 30, end: true },
    };
    const r = 16;
    const edges = [
      ["S", "A"],
      ["S", "B"],
      ["A", "B"],
      ["A", "T"],
      ["B", "T"],
    ];
    const edgeMarkup = edges
      .map(([u, v]) => {
        const a = nodes[u];
        const b = nodes[v];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const sx = a.x + r * Math.cos(ang);
        const sy = a.y + r * Math.sin(ang);
        const ex = b.x - (r + 5) * Math.cos(ang);
        const ey = b.y - (r + 5) * Math.sin(ang);
        return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${COLORS.muted}" stroke-width="1.3" marker-end="url(#graf-arrow)"/>`;
      })
      .join("");
    const nodeMarkup = Object.entries(nodes)
      .map(([name, n]) => `
        <circle cx="${n.x}" cy="${n.y}" r="${r}"
                fill="${n.end ? COLORS.pale : "#FFFFFF"}"
                stroke="${COLORS.accent}" stroke-width="${n.end ? "1.6" : "1.2"}"/>
        <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${COLORS.ink}">${name}</text>
        <text x="${n.x}" y="${n.ly + 4}" text-anchor="middle" font-size="9" font-weight="700"
              fill="${n.end ? COLORS.accent : COLORS.teal}">${n.cnt}</text>`)
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 120" width="460" height="114" aria-label="Diagram graf rute berarah">
          <defs>
            <marker id="graf-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${COLORS.muted}"/>
            </marker>
          </defs>
          ${edgeMarkup}
          ${nodeMarkup}
        </svg>
      </div>`;
  }

  if (kind === "deret") {
    const items = ["5", "96", "8", "48", "11", "24", "14", "12"];
    const step = 52;
    const startX = (460 - step * (items.length - 1)) / 2;
    const y = 42;
    const upper = [0, 2, 4]
      .map((i) => {
        const x1 = startX + i * step;
        const x2 = startX + (i + 2) * step;
        return `
          <path d="M ${x1} ${y - 13} C ${x1 + 16} ${y - 34}, ${x2 - 16} ${y - 34}, ${x2} ${y - 13}"
                fill="none" stroke="${COLORS.accent}" stroke-width="1.2"/>
          <text x="${(x1 + x2) / 2}" y="${y - 30}" text-anchor="middle" font-size="9" font-weight="700" fill="${COLORS.accent}">+3</text>`;
      })
      .join("");
    const lower = [1, 3, 5]
      .map((i) => {
        const x1 = startX + i * step;
        const x2 = startX + (i + 2) * step;
        return `
          <path d="M ${x1} ${y + 13} C ${x1 + 16} ${y + 34}, ${x2 - 16} ${y + 34}, ${x2} ${y + 13}"
                fill="none" stroke="${COLORS.teal}" stroke-width="1.2"/>
          <text x="${(x1 + x2) / 2}" y="${y + 37}" text-anchor="middle" font-size="9" font-weight="700" fill="${COLORS.teal}">÷2</text>`;
      })
      .join("");
    const pills = items
      .map((val, idx) => {
        const x = startX + idx * step;
        const isAns = idx >= 6;
        const stroke = idx % 2 === 0 ? COLORS.accent : COLORS.teal;
        return `
          <rect x="${x - 16}" y="${y - 11}" width="32" height="22" rx="5"
                fill="${isAns ? COLORS.pale : "#FFFFFF"}"
                stroke="${stroke}" stroke-width="${isAns ? "1.5" : "1"}"/>
          <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10.5" font-weight="700"
                fill="${isAns ? COLORS.accent : COLORS.ink}">${val}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 84" width="460" height="80" aria-label="Diagram deret dua jalur">
          ${upper}
          ${lower}
          ${pills}
        </svg>
      </div>`;
  }

  if (kind === "serial" || kind === "analogi") {
    const labels = kind === "serial" ? ["1", "2", "3", "4", "?"] : ["A", "B", "C", "D (?)"];
    const boxSize = 58;
    const step = kind === "serial" ? 78 : 92;
    const origin = (460 - step * (labels.length - 1)) / 2;
    const cy = 36;
    const panels = labels
      .map((title, idx) => {
        const cx = origin + step * idx;
        let inner = "";
        if (title.includes("?")) {
          inner = `<text x="${cx}" y="${cy + 7}" text-anchor="middle" font-size="22" font-weight="700" fill="${COLORS.accent}">?</text>`;
        } else if (kind === "serial") {
          const offsets = [
            [0, -19],
            [19, 0],
            [0, 19],
            [-19, 0],
          ];
          const [dx, dy] = offsets[idx];
          const dot = `<circle cx="${cx + dx}" cy="${cy + dy}" r="3.6" fill="${COLORS.accent}"/>`;
          let shape = "";
          if (idx === 0 || idx === 3) {
            shape = `<circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="${COLORS.accent}" stroke-width="1.35"/>`;
          } else if (idx === 1) {
            shape = triangleSvg(cx, cy, false, COLORS.accent, 7.5);
          } else {
            shape = `<rect x="${cx - 7}" y="${cy - 7}" width="14" height="14" fill="none" stroke="${COLORS.accent}" stroke-width="1.35"/>`;
          }
          inner = dot + shape;
        } else {
          // Analogi:
          // A (0): arrow on left pointing right, hollow triangle
          // B (1): arrow on right pointing left, filled triangle
          // C (2): arrow on left pointing left, filled triangle
          const dir = idx === 0 ? 1 : -1;
          const midX = cx + (idx === 1 ? 18 : -18);
          const tip = midX + 5 * dir;
          const tail = tip - 10 * dir;
          const arrow = `
            <line x1="${tail}" y1="${cy}" x2="${tip}" y2="${cy}" stroke="${COLORS.accent}" stroke-width="1.4" stroke-linecap="round"/>
            <polyline points="${tip - 4 * dir},${cy - 4} ${tip},${cy} ${tip - 4 * dir},${cy + 4}"
                      fill="none" stroke="${COLORS.accent}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
          inner = arrow + triangleSvg(cx, cy, idx !== 0, COLORS.accent, 7.5);
        }
        return `
          <rect x="${cx - boxSize / 2}" y="${cy - boxSize / 2}" width="${boxSize}" height="${boxSize}" rx="7"
                fill="${title.includes("?") ? COLORS.pale : "#FFFFFF"}"
                stroke="${title.includes("?") ? COLORS.accent : COLORS.line}"
                stroke-width="${title.includes("?") ? "1.3" : "1"}"/>
          ${inner}
          <text x="${cx}" y="${cy + boxSize / 2 + 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${COLORS.muted}">${title}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 86" width="460" height="82" aria-label="Diagram ${kind} gambar">
          ${panels}
        </svg>
      </div>`;
  }

  if (kind === "matriks") {
    const panels = [
      [[0, 1], "triangle"],
      [[1, 2], "square"],
      [[0, 2], "circle"],
      [[0, 2], "square"],
      [[0, 1, 2], "circle"],
      [[1], "triangle"],
      [[1, 2], "circle"],
      [[0], "triangle"],
      [[], "?"],
    ];
    const items = panels
      .map(([active, shape], idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        const cx = 230 + (col - 1) * 80;
        const cy = 22 + row * 44;
        const isQ = shape === "?";
        let inner = "";
        if (isQ) {
          inner = `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="18" font-weight="700" fill="${COLORS.accent}">?</text>`;
        } else {
          const cells = [0, 1, 2]
            .map((cell) => {
              const filled = active.includes(cell);
              return `<rect x="${cx + (cell - 1) * 11 - 3.5}" y="${cy - 12}" width="7" height="7"
                            fill="${filled ? COLORS.accent : "#FFFFFF"}" stroke="${COLORS.accent}" stroke-width="1"/>`;
            })
            .join("");
          let bottom = "";
          if (shape === "triangle") {
            bottom = triangleSvg(cx, cy + 7, false, COLORS.accent, 6);
          } else if (shape === "square") {
            bottom = `<rect x="${cx - 5.5}" y="${cy + 1.5}" width="11" height="11" fill="none" stroke="${COLORS.accent}" stroke-width="1.25"/>`;
          } else {
            bottom = `<circle cx="${cx}" cy="${cy + 7}" r="5.5" fill="none" stroke="${COLORS.accent}" stroke-width="1.25"/>`;
          }
          inner = cells + bottom;
        }
        return `
          <rect x="${cx - 34}" y="${cy - 18}" width="68" height="36" rx="6"
                fill="${isQ ? COLORS.pale : "#FFFFFF"}"
                stroke="${isQ ? COLORS.accent : COLORS.line}"
                stroke-width="${isQ ? "1.3" : "1"}"/>
          ${inner}`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 132" width="460" height="128" aria-label="Diagram matriks 3 kali 3">
          ${items}
        </svg>
      </div>`;
  }

  return "";
}

function pageShell(pageNumber, bodyHtml, { extraClass = "" } = {}) {
  return `
    <section class="sheet ${extraClass}" data-page="${pageNumber}">
      <header class="page-header">
        <span class="brand">TOCPNS</span>
        <span class="doc-tag">PANDUAN TIU 2026</span>
      </header>
      <main class="page-body">
        ${bodyHtml}
      </main>
      <footer class="page-footer">
        <span>tocpns.my.id</span>
        <span class="page-num">${pageNumber}</span>
      </footer>
    </section>`;
}

function renderCoverPage(data) {
  const chapters = data.chapters;
  const pageById = new Map(chapters.map((c, idx) => [c.id, idx + 2]));

  let rowsHtml = "";
  for (const section of data.sections) {
    rowsHtml += `
      <tr class="toc-section-row">
        <td colspan="3">${escapeHtml(section.name)}</td>
      </tr>`;
    for (const chapter of chapters) {
      if (chapter.section !== section.name) continue;
      rowsHtml += `
        <tr>
          <td class="toc-title"><a href="#${escapeHtml(chapter.id)}">${escapeHtml(chapter.title)}</a></td>
          <td class="toc-cue">${escapeHtml(chapter.cue)}</td>
          <td class="toc-page">${pageById.get(chapter.id)}</td>
        </tr>`;
    }
  }
  rowsHtml += `
    <tr class="toc-key-row">
      <td class="toc-title"><a href="#kunci">Kunci latihan</a></td>
      <td class="toc-cue">Jawaban &amp; pembahasan singkat seluruh 15 soal latihan.</td>
      <td class="toc-page">${chapters.length + 2}</td>
    </tr>`;

  const body = `
    <h1 id="daftar-isi" class="cover-title">${escapeHtml(data.title)}</h1>
    <p class="cover-lead">Ringkasan pola cepat, contoh langkah demi langkah, dan latihan untuk 10 sub-materi TIU CPNS 2026.</p>
    <table class="toc-table">
      <thead>
        <tr>
          <th class="col-materi">Materi</th>
          <th class="col-cue">Mulai dari sini</th>
          <th class="col-page">Hal.</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>`;
  return pageShell(1, body, { extraClass: "sheet-cover" });
}

function renderFormulaBox(chapter) {
  const hasGrid = Array.isArray(chapter.formula_grid) && chapter.formula_grid.length > 0;
  const hasFormula = Array.isArray(chapter.formula) && chapter.formula.length > 0;
  if (!hasGrid && !hasFormula) return "";

  let gridHtml = "";
  if (hasGrid) {
    const rows = chapter.formula_grid
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${renderInlineKatex(cell)}</td>`).join("")}</tr>`
      )
      .join("");
    gridHtml = `<table class="formula-grid"><tbody>${rows}</tbody></table>`;
  }

  let listHtml = "";
  if (hasFormula) {
    const items = chapter.formula
      .map((line) => `<li>${renderRichText(line)}</li>`)
      .join("");
    listHtml = `<ul class="formula-list">${items}</ul>`;
  }

  return `
    <div class="formula-box">
      <div class="formula-head">POLA CEPAT</div>
      ${gridHtml}
      ${listHtml}
    </div>`;
}

function renderExampleCard(example, diagram) {
  const stepsHtml = example.solution
    .map(
      (step, idx) => `
        <li>
          <span class="step-num">${idx + 1}.</span>
          <div class="step-content">${renderRichText(step, { stepMode: true })}</div>
        </li>`
    )
    .join("");

  const answerHtml = example.answer
    ? `<div class="example-answer"><span class="answer-label">Jawaban:</span> <span class="answer-val">${renderRichText(example.answer)}</span></div>`
    : "";

  return `
    <div class="example-card">
      <div class="example-title">${renderRichText(example.title)}</div>
      <div class="example-question"><span class="q-label">Soal:</span> ${renderRichText(example.question)}</div>
      ${renderDiagram(diagram)}
      <hr class="example-divider"/>
      <ol class="step-list">${stepsHtml}</ol>
      ${answerHtml}
    </div>`;
}

function renderChapterPage(chapter, pageNumber) {
  const methodsHtml = chapter.methods
    .map(
      ([name, desc]) =>
        `<p class="method-item"><strong>${escapeHtml(name)}.</strong> ${renderRichText(desc)}</p>`
    )
    .join("");

  const examplesHtml = chapter.examples
    .map((ex, idx) => renderExampleCard(ex, idx === 0 ? chapter.diagram : null))
    .join("");

  const compactClass = chapter.examples.length >= 2 || chapter.formula_grid ? "chapter-dense" : "";

  const body = `
    <div class="chapter-wrap ${compactClass}">
      <div class="section-eyebrow">${escapeHtml(chapter.section)}</div>
      <h1 id="${escapeHtml(chapter.id)}" class="chapter-title">${escapeHtml(chapter.title)}</h1>
      <p class="chapter-lead">${escapeHtml(chapter.lead)}</p>
      ${renderFormulaBox(chapter)}
      <div class="methods-block">${methodsHtml}</div>
      <div class="examples-block">${examplesHtml}</div>
      <p class="pitfall"><strong>Jebakan.</strong> ${renderRichText(chapter.pitfall)}</p>
      <div class="practice-card">
        <div class="practice-title">Coba sendiri</div>
        <div class="practice-question">${renderRichText(chapter.practice[0])}</div>
        <a class="practice-link" href="#kunci">Lihat kunci latihan →</a>
      </div>
    </div>`;
  return pageShell(pageNumber, body);
}

function renderKeysPage(data, pageNumber) {
  const sectionsHtml = data.sections
    .map((section) => {
      const items = data.chapters
        .filter((c) => c.section === section.name)
        .map((c) => {
          const ans = c.practice[1].replace(/\.$/, "");
          const exp = c.practice[2];
          return `
            <div class="key-row">
              <a class="key-chapter" href="#${escapeHtml(c.id)}">${escapeHtml(c.title)}.</a>
              <span class="key-ans">Jawaban: ${renderRichText(ans)}</span>
              <span class="key-sep">—</span>
              <span class="key-exp">${renderRichText(exp)}</span>
            </div>`;
        })
        .join("");
      return `
        <div class="key-group">
          <h2 class="key-section-title">${escapeHtml(section.name)}</h2>
          ${items}
        </div>`;
    })
    .join("");

  const sourcesHtml = data.sources
    .map(
      ([title, url]) =>
        `<li><a href="${escapeHtml(url)}">${escapeHtml(title)}</a></li>`
    )
    .join("");

  const body = `
    <h1 id="kunci" class="chapter-title keys-title">Kunci latihan</h1>
    <div class="keys-list">${sectionsHtml}</div>
    <div class="cta-card">
      <span class="cta-strong">Uji kecepatanmu di simulasi CAT asli.</span>
      Kerjakan Tryout SKD CPNS 2026 gratis (110 soal, timer 100 menit, pembahasan langkah demi langkah) di
      <a href="https://tocpns.my.id/catalog"><strong>tocpns.my.id/catalog</strong></a>.
    </div>
    <div class="sources-block">
      <div class="sources-head">Acuan</div>
      <ul>${sourcesHtml}</ul>
    </div>`;
  return pageShell(pageNumber, body, { extraClass: "sheet-keys" });
}

function buildHtmlDocument(data) {
  const katexCss = buildKatexCss();
  const sheets = [renderCoverPage(data)];
  data.chapters.forEach((chapter, idx) => {
    sheets.push(renderChapterPage(chapter, idx + 2));
  });
  sheets.push(renderKeysPage(data, data.chapters.length + 2));

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8"/>
  <title>${escapeHtml(data.title)}</title>
  <style>${katexCss}</style>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: ${COLORS.ink};
      font-family: "Segoe UI", "Inter", "DejaVu Sans", system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    a {
      color: ${COLORS.accent};
      text-decoration: none;
    }

    .katex {
      font-size: 1.01em;
    }

    .math-nowrap {
      white-space: nowrap;
    }

    .sheet {
      width: 210mm;
      height: 297mm;
      padding: 10mm 13.5mm 9.5mm 13.5mm;
      display: flex;
      flex-direction: column;
      break-after: page;
      page-break-after: always;
      overflow: hidden;
      background: #FFFFFF;
    }

    .sheet:last-child {
      break-after: auto;
      page-break-after: auto;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding-bottom: 5px;
      border-bottom: 0.8px solid ${COLORS.line};
      margin-bottom: 10px;
      flex: 0 0 auto;
    }

    .brand {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: ${COLORS.accent};
    }

    .doc-tag {
      font-size: 10.5px;
      color: ${COLORS.muted};
      letter-spacing: 0.03em;
    }

    .page-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow: hidden;
    }

    .page-footer {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding-top: 5px;
      border-top: 0.8px solid ${COLORS.line};
      margin-top: 8px;
      font-size: 10.5px;
      color: ${COLORS.muted};
      flex: 0 0 auto;
    }

    .page-num {
      font-weight: 600;
    }

    /* ---------- Cover Page ---------- */
    .cover-title {
      margin: 4px 0 8px;
      font-size: 36px;
      line-height: 1.15;
      font-weight: 700;
      color: ${COLORS.ink};
      letter-spacing: -0.02em;
    }

    .cover-lead {
      margin: 0 0 18px;
      font-size: 14px;
      line-height: 1.48;
      color: ${COLORS.muted};
    }

    .toc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.4px;
      line-height: 1.42;
    }

    .toc-table th {
      text-align: left;
      font-size: 11px;
      font-weight: 700;
      color: ${COLORS.accent};
      padding: 5px 6px 7px 0;
      border-bottom: 1px solid ${COLORS.line};
    }

    .toc-table th.col-materi { width: 29%; }
    .toc-table th.col-cue { width: 63%; }
    .toc-table th.col-page { width: 8%; text-align: right; padding-right: 0; }

    .toc-section-row td {
      padding: 13px 0 4px;
      font-size: 11.5px;
      font-weight: 700;
      color: ${COLORS.accent};
    }

    .toc-table tbody tr:not(.toc-section-row) td {
      padding: 5.5px 8px 5.5px 0;
      vertical-align: top;
      border-bottom: 0.5px solid #EDF0F7;
    }

    .toc-title a {
      font-weight: 600;
      color: ${COLORS.accent};
    }

    .toc-cue {
      color: ${COLORS.muted};
    }

    .toc-page {
      text-align: right;
      padding-right: 0 !important;
      color: ${COLORS.muted};
      font-variant-numeric: tabular-nums;
    }

    .toc-key-row td {
      padding-top: 11px !important;
      border-bottom: 0 !important;
    }

    /* ---------- Chapter Layout ---------- */
    .chapter-wrap {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .section-eyebrow {
      font-size: 11px;
      font-weight: 700;
      color: ${COLORS.accent};
      letter-spacing: 0.02em;
      margin-bottom: -4px;
    }

    .chapter-title {
      margin: 0;
      font-size: 25px;
      line-height: 1.18;
      font-weight: 700;
      color: ${COLORS.ink};
      letter-spacing: -0.015em;
    }

    .chapter-lead {
      margin: -2px 0 2px;
      font-size: 13px;
      line-height: 1.42;
      color: ${COLORS.muted};
    }

    /* ---------- Pola Cepat Box ---------- */
    .formula-box {
      background: ${COLORS.formulaBg};
      border: 0.8px solid ${COLORS.line};
      border-left: 3.5px solid ${COLORS.accent};
      border-radius: 0 7px 7px 0;
      padding: 8px 13px 8px 12px;
    }

    .formula-head {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.07em;
      color: ${COLORS.accent};
      margin-bottom: 5px;
    }

    .formula-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 7px;
      background: #FFFFFF;
    }

    .formula-grid td {
      border: 0.7px solid ${COLORS.line};
      text-align: center;
      padding: 5px 4px;
      font-size: 11.2px;
      font-weight: 600;
      color: ${COLORS.ink};
      vertical-align: middle;
    }

    .formula-list {
      margin: 0;
      padding-left: 14px;
      list-style: none;
    }

    .formula-list li {
      position: relative;
      font-size: 11.4px;
      line-height: 1.72;
      font-weight: 600;
      color: ${COLORS.ink};
    }

    .formula-list li + li {
      margin-top: 3px;
    }

    .formula-list li::before {
      content: "•";
      position: absolute;
      left: -13px;
      color: ${COLORS.accent};
      font-weight: 700;
    }

    /* ---------- Methods ---------- */
    .methods-block {
      display: flex;
      flex-direction: column;
      gap: 5.5px;
    }

    .method-item {
      margin: 0;
      font-size: 11.8px;
      line-height: 1.48;
      color: ${COLORS.ink};
    }

    .method-item strong {
      color: ${COLORS.ink};
    }

    /* ---------- Worked Example Cards ---------- */
    .examples-block {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .example-card {
      background: ${COLORS.paper};
      border: 0.8px solid ${COLORS.line};
      border-radius: 7px;
      padding: 9px 13px;
    }

    .example-title {
      font-size: 13px;
      font-weight: 700;
      color: ${COLORS.ink};
      margin-bottom: 4px;
    }

    .example-question {
      font-size: 11.8px;
      line-height: 1.48;
      color: ${COLORS.ink};
    }

    .q-label {
      font-weight: 700;
      color: ${COLORS.muted};
    }

    .diagram {
      display: flex;
      justify-content: center;
      margin: 7px 0 4px;
    }

    .diagram svg {
      max-width: 100%;
      height: auto;
      overflow: visible;
    }

    .example-divider {
      border: 0;
      border-top: 0.7px solid ${COLORS.line};
      margin: 7px 0 6px;
    }

    .step-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 5.5px;
    }

    .step-list li {
      display: flex;
      align-items: baseline;
      gap: 7px;
      font-size: 11.5px;
      line-height: 1.56;
      color: ${COLORS.ink};
    }

    .step-num {
      flex: 0 0 15px;
      font-weight: 700;
      color: ${COLORS.accent};
    }

    .step-content {
      flex: 1 1 auto;
      min-width: 0;
    }

    .step-line {
      display: block;
    }

    .step-line-next {
      margin-top: 3px;
    }

    .step-eq {
      display: block;
      margin-top: 3.5px;
      padding-left: 9px;
      border-left: 2px solid #DCD7FA;
      line-height: 1.65;
    }

    .example-answer {
      margin-top: 6px;
      padding-top: 5px;
      border-top: 0.6px dashed ${COLORS.line};
      font-size: 11.8px;
      line-height: 1.45;
    }

    .answer-label {
      font-weight: 700;
      color: ${COLORS.accent};
    }

    .answer-val {
      font-weight: 700;
      color: ${COLORS.ink};
    }

    /* ---------- Pitfall & Practice ---------- */
    .pitfall {
      margin: 1px 0;
      font-size: 10.8px;
      line-height: 1.44;
      color: ${COLORS.muted};
    }

    .pitfall strong {
      color: ${COLORS.ink};
    }

    .practice-card {
      background: ${COLORS.pale};
      border: 0.8px solid #D5CEF7;
      border-radius: 7px;
      padding: 8px 13px;
    }

    .practice-title {
      font-size: 12.2px;
      font-weight: 700;
      color: ${COLORS.ink};
      margin-bottom: 3px;
    }

    .practice-question {
      font-size: 11.4px;
      line-height: 1.5;
      color: ${COLORS.ink};
      margin-bottom: 3px;
    }

    .practice-link {
      font-size: 10.6px;
      font-weight: 600;
      color: ${COLORS.accent};
    }

    /* ---------- Dense 2-Example Chapters (still spacious & crisp) ---------- */
    .chapter-dense {
      gap: 6px;
    }

    .chapter-dense .chapter-title {
      font-size: 22.5px;
    }

    .chapter-dense .chapter-lead {
      font-size: 12px;
      margin-bottom: 0;
    }

    .chapter-dense .formula-box {
      padding: 6px 11px 6px 10px;
    }

    .chapter-dense .formula-grid {
      margin-bottom: 5px;
    }

    .chapter-dense .formula-grid td {
      padding: 4px 3px;
      font-size: 10.6px;
    }

    .chapter-dense .formula-list li {
      font-size: 10.7px;
      line-height: 1.6;
    }

    .chapter-dense .methods-block {
      gap: 4px;
    }

    .chapter-dense .method-item {
      font-size: 10.9px;
      line-height: 1.4;
    }

    .chapter-dense .examples-block {
      gap: 6px;
    }

    .chapter-dense .example-card {
      padding: 7px 11px;
    }

    .chapter-dense .example-title {
      font-size: 11.8px;
      margin-bottom: 2.5px;
    }

    .chapter-dense .example-question {
      font-size: 10.9px;
      line-height: 1.4;
    }

    .chapter-dense .diagram {
      margin: 4px 0 2px;
    }

    .chapter-dense .example-divider {
      margin: 5px 0 4.5px;
    }

    .chapter-dense .step-list {
      gap: 3.5px;
    }

    .chapter-dense .step-list li {
      font-size: 10.6px;
      line-height: 1.46;
    }

    .chapter-dense .step-line-next {
      margin-top: 2px;
    }

    .chapter-dense .step-eq {
      margin-top: 2.5px;
      line-height: 1.56;
    }

    .chapter-dense .example-answer {
      margin-top: 4.5px;
      padding-top: 4px;
      font-size: 10.8px;
    }

    .chapter-dense .pitfall {
      font-size: 10.1px;
      line-height: 1.38;
    }

    .chapter-dense .practice-card {
      padding: 6.5px 11px;
    }

    .chapter-dense .practice-title {
      font-size: 11.3px;
      margin-bottom: 2px;
    }

    .chapter-dense .practice-question {
      font-size: 10.6px;
      line-height: 1.42;
      margin-bottom: 2px;
    }

    /* ---------- Keys Page ---------- */
    .keys-title {
      font-size: 24px;
      margin-bottom: 8px;
    }

    .keys-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .key-section-title {
      margin: 0 0 4px;
      font-size: 12.5px;
      font-weight: 700;
      color: ${COLORS.ink};
    }

    .key-row {
      font-size: 10.6px;
      line-height: 1.56;
      margin-bottom: 4.5px;
      color: ${COLORS.ink};
    }

    .key-chapter {
      font-weight: 700;
      color: ${COLORS.accent};
    }

    .key-ans {
      font-weight: 700;
      color: ${COLORS.accent};
    }

    .key-sep {
      color: ${COLORS.muted};
      margin: 0 2px;
    }

    .cta-card {
      margin-top: 10px;
      background: ${COLORS.pale};
      border: 0.8px solid #D5CEF7;
      border-radius: 7px;
      padding: 9px 13px;
      font-size: 11px;
      line-height: 1.48;
      color: ${COLORS.ink};
    }

    .cta-strong {
      font-weight: 700;
      color: ${COLORS.accent};
    }

    .sources-block {
      margin-top: 10px;
    }

    .sources-head {
      font-size: 10.5px;
      font-weight: 700;
      color: ${COLORS.accent};
      margin-bottom: 3px;
    }

    .sources-block ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .sources-block li {
      font-size: 10.2px;
      line-height: 1.45;
    }
  </style>
</head>
<body>
  ${sheets.join("\n")}
</body>
</html>`;
}

async function main() {
  const { output } = parseArgs(process.argv.slice(2));
  const data = JSON.parse(fs.readFileSync(SOURCE_PATH, "utf8"));
  const expectedPages = data.chapters.length + 2;
  const html = buildHtmlDocument(data);

  fs.mkdirSync(path.dirname(output), { recursive: true });
  const tmpHtml = path.join(os.tmpdir(), `tocpns-tiu-guide-${process.pid}.html`);
  fs.writeFileSync(tmpHtml, html, "utf8");

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print" });

    // Wait for all KaTeX WOFF2 fonts to finish loading
    const diagnostics = await page.evaluate(async () => {
      await document.fonts.ready;
      const loadedKatexFonts = [...document.fonts]
        .filter((f) => f.family.startsWith("KaTeX") && f.status === "loaded")
        .map((f) => f.family);

      const katexErrors = document.querySelectorAll(".katex-error").length;
      const sheets = [...document.querySelectorAll(".sheet")].map((sheet) => {
        const body = sheet.querySelector(".page-body");
        const pageNum = Number(sheet.getAttribute("data-page"));
        const title = sheet.querySelector("h1")?.textContent?.trim() || "";
        const bodyRect = body.getBoundingClientRect();
        const children = [...body.children];
        const lastRect = children.length
          ? children[children.length - 1].getBoundingClientRect()
          : bodyRect;
        const usedHeight = Math.max(0, lastRect.bottom - bodyRect.top);
        return {
          page: pageNum,
          title,
          scrollHeight: body.scrollHeight,
          clientHeight: body.clientHeight,
          overflowPx: Math.max(0, body.scrollHeight - body.clientHeight),
          fillPct: Math.round((usedHeight / body.clientHeight) * 100),
        };
      });

      return {
        loadedKatexFonts: [...new Set(loadedKatexFonts)],
        katexErrors,
        sheets,
      };
    });

    if (diagnostics.katexErrors > 0) {
      throw new Error(`Found ${diagnostics.katexErrors} KaTeX rendering errors.`);
    }
    if (diagnostics.loadedKatexFonts.length === 0) {
      throw new Error("KaTeX web fonts did not load in Chromium.");
    }
    if (diagnostics.sheets.length !== expectedPages) {
      throw new Error(`Expected ${expectedPages} sheets, got ${diagnostics.sheets.length}.`);
    }

    const overflows = [];
    for (const s of diagnostics.sheets) {
      const flag = s.overflowPx > 1 ? `  <-- OVERFLOW +${s.overflowPx}px` : "";
      console.log(`Page ${String(s.page).padStart(2, " ")}: ${String(s.fillPct).padStart(3, " ")}% | ${s.title}${flag}`);
      if (s.overflowPx > 1) {
        overflows.push(s);
      }
    }
    if (overflows.length > 0) {
      throw new Error(
        `Layout overflow on ${overflows.length} page(s): ` +
          overflows.map((o) => `p.${o.page} (${o.title}: +${o.overflowPx}px)`).join(", ")
      );
    }

    await page.pdf({
      path: output,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      outline: true,
      tagged: true,
    });

    console.log(
      `\nGenerated ${path.relative(ROOT_DIR, output)} (${expectedPages} pages, KaTeX fonts: ${diagnostics.loadedKatexFonts.join(", ")})`
    );
  } finally {
    if (browser) {
      await browser.close();
    }
    try {
      fs.unlinkSync(tmpHtml);
    } catch {
      // ignore cleanup error
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
