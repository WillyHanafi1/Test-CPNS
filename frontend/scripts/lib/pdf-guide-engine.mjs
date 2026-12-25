/**
 * Shared Playwright Chromium A4 PDF renderer for TOCPNS SKD guides (TIU, TWK, TKP).
 * Enforces exact page counts, optional KaTeX font verification, and strict zero-overflow checks.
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
export const FRONTEND_DIR = path.resolve(__dirname, "..", "..");
export const ROOT_DIR = path.resolve(FRONTEND_DIR, "..");

export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Render inline $...$ (and block $$...$$) KaTeX expressions inside a single line,
 * plus lightweight **bold** formatting for non-math prose.
 */
export function renderInlineRich(line) {
  const mathSlots = [];
  let staged = "";
  let i = 0;
  while (i < line.length) {
    if (line[i] === "$" && line[i + 1] === "$") {
      const end = line.indexOf("$$", i + 2);
      if (end !== -1) {
        const expr = line.slice(i + 2, end);
        const rendered = katex.renderToString(expr, {
          displayMode: true,
          throwOnError: true,
          strict: false,
        });
        const idx = mathSlots.length;
        mathSlots.push(rendered);
        staged += `\uE000MATH${idx}\uE001`;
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
        let pEnd = end + 1;
        while (pEnd < line.length && /[.,?!:;)\]”»]/.test(line[pEnd])) {
          pEnd += 1;
        }
        const trailing = line.slice(end + 1, pEnd);
        const html = trailing
          ? `<span class="math-nowrap">${rendered}${escapeHtml(trailing)}</span>`
          : rendered;
        const idx = mathSlots.length;
        mathSlots.push(html);
        staged += `\uE000MATH${idx}\uE001`;
        i = pEnd;
        continue;
      }
    }
    staged += line[i];
    i += 1;
  }

  let out = escapeHtml(staged)
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+?)\*/g, "<em>$1</em>");

  for (let k = 0; k < mathSlots.length; k += 1) {
    out = out.replace(`\uE000MATH${k}\uE001`, () => mathSlots[k]);
  }
  return out;
}

export function renderRichText(text, { stepMode = false } = {}) {
  const lines = String(text).split("\n");
  if (lines.length === 1) {
    return renderInlineRich(lines[0]);
  }
  if (!stepMode) {
    return lines.map((l) => renderInlineRich(l)).join("<br/>");
  }
  const hasColonLead = lines[0].trim().endsWith(":");
  return lines
    .map((line, idx) => {
      const rendered = renderInlineRich(line);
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

function pageShell(pageNumber, bodyHtml, { docTag, extraClass = "" }) {
  return `
    <section class="sheet ${extraClass}" data-page="${pageNumber}">
      <header class="page-header">
        <span class="brand">TOCPNS</span>
        <span class="doc-tag">${escapeHtml(docTag)}</span>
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

function renderCoverPage(data, config) {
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
      <td class="toc-cue">Jawaban &amp; pembahasan singkat seluruh ${chapters.length} soal latihan.</td>
      <td class="toc-page">${chapters.length + 2}</td>
    </tr>`;

  const index = data.sessions?.map((session, i) =>
    `<a href="#latihan-${escapeHtml(session.id)}-0">${escapeHtml(session.name)}<span>${chapters.length + 3 + i * SESSION_PAGES}</span></a>`
  ).join("");
  const lead = data.coverLead || config.coverLead;
  const body = `
    <h1 id="daftar-isi" class="cover-title">${escapeHtml(data.title)}</h1>
    <p class="cover-lead">${escapeHtml(lead)}</p>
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
    </table>
    ${index ? `<div class="session-index"><strong>Latihan per submateri · 10 soal dan pembahasan tiap sesi</strong>${index}</div>` : ""}`;
  return pageShell(1, body, { docTag: config.docTag, extraClass: "sheet-cover" });
}

function renderFormulaBox(chapter, config) {
  const hasGrid = Array.isArray(chapter.formula_grid) && chapter.formula_grid.length > 0;
  const hasFormula = Array.isArray(chapter.formula) && chapter.formula.length > 0;
  if (!hasGrid && !hasFormula) return "";

  let gridHtml = "";
  if (hasGrid) {
    const headersHtml =
      Array.isArray(chapter.formula_grid_headers) && chapter.formula_grid_headers.length > 0
        ? `<thead><tr>${chapter.formula_grid_headers
            .map((h) => `<th>${renderInlineRich(h)}</th>`)
            .join("")}</tr></thead>`
        : "";
    const alignClass = chapter.formula_grid_align === "left" ? " formula-grid-left" : "";
    const rows = chapter.formula_grid
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${renderInlineRich(cell)}</td>`).join("")}</tr>`
      )
      .join("");
    gridHtml = `<table class="formula-grid${alignClass}">${headersHtml}<tbody>${rows}</tbody></table>`;
  }

  let listHtml = "";
  if (hasFormula) {
    const items = chapter.formula
      .map((line) => `<li>${renderRichText(line)}</li>`)
      .join("");
    listHtml = `<ul class="formula-list">${items}</ul>`;
  }

  const label = chapter.formula_label || config.formulaBoxLabel || "POLA CEPAT";
  return `
    <div class="formula-box">
      <div class="formula-head">${escapeHtml(label)}</div>
      ${gridHtml}
      ${listHtml}
    </div>`;
}

function renderTierBadges(tiers) {
  if (!Array.isArray(tiers) || tiers.length === 0) return "";
  const rows = tiers
    .map(
      (tier) => `
        <div class="tier-row tier-${escapeHtml(tier.tone || "neutral")}">
          <span class="tier-badge">${escapeHtml(tier.badge)}</span>
          <div class="tier-text">
            <div class="tier-option">${renderRichText(tier.option)}</div>
            ${tier.why ? `<div class="tier-why">${renderRichText(tier.why)}</div>` : ""}
          </div>
        </div>`
    )
    .join("");
  return `<div class="tier-list">${rows}</div>`;
}

function renderExampleCard(example, diagramHtml) {
  const hasTiers = Array.isArray(example.tiers) && example.tiers.length > 0;
  const hasSteps = Array.isArray(example.solution) && example.solution.length > 0;

  const stepsHtml = hasSteps
    ? `<ol class="step-list">${example.solution
        .map(
          (step, idx) => `
            <li>
              <span class="step-num">${idx + 1}.</span>
              <div class="step-content">${renderRichText(step, { stepMode: true })}</div>
            </li>`
        )
        .join("")}</ol>`
    : "";

  const tiersHtml = hasTiers ? renderTierBadges(example.tiers) : "";

  const rawAnswerLabel = example.answerLabel || "Jawaban:";
  const formattedAnswerLabel = rawAnswerLabel.endsWith(":") ? rawAnswerLabel : `${rawAnswerLabel}:`;
  const rawQuestionLabel = example.questionLabel || "Soal:";
  const formattedQuestionLabel = rawQuestionLabel.endsWith(":") ? rawQuestionLabel : `${rawQuestionLabel}:`;

  const answerHtml = example.answer
    ? `<div class="example-answer"><span class="answer-label">${escapeHtml(formattedAnswerLabel)}</span> <span class="answer-val">${renderRichText(example.answer)}</span></div>`
    : "";

  return `
    <div class="example-card">
      <div class="example-title">${renderRichText(example.title)}</div>
      <div class="example-question"><span class="q-label">${escapeHtml(formattedQuestionLabel)}</span> ${renderRichText(example.question)}</div>
      ${diagramHtml}
      <hr class="example-divider"/>
      ${tiersHtml}
      ${stepsHtml}
      ${answerHtml}
    </div>`;
}

function renderChapterPage(chapter, pageNumber, config) {
  const methodsHtml = chapter.methods
    .map(
      ([name, desc]) =>
        `<p class="method-item"><strong>${renderInlineRich(name)}.</strong> ${renderRichText(desc)}</p>`
    )
    .join("");

  const diagramMarkup =
    chapter.diagram && config.renderDiagram
      ? config.renderDiagram(chapter.diagram, config.colors)
      : "";

  const diagramAboveExamples = chapter.diagram_position === "above_examples";
  const examplesHtml = chapter.examples
    .map((ex, idx) =>
      renderExampleCard(ex, !diagramAboveExamples && idx === 0 ? diagramMarkup : "")
    )
    .join("");

  const compactClass =
    chapter.dense || chapter.examples.length >= 2 || chapter.formula_grid
      ? "chapter-dense"
      : "";

  const body = `
    <div class="chapter-wrap ${compactClass}">
      <div class="section-eyebrow">${escapeHtml(chapter.section)}</div>
      <h1 id="${escapeHtml(chapter.id)}" class="chapter-title">${escapeHtml(chapter.title)}</h1>
      <p class="chapter-lead">${escapeHtml(chapter.lead)}</p>
      ${renderFormulaBox(chapter, config)}
      <div class="methods-block">${methodsHtml}</div>
      ${diagramAboveExamples ? diagramMarkup : ""}
      <div class="examples-block">${examplesHtml}</div>
      <p class="pitfall"><strong>Jebakan.</strong> ${renderRichText(chapter.pitfall)}</p>
      <div class="practice-card">
        <div class="practice-title">Coba sendiri</div>
        <div class="practice-question">${renderRichText(chapter.practice[0])}</div>
        <a class="practice-link" href="#kunci">Lihat kunci latihan →</a>
      </div>
    </div>`;
  return pageShell(pageNumber, body, { docTag: config.docTag });
}

function renderKeysPage(data, pageNumber, config) {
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
    .map(([title, url]) => {
      const resolvedUrl =
        typeof url === "string" && url.startsWith("/")
          ? `https://tocpns.my.id${url}`
          : url;
      return `<li><a href="${escapeHtml(resolvedUrl)}">${escapeHtml(title)}</a></li>`;
    })
    .join("");

  const ctaPath = escapeHtml(config.ctaPath ?? "tocpns.my.id/catalog");
  const ctaHead = config.ctaHead || "Uji kecepatanmu di simulasi CAT asli.";
  const ctaBody =
    config.ctaBody ||
    "Kerjakan Tryout SKD CPNS 2026 gratis (110 soal, timer 100 menit, pembahasan langkah demi langkah) di";

  const body = `
    <h1 id="kunci" class="chapter-title keys-title">Kunci latihan</h1>
    <div class="keys-list">${sectionsHtml}</div>
    ${config.reviewTip ? `<div class="cta-card"><strong>Cara meninjau hasil.</strong> ${escapeHtml(config.reviewTip)}</div>` : ""}
    <div class="cta-card">
      <span class="cta-strong">${escapeHtml(ctaHead)}</span>
      ${escapeHtml(ctaBody)}
      <a href="https://${ctaPath}"><strong>${ctaPath}</strong></a>.
    </div>
    <div class="sources-block">
      <div class="sources-head">Acuan</div>
      <ul class="${data.sessions ? "session-sources" : ""}">${sourcesHtml}</ul>
    </div>`;
  return pageShell(pageNumber, body, {
    docTag: config.docTag,
    extraClass: "sheet-keys",
  });
}

const SESSION_PAGES = 3;

function renderSessionPages(session, firstPage, config) {
  const title = escapeHtml(session.name);
  const anchor = "latihan-" + escapeHtml(session.id);
  const shell = { docTag: config.docTag, extraClass: "sheet-session" };
  const pages = [0, 5].map((start) => {
    const questions = session.questions.slice(start, start + 5).map((question, i) => `
      <article class="session-item">
        <strong>${start + i + 1}. ${escapeHtml(question.prompt)}</strong>
        <ol type="A">${question.options.map((option) => `<li>${escapeHtml(option.text)}</li>`).join("")}</ol>
      </article>`).join("");
    const link = start ? `<a href="#${anchor}-kunci">Bandingkan jawaban · hal. ${firstPage + 2} →</a>`
      : `<a href="#${anchor}-5">Lanjut ke soal 6–10 →</a>`;
    return pageShell(firstPage + start / 5, `
      <div class="section-eyebrow">Latihan mandiri · Soal ${start + 1}–${start + 5} dari 10</div>
      <h1 class="chapter-title" id="${anchor}-${start}">${title}</h1>
      <p class="session-tip">Pilih satu jawaban. Catat juga pilihan kedua dan satu fakta yang membedakan keduanya.</p>
      <div class="session-list">${questions}</div>
      <div class="session-nav"><a href="#daftar-isi">← Daftar isi</a>${link}</div>`, shell);
  });
  const letter = (index) => String.fromCharCode(65 + index);
  const keys = session.questions.map(({ options, answer, near }, i) => `
    <article class="session-item">
      <strong>${i + 1}. Jawaban ${letter(answer)}</strong> · ${escapeHtml(options[answer].why)}
      <div><b>Mengapa pilihan ${letter(near)} kurang tepat?</b> ${escapeHtml(options[near].why)}</div>
    </article>`).join("");
  pages.push(pageShell(firstPage + 2, `
    <div class="section-eyebrow">Kunci dan pembahasan · Soal 1–10</div>
    <h1 class="chapter-title" id="${anchor}-kunci">${title}</h1>
    <p class="session-tip">Periksa alasanmu meskipun jawabannya benar. Fakta apa yang perlu berubah agar opsi lain tepat?</p>
    <div class="session-list">${keys}</div>
    <div class="session-nav"><a href="#${anchor}-0">← Ulangi soal</a><a href="#${escapeHtml(session.chapter)}">Baca materi</a><a href="#daftar-isi">Pilih sesi lain →</a></div>`, shell));
  return pages;
}

export function buildHtmlDocument(data, config) {
  const colors = config.colors;
  const katexCss = buildKatexCss();
  const sheets = [renderCoverPage(data, config)];
  data.chapters.forEach((chapter, idx) => {
    sheets.push(renderChapterPage(chapter, idx + 2, config));
  });
  sheets.push(renderKeysPage(data, data.chapters.length + 2, config));

  for (const session of data.sessions ?? []) {
    sheets.push(...renderSessionPages(session, sheets.length + 1, config));
  }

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
      color: ${colors.ink};
      font-family: "Segoe UI", "Inter", "DejaVu Sans", system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    a {
      color: ${colors.accent};
      text-decoration: none;
    }

    .katex {
      font-size: 1.01em;
    }

    .math-nowrap {
      white-space: nowrap;
    }

    .inline-code {
      font-family: "Cascadia Code", "Consolas", "DejaVu Sans Mono", monospace;
      font-size: 0.92em;
      background: ${colors.pale};
      color: ${colors.ink};
      padding: 0.5px 3.5px;
      border-radius: 3px;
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
      border-bottom: 0.8px solid ${colors.line};
      margin-bottom: 10px;
      flex: 0 0 auto;
    }

    .brand {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: ${colors.accent};
    }

    .doc-tag {
      font-size: 10.5px;
      color: ${colors.muted};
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
      border-top: 0.8px solid ${colors.line};
      margin-top: 8px;
      font-size: 10.5px;
      color: ${colors.muted};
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
      color: ${colors.ink};
      letter-spacing: -0.02em;
    }

    .cover-lead {
      margin: 0 0 18px;
      font-size: 14px;
      line-height: 1.48;
      color: ${colors.muted};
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
      color: ${colors.accent};
      padding: 5px 6px 7px 0;
      border-bottom: 1px solid ${colors.line};
    }

    .toc-table th.col-materi { width: 31%; }
    .toc-table th.col-cue { width: 61%; }
    .toc-table th.col-page { width: 8%; text-align: right; padding-right: 0; }

    .toc-section-row td {
      padding: 13px 0 4px;
      font-size: 11.5px;
      font-weight: 700;
      color: ${colors.accent};
    }

    .toc-table tbody tr:not(.toc-section-row) td {
      padding: 5.5px 8px 5.5px 0;
      vertical-align: top;
      border-bottom: 0.5px solid #EDF0F7;
    }

    .toc-title a {
      font-weight: 600;
      color: ${colors.accent};
    }

    .toc-cue {
      color: ${colors.muted};
    }

    .toc-page {
      text-align: right;
      padding-right: 0 !important;
      color: ${colors.muted};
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
      color: ${colors.accent};
      letter-spacing: 0.02em;
      margin-bottom: -4px;
    }

    .chapter-title {
      margin: 0;
      font-size: 25px;
      line-height: 1.18;
      font-weight: 700;
      color: ${colors.ink};
      letter-spacing: -0.015em;
    }

    .chapter-lead {
      margin: -2px 0 2px;
      font-size: 13px;
      line-height: 1.42;
      color: ${colors.muted};
    }

    /* ---------- Pola Cepat / Kompas Box ---------- */
    .formula-box {
      background: ${colors.formulaBg};
      border: 0.8px solid ${colors.line};
      border-left: 3.5px solid ${colors.accent};
      border-radius: 0 7px 7px 0;
      padding: 8px 13px 8px 12px;
    }

    .formula-head {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.07em;
      color: ${colors.accent};
      margin-bottom: 5px;
    }

    .formula-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 7px;
      background: #FFFFFF;
    }

    .formula-grid th {
      border: 0.7px solid ${colors.line};
      background: ${colors.pale};
      color: ${colors.accent};
      font-size: 10px;
      font-weight: 700;
      text-align: left;
      padding: 4.5px 7px;
    }

    .formula-grid td {
      border: 0.7px solid ${colors.line};
      text-align: center;
      padding: 5px 4px;
      font-size: 11.2px;
      font-weight: 600;
      color: ${colors.ink};
      vertical-align: middle;
    }

    .formula-grid-left td {
      text-align: left;
      padding: 4.5px 7px;
      font-size: 10.6px;
      font-weight: 500;
      line-height: 1.38;
      vertical-align: top;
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
      color: ${colors.ink};
    }

    .formula-list li + li {
      margin-top: 3px;
    }

    .formula-list li::before {
      content: "•";
      position: absolute;
      left: -13px;
      color: ${colors.accent};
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
      color: ${colors.ink};
    }

    .method-item strong {
      color: ${colors.ink};
    }

    /* ---------- Worked Example Cards ---------- */
    .examples-block {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .example-card {
      background: ${colors.paper};
      border: 0.8px solid ${colors.line};
      border-radius: 7px;
      padding: 9px 13px;
    }

    .example-title {
      font-size: 13px;
      font-weight: 700;
      color: ${colors.ink};
      margin-bottom: 4px;
    }

    .example-question {
      font-size: 11.8px;
      line-height: 1.48;
      color: ${colors.ink};
    }

    .q-label {
      font-weight: 700;
      color: ${colors.muted};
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
      border-top: 0.7px solid ${colors.line};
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
      color: ${colors.ink};
    }

    .step-num {
      flex: 0 0 15px;
      font-weight: 700;
      color: ${colors.accent};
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
      border-left: 2px solid ${colors.stepBar};
      line-height: 1.65;
    }

    /* ---------- Tier Comparison (TKP 5 vs 4 vs 1 / TWK Benar vs Pengecoh) ---------- */
    .tier-list {
      display: flex;
      flex-direction: column;
      gap: 5.5px;
    }

    .tier-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 5.5px 8px;
      border-radius: 5px;
      background: #FFFFFF;
      border: 0.7px solid ${colors.line};
    }

    .tier-row.tier-best {
      background: ${colors.tierBestBg};
      border-color: ${colors.tierBestBorder};
    }

    .tier-row.tier-mid {
      background: #FFFBEB;
      border-color: #FDE68A;
    }

    .tier-row.tier-low {
      background: #FEF2F2;
      border-color: #FECACA;
    }

    .tier-badge {
      flex: 0 0 auto;
      min-width: 56px;
      text-align: center;
      font-size: 9.6px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      color: #FFFFFF;
      background: ${colors.muted};
      margin-top: 1px;
    }

    .tier-best .tier-badge { background: ${colors.tierBestBadge}; }
    .tier-mid .tier-badge { background: #B45309; }
    .tier-low .tier-badge { background: #B91C1C; }

    .tier-text {
      flex: 1 1 auto;
      min-width: 0;
    }

    .tier-option {
      font-size: 11px;
      font-weight: 600;
      line-height: 1.4;
      color: ${colors.ink};
    }

    .tier-why {
      font-size: 10.3px;
      line-height: 1.38;
      color: ${colors.muted};
      margin-top: 1.5px;
    }

    .example-answer {
      margin-top: 6px;
      padding-top: 5px;
      border-top: 0.6px dashed ${colors.line};
      font-size: 11.8px;
      line-height: 1.45;
    }

    .answer-label {
      font-weight: 700;
      color: ${colors.accent};
    }

    .answer-val {
      font-weight: 700;
      color: ${colors.ink};
    }

    /* ---------- Pitfall & Practice ---------- */
    .pitfall {
      margin: 1px 0;
      font-size: 10.8px;
      line-height: 1.44;
      color: ${colors.muted};
    }

    .pitfall strong {
      color: ${colors.ink};
    }

    .practice-card {
      background: ${colors.pale};
      border: 0.8px solid ${colors.paleBorder};
      border-radius: 7px;
      padding: 8px 13px;
    }

    .practice-title {
      font-size: 12.2px;
      font-weight: 700;
      color: ${colors.ink};
      margin-bottom: 3px;
    }

    .practice-question {
      font-size: 11.4px;
      line-height: 1.5;
      color: ${colors.ink};
      margin-bottom: 3px;
    }

    .practice-link {
      font-size: 10.6px;
      font-weight: 600;
      color: ${colors.accent};
    }

    /* ---------- Dense Chapters ---------- */
    .chapter-dense { gap: 6px; }
    .chapter-dense .chapter-title { font-size: 22.5px; }
    .chapter-dense .chapter-lead { font-size: 12px; margin-bottom: 0; }
    .chapter-dense .formula-box { padding: 6px 11px 6px 10px; }
    .chapter-dense .formula-grid { margin-bottom: 5px; }
    .chapter-dense .formula-grid td { padding: 4px 3px; font-size: 10.6px; }
    .chapter-dense .formula-grid-left td { padding: 3.5px 6px; font-size: 10px; line-height: 1.34; }
    .chapter-dense .formula-list li { font-size: 10.7px; line-height: 1.56; }
    .chapter-dense .methods-block { gap: 4px; }
    .chapter-dense .method-item { font-size: 10.9px; line-height: 1.4; }
    .chapter-dense .examples-block { gap: 6px; }
    .chapter-dense .example-card { padding: 7px 11px; }
    .chapter-dense .example-title { font-size: 11.8px; margin-bottom: 2.5px; }
    .chapter-dense .example-question { font-size: 10.9px; line-height: 1.4; }
    .chapter-dense .diagram { margin: 4px 0 2px; }
    .chapter-dense .example-divider { margin: 5px 0 4.5px; }
    .chapter-dense .step-list { gap: 3.5px; }
    .chapter-dense .step-list li { font-size: 10.6px; line-height: 1.46; }
    .chapter-dense .step-line-next { margin-top: 2px; }
    .chapter-dense .step-eq { margin-top: 2.5px; line-height: 1.56; }
    .chapter-dense .tier-list { gap: 4px; }
    .chapter-dense .tier-row { padding: 4.5px 7px; }
    .chapter-dense .tier-option { font-size: 10.4px; line-height: 1.36; }
    .chapter-dense .tier-why { font-size: 9.8px; line-height: 1.34; }
    .chapter-dense .example-answer { margin-top: 4.5px; padding-top: 4px; font-size: 10.8px; }
    .chapter-dense .pitfall { font-size: 10.1px; line-height: 1.38; }
    .chapter-dense .practice-card { padding: 6.5px 11px; }
    .chapter-dense .practice-title { font-size: 11.3px; margin-bottom: 2px; }
    .chapter-dense .practice-question { font-size: 10.6px; line-height: 1.42; margin-bottom: 2px; }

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
      color: ${colors.ink};
    }

    .key-row {
      font-size: 10.6px;
      line-height: 1.56;
      margin-bottom: 4.5px;
      color: ${colors.ink};
    }

    .key-chapter {
      font-weight: 700;
      color: ${colors.accent};
    }

    .key-ans {
      font-weight: 700;
      color: ${colors.accent};
    }

    .key-sep {
      color: ${colors.muted};
      margin: 0 2px;
    }

    .cta-card {
      margin-top: 10px;
      background: ${colors.pale};
      border: 0.8px solid ${colors.paleBorder};
      border-radius: 7px;
      padding: 9px 13px;
      font-size: 11px;
      line-height: 1.48;
      color: ${colors.ink};
    }

    .cta-strong {
      font-weight: 700;
      color: ${colors.accent};
    }

    .sources-block {
      margin-top: 10px;
    }

    .sources-head {
      font-size: 10.5px;
      font-weight: 700;
      color: ${colors.accent};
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
    .workbook .toc-table { font-size: 12.5px; }
    .workbook .key-row, .workbook .cta-card { font-size: 12px; }
    .workbook .sources-block li { font-size: 11.5px; }
    .workbook .chapter-dense { gap: 8px; }
    .workbook .chapter-dense .chapter-lead { font-size: 13px; }
    .workbook .chapter-dense :is(.formula-list li, .method-item, .example-title, .example-question, .tier-option, .practice-question) { font-size: 12.3px; }
    .workbook .chapter-dense :is(.formula-grid td, .tier-why, .example-answer, .pitfall) { font-size: 11.7px; }
    .session-index {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 20px;
      margin-top: 14px;
      padding: 12px;
      background: ${colors.pale};
      font-size: 12px;
      font-weight: 600;
    }
    .session-index strong { grid-column: 1 / -1; }
    .session-index a, .session-nav { display: flex; justify-content: space-between; }
    .sheet-session .page-body { display: flex; flex-direction: column; }
    .session-tip { margin: 3px 0 6px; font-size: 12px; color: ${colors.muted}; }
    .session-list { display: flex; flex-direction: column; flex: 1; justify-content: space-evenly; }
    .session-item {
      border-top: 1px solid ${colors.line};
      padding: 7px 0;
      font-size: 13px;
      line-height: 1.35;
    }
    .session-item ol { padding-left: 26px; margin: 5px 0 0; }
    .session-item li { padding-left: 3px; }
    .session-item li::marker, .session-item strong { color: ${colors.accent}; font-weight: 700; }
    .session-item div { margin-top: 3px; }
    .session-nav { background: ${colors.pale}; font-weight: 600; padding: 8px 12px; font-size: 12px; }
    .session-sources { columns: 2; column-gap: 15px; }
    .session-sources li { break-inside: avoid; }
  </style>
</head>
<body class="${data.sessions ? "workbook" : ""}">
  ${sheets.join("\n")}
</body>
</html>`;
}

export async function renderGuidePdf(config, { output = config.defaultOutput } = {}) {
  const rawJson = fs.readFileSync(config.sourcePath, "utf8");
  const data = JSON.parse(rawJson);
  if (config.practicePath) {
    data.sessions = JSON.parse(fs.readFileSync(config.practicePath, "utf8"));
    if (data.sessions.some((session) => session.questions.length !== 10)) {
      throw new Error("Each PDF practice session must contain 10 questions.");
    }
  }
  const expectedPages = data.chapters.length + 2 + (data.sessions?.length ?? 0) * SESSION_PAGES;
  const usesMath = rawJson.includes("$");
  const html = buildHtmlDocument(data, config);

  fs.mkdirSync(path.dirname(output), { recursive: true });
  const tmpHtml = path.join(os.tmpdir(), `tocpns-${config.id}-guide-${process.pid}.html`);
  fs.writeFileSync(tmpHtml, html, "utf8");

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print" });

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
    if (usesMath && diagnostics.loadedKatexFonts.length === 0) {
      throw new Error("KaTeX web fonts did not load in Chromium.");
    }
    if (diagnostics.sheets.length !== expectedPages) {
      throw new Error(`Expected ${expectedPages} sheets, got ${diagnostics.sheets.length}.`);
    }

    const overflows = [];
    console.log(`\n=== ${config.id.toUpperCase()} (${expectedPages} pages) ===`);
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
      `Generated ${path.relative(ROOT_DIR, output)} (${expectedPages} pages${
        diagnostics.loadedKatexFonts.length ? `, KaTeX: ${diagnostics.loadedKatexFonts.join(", ")}` : ""
      })`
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
