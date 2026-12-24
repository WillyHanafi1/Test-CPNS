"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import {
  badgeClassForTone,
  competitionLabel,
  formatNumber,
  formatRatio,
  formatRupiahShort,
  type PseoInstansi,
} from "@/lib/pseo";

type SortKey =
  | "formasi-desc"
  | "pelamar-desc"
  | "ratio-desc"
  | "ratio-asc"
  | "salary-desc";

const CATEGORIES = [
  "Semua",
  "Kementerian",
  "Lembaga / Badan",
  "Pemerintah Daerah",
] as const;

export default function FormasiHubClient({
  items,
}: {
  items: readonly PseoInstansi[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Semua");
  const [sortBy, setSortBy] = useState<SortKey>("formasi-desc");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (category !== "Semua" && item.category !== category) return false;
      if (!q) return true;
      if (item.name.toLowerCase().includes(q)) return true;
      return item.topJabatan.some((j) => j.name.toLowerCase().includes(q));
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "pelamar-desc":
          return b.totalPelamarMs - a.totalPelamarMs;
        case "ratio-desc":
          return b.competitionRatio - a.competitionRatio;
        case "ratio-asc":
          return a.competitionRatio - b.competitionRatio;
        case "salary-desc":
          return b.salaryMax - a.salaryMax;
        case "formasi-desc":
        default:
          return b.totalFormasi - a.totalFormasi;
      }
    });
  }, [items, query, category, sortBy]);

  return (
    <section className="stack" aria-label="Direktori 50 Instansi CPNS Teratas">
      <div className="panel stack" style={{ gap: 16 }}>
        <div className="catalog-toolbar" style={{ marginBottom: 0 }}>
          <label className="field" htmlFor="formasi-search">
            <span style={{ fontSize: 13 }}>Cari instansi atau jabatan</span>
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
                id="formasi-search"
                type="search"
                className="input"
                style={{ paddingLeft: 38 }}
                placeholder="Mis. Kementerian Keuangan, BPKP, DKI Jakarta, Auditor..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </label>

          <label
            className="field"
            htmlFor="formasi-sort"
            style={{ minWidth: 220 }}
          >
            <span style={{ fontSize: 13 }}>Urutkan berdasarkan</span>
            <select
              id="formasi-sort"
              className="input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
            >
              <option value="formasi-desc">Kuota Formasi Terbanyak</option>
              <option value="pelamar-desc">Pelamar MS Terbanyak</option>
              <option value="ratio-desc">Keketatan Tertinggi</option>
              <option value="ratio-asc">Peluang Lebih Longgar</option>
              <option value="salary-desc">Plafon Gaji Tertinggi</option>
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
            aria-label="Filter kategori instansi"
            style={{ gap: 8 }}
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className="filter"
                aria-pressed={category === cat}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Menampilkan <strong>{filtered.length}</strong> dari {items.length}{" "}
            instansi terkurasi
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel empty-state">
          <h2>Instansi tidak ditemukan</h2>
          <p style={{ margin: 0 }}>
            Coba kata kunci lain atau reset filter kategori instansi.
          </p>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => {
              setQuery("");
              setCategory("Semua");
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
          aria-label="Daftar 50 Instansi CPNS Teratas"
          tabIndex={0}
        >
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: 720,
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
                    Instansi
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
                    Pelamar MS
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
                    Rentang Gaji
                  </th>
                  <th scope="col" style={{ padding: "12px 16px" }}>
                    Detail
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const comp = competitionLabel(item.competitionRatio);
                  return (
                    <tr
                      key={item.slug}
                      style={{ borderBottom: "1px solid var(--line)" }}
                    >
                      <td style={{ padding: "13px 16px" }}>
                        <Link
                          href={`/formasi/${item.slug}`}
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
                          {item.category} · {formatNumber(item.distinctJabatanCount)}{" "}
                          jabatan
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
                        {formatNumber(item.totalPelamarMs)}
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
                      <td
                        style={{ padding: "13px 14px", whiteSpace: "nowrap" }}
                        className="muted"
                      >
                        {formatRupiahShort(item.salaryMin)} –{" "}
                        {formatRupiahShort(item.salaryMax)}
                      </td>
                      <td style={{ padding: "13px 16px", whiteSpace: "nowrap" }}>
                        <Link
                          href={`/formasi/${item.slug}`}
                          className="button button-small button-secondary"
                          style={{ minHeight: 34, padding: "5px 11px", fontSize: 13 }}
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
