import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const pseo = await import("../src/lib/pseo");

const SLUG_REGEX = /^[a-z0-9-]+$/;
const STANDALONE_FORBIDDEN_RE = /\bai\b/i;

test("pSEO datasets contain exactly 50 unique instansi and 50 unique jabatan", () => {
  const instansi = pseo.getAllInstansi();
  const jabatan = pseo.getAllJabatan();

  assert.equal(instansi.length, 50, "Expected exactly 50 instansi");
  assert.equal(jabatan.length, 50, "Expected exactly 50 jabatan");

  const instansiSlugs = new Set(instansi.map((i) => i.slug));
  const jabatanSlugs = new Set(jabatan.map((j) => j.slug));

  assert.equal(instansiSlugs.size, 50, "Instansi slugs must be unique");
  assert.equal(jabatanSlugs.size, 50, "Jabatan slugs must be unique");
});

test("all instansi entries have valid slugs, positive quota, valid salary ranges, and consistent lookups", () => {
  const instansi = pseo.getAllInstansi();

  for (const item of instansi) {
    assert.match(item.slug, SLUG_REGEX, `Invalid instansi slug: ${item.slug}`);
    assert.ok(item.name.trim().length > 2, `Blank name for ${item.slug}`);
    assert.ok(
      item.totalFormasi > 0,
      `totalFormasi must be positive for ${item.slug}`,
    );
    assert.ok(
      item.totalPelamarMs >= 0,
      `totalPelamarMs must be non-negative for ${item.slug}`,
    );
    assert.ok(
      item.unitCount > 0,
      `unitCount must be positive for ${item.slug}`,
    );
    assert.ok(
      item.salaryMin > 0 && item.salaryMax > 0,
      `Salary range must be populated for ${item.slug}`,
    );
    assert.ok(
      item.salaryMin <= item.salaryMax,
      `salaryMin (${item.salaryMin}) must be <= salaryMax (${item.salaryMax}) for ${item.slug}`,
    );
    assert.equal(
      pseo.getInstansiBySlug(item.slug)?.slug,
      item.slug,
      `Lookup mismatch for ${item.slug}`,
    );
    assert.ok(
      item.topJabatan.length > 0,
      `Expected topJabatan for ${item.slug}`,
    );
    assert.ok(
      item.formasiTypes.length > 0,
      `Expected formasiTypes for ${item.slug}`,
    );
  }
});

test("all jabatan entries have valid slugs, positive quota, valid salary ranges, and clean SKB structure", () => {
  const jabatan = pseo.getAllJabatan();
  let skbMatched = 0;

  for (const item of jabatan) {
    assert.match(item.slug, SLUG_REGEX, `Invalid jabatan slug: ${item.slug}`);
    assert.ok(item.name.trim().length > 2, `Blank name for ${item.slug}`);
    assert.ok(
      item.totalFormasi > 0,
      `totalFormasi must be positive for ${item.slug}`,
    );
    assert.ok(
      item.agencyCount > 0,
      `agencyCount must be positive for ${item.slug}`,
    );
    assert.ok(
      item.salaryMin > 0 && item.salaryMax > 0,
      `Salary range must be populated for ${item.slug}`,
    );
    assert.ok(
      item.salaryMin <= item.salaryMax,
      `salaryMin (${item.salaryMin}) must be <= salaryMax (${item.salaryMax}) for ${item.slug}`,
    );
    assert.equal(
      pseo.getJabatanBySlug(item.slug)?.slug,
      item.slug,
      `Lookup mismatch for ${item.slug}`,
    );
    assert.ok(
      item.topInstansi.length > 0,
      `Expected topInstansi for ${item.slug}`,
    );
    assert.ok(Array.isArray(item.skbMateri), `skbMateri must be array for ${item.slug}`);

    if (item.skbMateri.length > 0) {
      skbMatched += 1;
      for (const sec of item.skbMateri) {
        assert.ok(sec.section.trim().length > 0);
        assert.ok(sec.items.length > 0);
      }
    }
  }

  assert.ok(
    skbMatched > 0,
    "Expected at least one jabatan matched against authentic Lampiran II SKB PDF",
  );
});

test("cross-links between instansi and jabatan always reference valid Top 50 slugs", () => {
  const instansi = pseo.getAllInstansi();
  const jabatan = pseo.getAllJabatan();
  const instansiSlugs = new Set(instansi.map((i) => i.slug));
  const jabatanSlugs = new Set(jabatan.map((j) => j.slug));

  let insToJabCount = 0;
  for (const item of instansi) {
    for (const jab of item.topJabatan) {
      if (jab.jabatanSlug !== null) {
        assert.ok(
          jabatanSlugs.has(jab.jabatanSlug),
          `Broken jabatanSlug "${jab.jabatanSlug}" in instansi "${item.slug}"`,
        );
        insToJabCount += 1;
      }
    }
  }

  let jabToInsCount = 0;
  for (const item of jabatan) {
    for (const ins of item.topInstansi) {
      if (ins.instansiSlug !== null) {
        assert.ok(
          instansiSlugs.has(ins.instansiSlug),
          `Broken instansiSlug "${ins.instansiSlug}" in jabatan "${item.slug}"`,
        );
        jabToInsCount += 1;
      }
    }
  }

  assert.ok(insToJabCount > 50, `Expected rich instansi->jabatan links, got ${insToJabCount}`);
  assert.ok(jabToInsCount > 50, `Expected rich jabatan->instansi links, got ${jabToInsCount}`);
});

test("helper formatters and competitionLabel produce expected Indonesian outputs", () => {
  assert.equal(pseo.formatRupiah(3500000), "Rp3.500.000");
  assert.equal(pseo.formatRupiah(0), "—");
  assert.equal(pseo.formatRupiahShort(3500000), "Rp3,5 jt");
  assert.equal(pseo.formatRatio(17.4), "1 : 17,4");
  assert.equal(pseo.competitionLabel(55).label, "Sangat Ketat");
  assert.equal(pseo.competitionLabel(25).label, "Ketat");
  assert.equal(pseo.competitionLabel(12).label, "Menengah");
  assert.equal(pseo.competitionLabel(5).label, "Relatif Longgar");
  assert.equal(pseo.skdSlotLimit(100), 300);
  assert.equal(pseo.skdAdvanceRatePercent(100, 1000), 30);
});

test("pSEO JSON datasets and source files contain zero standalone forbidden wording", () => {
  const filesToScan = [
    "src/content/pseo-instansi.json",
    "src/content/pseo-jabatan.json",
    "src/lib/pseo.ts",
    "src/app/formasi/page.tsx",
    "src/app/formasi/FormasiHubClient.tsx",
    "src/app/formasi/[slug]/page.tsx",
    "src/app/kisi-kisi-skb/page.tsx",
    "src/app/kisi-kisi-skb/SkbHubClient.tsx",
    "src/app/kisi-kisi-skb/[slug]/page.tsx",
  ];

  for (const rel of filesToScan) {
    const full = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(full, "utf-8");
    assert.equal(
      STANDALONE_FORBIDDEN_RE.test(content),
      false,
      `Unexpected standalone forbidden token found in ${rel}`,
    );
  }
});
