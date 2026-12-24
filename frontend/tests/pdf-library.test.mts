import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");
const PUBLIC_DIR = path.join(FRONTEND_DIR, "public");
const LIBRARY_PATH = path.join(
  FRONTEND_DIR,
  "src",
  "content",
  "pdf-library.json",
);

interface PdfLibraryEntry {
  slug: string;
  title: string;
  category: string;
  kind: string;
  questionCount: number | null;
  pages: number;
  sizeKb: number;
  href: string;
  description: string;
  highlights: string[];
  webGuideHref?: string;
  webGuideLabel?: string;
}

const VALID_CATEGORIES = new Set(["SKD Lengkap", "TWK", "TIU", "TKP"]);

function loadLibrary(): PdfLibraryEntry[] {
  const raw = fs.readFileSync(LIBRARY_PATH, "utf8");
  const parsed = JSON.parse(raw);
  assert.ok(Array.isArray(parsed), "pdf-library.json must export an array");
  return parsed as PdfLibraryEntry[];
}

test("pdf-library.json contains exactly 14 public PDFs with unique slugs and hrefs", () => {
  const items = loadLibrary();
  assert.equal(items.length, 14, "Expected 14 public PDF entries");

  const slugs = new Set<string>();
  const hrefs = new Set<string>();

  for (const item of items) {
    assert.ok(item.slug.trim().length > 0, "slug must be non-empty");
    assert.equal(slugs.has(item.slug), false, `Duplicate slug: ${item.slug}`);
    slugs.add(item.slug);

    assert.ok(
      item.href.startsWith("/panduan/") && item.href.endsWith(".pdf"),
      `Unexpected href format: ${item.href}`,
    );
    assert.equal(hrefs.has(item.href), false, `Duplicate href: ${item.href}`);
    hrefs.add(item.href);

    assert.ok(
      VALID_CATEGORIES.has(item.category),
      `Invalid category "${item.category}" on ${item.slug}`,
    );
    assert.ok(
      Number.isInteger(item.pages) && item.pages > 0,
      `Invalid pages on ${item.slug}`,
    );
    assert.ok(
      Number.isInteger(item.sizeKb) && item.sizeKb > 0,
      `Invalid sizeKb on ${item.slug}`,
    );
    assert.ok(item.title.trim().length > 5, `Title too short on ${item.slug}`);
    assert.ok(
      item.description.trim().length > 20,
      `Description too short on ${item.slug}`,
    );
    assert.ok(
      Array.isArray(item.highlights) && item.highlights.length >= 2,
      `Highlights missing on ${item.slug}`,
    );
  }
});

test("every PDF in pdf-library.json exists under frontend/public with valid PDF header and accurate sizeKb", () => {
  const items = loadLibrary();

  for (const item of items) {
    const relativePath = item.href.replace(/^\/+/, "");
    const fullPath = path.join(PUBLIC_DIR, relativePath);
    assert.equal(
      fs.existsSync(fullPath),
      true,
      `Missing physical PDF file for ${item.slug}: ${fullPath}`,
    );

    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 0, `Empty PDF file: ${fullPath}`);

    const actualKb = Math.round(stat.size / 1024);
    assert.equal(
      item.sizeKb,
      actualKb,
      `sizeKb mismatch for ${item.slug}: JSON has ${item.sizeKb}, disk has ${actualKb}`,
    );

    const fd = fs.openSync(fullPath, "r");
    try {
      const header = Buffer.alloc(5);
      fs.readSync(fd, header, 0, 5, 0);
      assert.equal(
        header.toString("ascii"),
        "%PDF-",
        `File does not start with %PDF- signature: ${fullPath}`,
      );
    } finally {
      fs.closeSync(fd);
    }
  }
});

test("pdf-library.json and new panduan pages contain zero standalone 'AI' wording", () => {
  const filesToCheck = [
    LIBRARY_PATH,
    path.join(
      FRONTEND_DIR,
      "src",
      "app",
      "panduan",
      "bank-soal-pdf",
      "PdfLibraryClient.tsx",
    ),
    path.join(
      FRONTEND_DIR,
      "src",
      "app",
      "panduan",
      "bank-soal-pdf",
      "page.tsx",
    ),
    path.join(
      FRONTEND_DIR,
      "src",
      "app",
      "panduan",
      "bank-soal-pdf",
      "opengraph-image.tsx",
    ),
    path.join(
      FRONTEND_DIR,
      "src",
      "app",
      "panduan",
      "skor-aman-skd-cpns",
      "page.tsx",
    ),
    path.join(
      FRONTEND_DIR,
      "src",
      "app",
      "panduan",
      "skor-aman-skd-cpns",
      "opengraph-image.tsx",
    ),
  ];

  for (const filePath of filesToCheck) {
    const content = fs.readFileSync(filePath, "utf8");
    const match = content.match(/\bAI\b/i);
    assert.equal(
      match,
      null,
      `Found standalone "AI" wording in ${path.relative(FRONTEND_DIR, filePath)}: ${match?.[0]}`,
    );
  }
});
