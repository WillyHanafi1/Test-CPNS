"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, FileText, Search } from "lucide-react";

export type PdfCategory = "SKD Lengkap" | "TWK" | "TIU" | "TKP";

export interface PdfLibraryItem {
  slug: string;
  title: string;
  category: PdfCategory;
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

type CategoryFilter = "Semua" | PdfCategory;

const CATEGORIES: readonly CategoryFilter[] = [
  "Semua",
  "SKD Lengkap",
  "TWK",
  "TIU",
  "TKP",
];

function categoryBadgeClass(category: PdfCategory): string {
  switch (category) {
    case "SKD Lengkap":
      return "badge";
    case "TWK":
      return "badge badge-amber";
    case "TIU":
      return "badge badge-green";
    case "TKP":
      return "badge badge-neutral";
  }
}

function formatSizeKb(sizeKb: number): string {
  return `${sizeKb.toLocaleString("id-ID")} KB`;
}

export default function PdfLibraryClient({
  items,
}: {
  items: PdfLibraryItem[];
}) {
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("Semua");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const map: Record<CategoryFilter, number> = {
      Semua: items.length,
      "SKD Lengkap": 0,
      TWK: 0,
      TIU: 0,
      TKP: 0,
    };
    for (const item of items) {
      map[item.category] += 1;
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== "Semua" && item.category !== selectedCategory) {
        return false;
      }
      if (!normalized) return true;
      const haystack = [
        item.title,
        item.category,
        item.kind,
        item.description,
        ...item.highlights,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [items, selectedCategory, query]);

  return (
    <div className="stack">
      <div className="catalog-toolbar" style={{ marginBottom: 4 }}>
        <div
          className="filters"
          role="group"
          aria-label="Filter kategori PDF bank soal CPNS"
        >
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className="filter"
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
            >
              {category} ({counts[category]})
            </button>
          ))}
        </div>

        <label className="field" style={{ maxWidth: 320 }}>
          <span className="sr-only">Cari modul atau drill PDF</span>
          <div style={{ position: "relative" }}>
            <Search
              size={16}
              aria-hidden="true"
              style={{
                position: "absolute",
                left: 13,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--muted)",
                pointerEvents: "none",
              }}
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 38 }}
              placeholder="Cari deret, pekerja, TWK, TKP..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </label>
      </div>

      {selectedCategory === "TKP" && (
        <div className="notice" role="status">
          <span>
            Selain modul khusus TKP di bawah, latihan soal TKP HOTS juga
            tersedia pada paket <strong>SKD Lengkap</strong> (Drill Paket 1 &amp;
            Paket 2).
          </span>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => setSelectedCategory("SKD Lengkap")}
          >
            Lihat SKD Lengkap
          </button>
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="panel empty-state">
          <FileText size={32} aria-hidden="true" />
          <h2>Tidak ada PDF yang cocok</h2>
          <p style={{ maxWidth: 420 }}>
            Coba hapus kata kunci pencarian atau pilih kategori &ldquo;Semua&rdquo;
            untuk menampilkan seluruh {items.length} berkas PDF gratis.
          </p>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => {
              setSelectedCategory("Semua");
              setQuery("");
            }}
          >
            Tampilkan semua PDF
          </button>
        </div>
      ) : (
        <div className="package-grid">
          {filteredItems.map((item) => (
            <article key={item.slug} className="panel package-item">
              <div className="between" style={{ gap: 8, flexWrap: "wrap" }}>
                <span className={categoryBadgeClass(item.category)}>
                  {item.category}
                </span>
                <span className="badge badge-neutral">{item.kind}</span>
              </div>

              <h3 style={{ margin: 0 }}>{item.title}</h3>

              <div className="package-meta-row">
                {item.questionCount !== null && (
                  <span>
                    <strong style={{ color: "var(--ink)" }}>
                      {item.questionCount}
                    </strong>{" "}
                    soal
                  </span>
                )}
                <span>{item.pages} halaman</span>
                <span>{formatSizeKb(item.sizeKb)}</span>
              </div>

              <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
                {item.description}
              </p>

              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                {item.highlights.map((tag) => (
                  <li
                    key={tag}
                    style={{
                      fontSize: 12,
                      padding: "3px 9px",
                      borderRadius: 6,
                      background: "var(--surface-subtle)",
                      color: "var(--muted)",
                    }}
                  >
                    {tag}
                  </li>
                ))}
              </ul>

              <footer style={{ marginTop: "auto" }}>
                <div className="package-actions" style={{ flexWrap: "wrap" }}>
                  <a
                    href={item.href}
                    download
                    className="button button-small package-actions-primary"
                  >
                    <Download size={15} aria-hidden="true" />
                    Unduh PDF
                  </a>
                  {item.webGuideHref && item.webGuideLabel && (
                    <Link
                      href={item.webGuideHref}
                      className="button button-small button-secondary"
                    >
                      {item.webGuideLabel}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
