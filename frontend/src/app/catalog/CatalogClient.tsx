"use client";
import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import AppShell, {
  Loading,
  ErrorPanel,
  EmptyState,
} from "@/components/AppShell";
import { PackageCard } from "@/components/PackageCard";
import { useResource } from "@/lib/useResource";
import { PackageInfo } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function CatalogClient({
  initialPackages = [],
  directorySlot = null,
}: {
  initialPackages?: PackageInfo[];
  directorySlot?: ReactNode;
}) {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("Semua");
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);
  const { data, error, loading, reload } = useResource<PackageInfo[]>(
    `/packages?limit=12&skip=${page * 12}&search=${encodeURIComponent(query)}${filter === "Semua" ? "" : "&progress=" + (filter === "Selesai" ? "finished" : "unattempted")}`,
  );
  const isDefaultView = page === 0 && !query && filter === "Semua";
  const items = data ?? (isDefaultView ? initialPackages : []);
  const showLoading = loading && items.length === 0;
  return (
    <AppShell
      title="Paket soal"
      description="Pilih paket simulasi SKD, lalu pelajari pembahasannya setelah ujian."
      action={
        !user?.is_pro ? (
          <Link className="button button-secondary" href="/catalog/upgrade">
            Lihat Paket Pro
          </Link>
        ) : (
          <span className="badge badge-green">Pro aktif</span>
        )
      }
    >
      <div className="hots-strip" role="note">
        <Sparkles size={15} aria-hidden="true" />
        <span>
          Latihan mencakup soal pengetahuan, penerapan, dan penalaran{" "}
          <strong>(HOTS)</strong>.
        </span>
      </div>
      <div className="catalog-toolbar">
        <label className="field">
          Cari paket
          <input
            className="input"
            placeholder="Nama paket latihan…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {user && (
          <div className="filters" aria-label="Status latihan">
            {["Semua", "Belum dikerjakan", "Selesai"].map((f) => (
              <button
                type="button"
                className="filter"
                aria-pressed={filter === f}
                onClick={() => {
                  setFilter(f);
                  setPage(0);
                }}
                key={f}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
      <h2 className="sr-only">Daftar paket simulasi SKD CPNS</h2>
      {error && items.length === 0 ? (
        <ErrorPanel message={error} retry={reload} />
      ) : showLoading ? (
        <Loading label="Menyiapkan paket latihan…" />
      ) : items.length ? (
        <div className="package-grid">
          {items.map((p) => (
            <PackageCard key={p.id} {...p} />
          ))}
        </div>
      ) : (
        <EmptyState title="Tak ada paket yang cocok">
          <p>Coba kata kunci lain atau pilih filter Semua.</p>
        </EmptyState>
      )}
      {(page > 0 || items.length === 12) && (
        <div
          className="inline"
          style={{ justifyContent: "center", marginTop: 30 }}
        >
          <button
            type="button"
            className="button button-secondary"
            disabled={page === 0 || loading}
            onClick={() => setPage((n) => n - 1)}
          >
            Sebelumnya
          </button>
          <span className="muted">Halaman {page + 1}</span>
          <button
            type="button"
            className="button button-secondary"
            disabled={loading || items.length < 12}
            onClick={() => setPage((n) => n + 1)}
          >
            Berikutnya
          </button>
        </div>
      )}
      {directorySlot}
    </AppShell>
  );
}
