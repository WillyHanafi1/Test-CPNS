"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import {
  badgeClassForTone,
  competitionLabel,
  formatNumber,
  formatRatio,
  formatRupiahShort,
  type PseoJabatan,
} from "@/lib/pseo";

type SortKey =
  | "formasi-desc"
  | "pelamar-desc"
  | "agency-desc"
  | "ratio-desc"
  | "ratio-asc";

type FilterMode = "all" | "with-skb" | "high-comp" | "low-comp";

export default function SkbHubClient({
  items,
}: {
  items: readonly PseoJabatan[];
}) {
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [sortBy, setSortBy] = useState<SortKey>("formasi-desc");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (filterMode === "with-skb" && item.skbMateri.length === 0) {
        return false;
      }
      if (filterMode === "high-comp" && item.competitionRatio < 20) {
        return false;
      }
      if (filterMode === "low-comp" && item.competitionRatio >= 10) {
        return false;
      }
      if (!q) return true;
      if (item.name.toLowerCase().includes(q)) return true;
      return item.topInstansi.some((ins) =>
        ins.name.toLowerCase().includes(q),
      );
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "pelamar-desc":
          return b.totalPelamarMs - a.totalPelamarMs;
        case "agency-desc":
          return b.agencyCount - a.agencyCount;
        case "ratio-desc":
          return b.competitionRatio - a.competitionRatio;
        case "ratio-asc":
          return a.competitionRatio - b.competitionRatio;
        case "formasi-desc":
        default:
          return b.totalFormasi - a.totalFormasi;
      }
    });
  }, [items, query, filterMode, sortBy]);

  return (
    <section className="stack" aria-label="Direktori 50 Jabatan CPNS Teratas">
      <div className="panel stack" style={{ gap: 16 }}>
        <div className="catalog-toolbar" style={{ marginBottom: 0 }}>
          <label className="field" htmlFor="skb-search">
            <span style={{ fontSize: 13 }}>Cari jabatan atau instansi pembuka</span>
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
                }}
              />
              <input
                id="skb-search"
                type="search"
                className="input"
                style={{ paddingLeft: 38 }}
                placeholder="Mis. Pranata Komputer, Auditor, Perencana, Analis Kebijakan..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </label>

          <label className="field" htmlFor="skb-sort" style={{ minWidth: 220 }}>
            <span style={{ fontSize: 13 }}>Urutkan berdasarkan</span>
            <select
              id="skb-sort"
              className="input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
            >
              <option value="formasi-desc">Kuota Formasi Terbanyak</option>
              <option value="pelamar-desc">Pelamar MS Terbanyak</option>
              <option value="agency-desc">Sebaran Instansi Terluas</option>
              <option value="ratio-desc">Keketatan Tertinggi</option>
              <option value="ratio-asc">Peluang Lebih Longgar</option>
            </select>
          </label>
        </div>

        <div
          className="between"
          style={{ flexWrap: "wrap", gap: 12, paddingTop: 4 }}
        >
          <div
            className="inline"
            role="group"
            aria-label="Filter jabatan"
            style={{ gap: 8 }}
          >
            {[
              { key: "all", label: "Semua (50)" },
              { key: "with-skb", label: "Ada Rujukan Silabus Lampiran II" },
              { key: "high-comp", label: "Keketatan Tinggi (≥ 1:20)" },
              { key: "low-comp", label: "Relatif Longgar (< 1:10)" },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                className="filter"
                aria-pressed={filterMode === opt.key}
                onClick={() => setFilterMode(opt.key as FilterMode)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Menampilkan <strong>{filtered.length}</strong> dari {items.length}{" "}
            jabatan terkurasi
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel empty-state">
          <h2>Jabatan tidak ditemukan</h2>
          <p style={{ margin: 0 }}>
            Coba kata kunci jabatan lain atau reset filter yang aktif.
          </p>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => {
              setQuery("");
              setFilterMode("all");
            }}
          >
            Reset pencarian
          </button>
        </div>
      ) : (
        <div
          className="panel"
          style={{ padding: 0, overflow: "hidden" }}
          role="region"
          aria-label="Daftar 50 Jabatan CPNS Teratas"
          tabIndex={0}
        >
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: 760,
                borderCollapse: "collapse",
                fontSize: 14,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--line)",
                    textAlign: "left",
                    background: "var(--surface-subtle)",
                  }}
                >
                  <th scope="col" style={{ padding: "12px 16px" }}>
                    Jabatan
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "12px 14px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Formasi
                  </th>
                  <th
                    scope="col"
                    style={{
                      padding: "12px 14px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Instansi
                  </th>
                  <th
                    scope="col"
                    style={{ padding: "12px 14px", whiteSpace: "nowrap" }}
                  >
                    Rasio Keketatan
                  </th>
                  <th
                    scope="col"
                    style={{ padding: "12px 14px", whiteSpace: "nowrap" }}
                  >
                    Silabus SKB
                  </th>
                  <th scope="col" style={{ padding: "12px 16px" }}>
                    Detail
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const comp = competitionLabel(item.competitionRatio);
                  const hasSkb = item.skbMateri.length > 0;
                  return (
                    <tr
                      key={item.slug}
                      style={{ borderBottom: "1px solid var(--line)" }}
                    >
                      <td style={{ padding: "13px 16px" }}>
                        <Link
                          href={`/kisi-kisi-skb/${item.slug}`}
                          style={{
                            fontWeight: 650,
                            color: "var(--ink)",
                            textDecoration: "none",
                          }}
                          className="hover:underline"
                        >
                          {item.name}
                        </Link>
                        <div
                          className="muted"
                          style={{ fontSize: 12, marginTop: 2 }}
                        >
                          {formatNumber(item.totalPelamarMs)} pelamar MS · Gaji{" "}
                          {formatRupiahShort(item.salaryMin)}–
                          {formatRupiahShort(item.salaryMax)}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "13px 14px",
                          textAlign: "right",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatNumber(item.totalFormasi)}
                      </td>
                      <td
                        style={{
                          padding: "13px 14px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                        className="muted"
                      >
                        {formatNumber(item.agencyCount)}
                      </td>
                      <td style={{ padding: "13px 14px", whiteSpace: "nowrap" }}>
                        <div className="inline" style={{ gap: 8 }}>
                          <span style={{ fontWeight: 600 }}>
                            {formatRatio(item.competitionRatio)}
                          </span>
                          <span className={badgeClassForTone(comp.tone)}>
                            {comp.label}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: "13px 14px", whiteSpace: "nowrap" }}>
                        {hasSkb ? (
                          <span className="badge badge-green">
                            <BookOpen size={12} aria-hidden="true" />
                            Lampiran II BKN
                          </span>
                        ) : (
                          <span className="badge badge-neutral">
                            Data Formasi & SKD
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "13px 16px", whiteSpace: "nowrap" }}>
                        <Link
                          href={`/kisi-kisi-skb/${item.slug}`}
                          className="button button-small button-secondary"
                          style={{
                            minHeight: 34,
                            padding: "5px 11px",
                            fontSize: 13,
                          }}
                        >
                          Lihat <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
