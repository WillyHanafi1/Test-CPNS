"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell, { ErrorPanel, Loading } from "@/components/AppShell";
import { api } from "@/lib/api";

function ForgotForm() {
  const params = useSearchParams();
  const fromAccount = params.get("from") === "account";
  const [email, setEmail] = useState(() => params.get("email") || "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  return (
    <AppShell>
      <section className="panel auth-panel stack">
        <div>
          <p className="eyebrow">PEMULIHAN AKUN</p>
          <h1>{fromAccount ? "Ganti password" : "Lupa password?"}</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            Masukkan email akunmu untuk menerima tautan pengaturan password
            baru.
          </p>
        </div>
        {sent ? (
          <div className="stack" style={{ gap: 14 }}>
            <p className="notice" role="status">
              Jika <strong>{email}</strong> terdaftar, tautan reset password
              sudah kami kirim. Periksa juga folder spam atau promosi.
            </p>
            <div className="inline">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setSent(false);
                  setError("");
                }}
              >
                Gunakan email lain / Kirim ulang
              </button>
              <Link className="button" href={fromAccount ? "/account" : "/login"}>
                {fromAccount ? "Kembali ke Akun" : "Kembali ke Masuk"}
              </Link>
            </div>
          </div>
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
                  body: JSON.stringify({ email: email.trim() }),
                });
                setSent(true);
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Gagal mengirim link reset password. Coba lagi.",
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
                spellCheck={false}
                placeholder="nama@email.com"
                disabled={busy}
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
        <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
          <Link className="muted" href={fromAccount ? "/account" : "/login"}>
            ← {fromAccount ? "Kembali ke akun" : "Kembali ke masuk"}
          </Link>
          <Link
            className="markdown-link"
            href="/support"
            style={{ fontSize: 13 }}
          >
            Butuh bantuan admin?
          </Link>
        </div>
      </section>
    </AppShell>
  );
}

export default function Forgot() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Loading />
        </AppShell>
      }
    >
      <ForgotForm />
    </Suspense>
  );
}
