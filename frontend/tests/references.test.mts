import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const refs = await import("../src/lib/references");

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");
const SRC_DIR = path.join(FRONTEND_DIR, "src");
const PUBLIC_DIR = path.join(FRONTEND_DIR, "public");

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

test("local KepmenPANRB 674/2026 PDF exists in frontend/public with valid PDF signature", () => {
  const rel = refs.KEPMENPANRB_674_2026_PDF_PATH.replace(/^\/+/, "");
  const fullPath = path.join(PUBLIC_DIR, rel);
  assert.equal(
    fs.existsSync(fullPath),
    true,
    `Missing local regulation PDF at ${fullPath}`,
  );

  const stat = fs.statSync(fullPath);
  assert.ok(stat.size > 100_000, `Unexpectedly small PDF file: ${stat.size} bytes`);

  const fd = fs.openSync(fullPath, "r");
  try {
    const header = Buffer.alloc(5);
    fs.readSync(fd, header, 0, 5, 0);
    assert.equal(header.toString("ascii"), "%PDF-");
  } finally {
    fs.closeSync(fd);
  }
});

test("kepmenpanrb674Href and canonical helper format page anchors cleanly", () => {
  assert.equal(refs.kepmenpanrb674Href(), "/dokumen/2026kepmenpanrb674.pdf");
  assert.equal(refs.kepmenpanrb674Href(23), "/dokumen/2026kepmenpanrb674.pdf#page=23");
  assert.equal(refs.kepmenpanrb674Href(0), "/dokumen/2026kepmenpanrb674.pdf");
  assert.equal(
    refs.kepmenpanrb674CanonicalUrl(15),
    "https://tocpns.my.id/dokumen/2026kepmenpanrb674.pdf#page=15",
  );
  assert.equal(
    refs.OFFICIAL_REGULATION_URLS.kepmenpanrb674Pdf,
    "/dokumen/2026kepmenpanrb674.pdf",
  );
});

test("frontend/src contains zero references to decommissioned or WAF-blocked JDIH URLs", () => {
  const forbiddenPatterns = [
    "https://data-jdih.menpan.go.id/",
    "https://jdih.dpr.go.id/setjen/index/id/UUD-1945",
  ];
  const files = walkFiles(SRC_DIR).filter((file) =>
    /\.(ts|tsx|js|jsx|mjs|mts|json|md)$/.test(file),
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        content.includes(pattern),
        false,
        `Found forbidden dead/blocked URL "${pattern}" in ${path.relative(FRONTEND_DIR, file)}`,
      );
    }
  }
});
