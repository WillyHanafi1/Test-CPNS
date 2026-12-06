"use client";
import { useEffect, useTransition } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AppShell title="Halaman belum dapat ditampilkan.">
      <section className="panel stack" role="alert" style={{ maxWidth: 640 }}>
        <p className="muted">
          Coba muat kembali. Jika sedang mengikuti ujian, jawaban yang sudah
          dikonfirmasi tetap tercatat di server.
        </p>
        {error.digest && (
          <p className="muted" style={{ fontSize: 13 }}>
            Kode referensi: <code>{error.digest}</code>
          </p>
        )}
        <div className="inline">
          <button
            type="button"
            className="button"
            disabled={pending}
            onClick={() => startTransition(() => retry())}
          >
            {pending ? "Memuat…" : "Coba lagi"}
          </button>
          <Link className="button button-secondary" href="/">
            Ke Beranda
          </Link>
          <Link className="button button-secondary" href="/support">
            Hubungi Bantuan
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
