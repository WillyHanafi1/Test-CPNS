"use client";
import { useState } from "react";
import Link from "next/link";
import AppShell, { ErrorPanel } from "@/components/AppShell";
import { api } from "@/lib/api";
export default function Forgot() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  return (
    <AppShell>
      <section className="panel auth-panel stack">
        <h1>Lupa password?</h1>
        <p className="muted">
          Masukkan email akunmu untuk mendapatkan link reset password.
        </p>
        {sent ? (
          <p className="notice" role="status">
            Jika email tersebut terdaftar, link reset password akan segera
            dikirim. Cek juga folder spam.
          </p>
        ) : (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await api("/auth/forgot-password", {
                  method: "POST",
                  body: JSON.stringify({ email }),
                });
                setSent(true);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Gagal mengirim link reset password. Coba lagi.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="field">
              Email
              <input
                className="input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {error && <ErrorPanel message={error} />}
            <button className="button" disabled={busy}>
              {busy ? "Memproses…" : "Kirim link reset"}
            </button>
          </form>
        )}
        <div className="between">
          <Link className="muted" href="/login">
            ← Kembali ke masuk
          </Link>
          <Link className="muted" href="/support" style={{ fontSize: 13 }}>
            Butuh bantuan admin?
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
