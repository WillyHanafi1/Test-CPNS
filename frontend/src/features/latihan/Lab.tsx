"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  Grid3X3,
  Shuffle,
  Layers,
  ScanEye,
  ListChecks,
  Files,
  Download,
  Trash2,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { useAuth } from "@/context/AuthContext";
import s from "./lab.module.css";
const links = [
  ["/latihan", "Kecermatan", ScanEye],
  ["/latihan/penjumlahan", "Penjumlahan", Calculator],
  ["/latihan/memori", "Memori", Grid3X3],
  ["/latihan/aturan", "Ganti aturan", Shuffle],
  ["/latihan/simulasi", "Simulasi", Layers],
  ["/latihan/refleksi", "Refleksi", ListChecks],
  ["/latihan/skb-ptk", "SKB CAT PTK", Files],
] as const;
export function Lab({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  return (
    <AppShell>
      <div className={s.lab}>
        <nav className={s.tabs} aria-label="Latihan mandiri">
          {links.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
        {loading ? (
          <p role="status">Menyiapkan latihan…</p>
        ) : (
          <div key={user?.id ?? "guest"}>{children}</div>
        )}
      </div>
    </AppShell>
  );
}
export function useRecord<T>(kind: string, initial: T) {
  const { user } = useAuth();
  const key = "tocpns:practice:1:" + kind + ":" + (user?.id ?? "guest");
  const [warning, warn] = useState(false);
  const [data, set] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  function save(next: T) {
    set(next);
    try {
      if (next === initial || (Array.isArray(next) && !next.length))
        localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  return { key, data, save, warning };
}
export function History({
  children,
  clear,
  data,
  warning,
}: {
  children: ReactNode;
  clear: () => void;
  data: unknown;
  warning: boolean;
}) {
  const [confirm, ask] = useState(false);
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "riwayat-latihan.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className={s.card}>
      <div className={s.row}>
        <h2>Riwayat di perangkat ini</h2>
        <div className={s.actions}>
          <button onClick={download}>
            <Download size={16} /> Ekspor
          </button>
          <button onClick={() => ask(true)}>
            <Trash2 size={16} /> Hapus
          </button>
        </div>
      </div>
      {warning && (
        <p role="alert">
          Penyimpanan browser tidak tersedia. Ekspor sebelum meninggalkan
          halaman.
        </p>
      )}
      {children}
      <Modal
        open={confirm}
        title="Hapus riwayat modul ini?"
        onClose={() => ask(false)}
      >
        <p>
          Hasil dan progres latihan ini di browser akan dihapus. Riwayat SKD
          tetap tersimpan.
        </p>
        <button
          className="button"
          onClick={() => {
            clear();
            ask(false);
          }}
        >
          Hapus riwayat
        </button>
      </Modal>
    </section>
  );
}
export function Stats({ pairs }: { pairs: [string, string | number][] }) {
  return (
    <dl className={s.stats}>
      {pairs.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function useTop() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
}
export const stamp = (time: number) =>
  new Date(time).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const format = (x: number | null, suffix = "") =>
  x === null
    ? "—"
    : x.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + suffix;
