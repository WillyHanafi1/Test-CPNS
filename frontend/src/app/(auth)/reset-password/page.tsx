"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell, { Loading, ErrorPanel } from "@/components/AppShell";
import PasswordInput from "@/components/PasswordInput";
import { api } from "@/lib/api";

const RESET_TOKEN_KEY = "tocpns_reset_token";

function readInitialToken(paramToken: string | null) {
  if (paramToken) {
    try {
      sessionStorage.setItem(RESET_TOKEN_KEY, paramToken);
    } catch {
      /* ignore blocked storage */
    }
    return paramToken;
  }
  try {
    return sessionStorage.getItem(RESET_TOKEN_KEY);
  } catch {
    return null;
  }
}

function Form() {
  const params = useSearchParams();
  const [token] = useState<string | null>(() =>
    readInitialToken(params.get("token")),
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location.search.includes("token=")
    ) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <AppShell>
      <section className="panel auth-panel stack">
        <div>
          <p className="eyebrow">ATUR ULANG PASSWORD</p>
          <h1>Buat password baru.</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            Gunakan password minimal 8 karakter agar akunmu tetap aman.
          </p>
        </div>
        {!token ? (
          <>
            <ErrorPanel message="Link reset password tidak lengkap atau sudah kedaluwarsa. Minta link baru." />
            <div className="inline">
              <Link className="button" href="/forgot-password">
                Minta link baru
              </Link>
              <Link className="button button-secondary" href="/login">
                Kembali ke Masuk
              </Link>
            </div>
          </>
        ) : sent ? (
          <>
            <p className="notice" role="status">
              Password berhasil diperbarui. Silakan masuk dengan password
              barumu.
            </p>
            <Link className="button" href="/login">
              Masuk ke akun
            </Link>
          </>
        ) : (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              if (password !== confirm) {
                setError("Password dan konfirmasinya berbeda.");
                return;
              }
              setBusy(true);
              try {
                await api("/auth/reset-password", {
                  method: "POST",
                  body: JSON.stringify({ token, new_password: password }),
                });
                try {
                  sessionStorage.removeItem(RESET_TOKEN_KEY);
                } catch {
                  /* ignore */
                }
                setSent(true);
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Gagal mengganti password. Coba lagi.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <PasswordInput
              label="Password baru"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              minLength={8}
              disabled={busy}
              hint="Gunakan sedikitnya 8 karakter."
            />
            <PasswordInput
              label="Ulangi password"
              value={confirm}
              onChange={setConfirm}
              autoComplete="new-password"
              minLength={8}
              disabled={busy}
            />
            {mismatch && (
              <p
                role="status"
                style={{ fontSize: 13, color: "var(--danger)", margin: 0 }}
              >
                Konfirmasi password belum sama dengan password baru.
              </p>
            )}
            {error && <ErrorPanel message={error} />}
            <button className="button" disabled={busy || mismatch}>
              {busy ? "Memperbarui…" : "Simpan password baru"}
            </button>
            <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
              <Link className="muted" href="/forgot-password">
                Link kedaluwarsa? Minta baru
              </Link>
              <Link
                className="markdown-link"
                href="/support"
                style={{ fontSize: 13 }}
              >
                Butuh bantuan admin?
              </Link>
            </div>
          </form>
        )}
      </section>
    </AppShell>
  );
}
export default function Reset() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Loading />
        </AppShell>
      }
    >
      <Form />
    </Suspense>
  );
}
