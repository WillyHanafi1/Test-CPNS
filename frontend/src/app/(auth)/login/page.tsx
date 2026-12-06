"use client";
import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { GoogleLogin } from "@react-oauth/google";
import AppShell, { Loading, ErrorPanel } from "@/components/AppShell";
import PasswordInput from "@/components/PasswordInput";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { api, loginDestination, safeReturn } from "@/lib/api";
import InvitationField from "@/components/InvitationField";
import { forgetInvitation, signupReferral } from "@/lib/referrals";

function Form() {
  const { user, loading: authLoading, login, refreshSession } = useAuth();
  const { resolvedTheme } = useTheme();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeReturn(params.get("next"));
  const destination = loginDestination(
    user?.role || "participant",
    params.get("next"),
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) router.replace(destination);
  }, [user, router, destination]);

  if (authLoading || user) {
    return (
      <AppShell>
        <Loading label="Memeriksa sesi…" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="panel auth-panel stack">
        <div>
          <p className="eyebrow">SELAMAT DATANG KEMBALI</p>
          <h1>Masuk ke akunmu.</h1>
          <p className="muted" style={{ marginTop: 12 }}>
            Lanjutkan perjalanan belajarmu.
          </p>
        </div>
        {params.get("registered") && (
          <p className="notice" role="status">
            Akunmu sudah siap. Masuk untuk mulai latihan.
          </p>
        )}
        <InvitationField />
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await login(email.trim(), password);
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Koneksi belum tersedia.",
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
              required
              disabled={busy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <PasswordInput
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            disabled={busy}
            labelAction={
              <Link
                href="/forgot-password"
                className="markdown-link"
                style={{ fontSize: 13 }}
              >
                Lupa password?
              </Link>
            }
          />
          {error && <ErrorPanel message={error} />}
          <button className="button" disabled={busy}>
            {busy ? "Sedang masuk…" : "Masuk"}
          </button>
        </form>
        {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
          <div className="stack" style={{ gap: 14 }}>
            <p className="muted" style={{ textAlign: "center", fontSize: 13 }}>
              atau gunakan akun Google
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                pointerEvents: busy ? "none" : "auto",
                opacity: busy ? 0.6 : 1,
              }}
            >
              <GoogleLogin
                theme={resolvedTheme === "dark" ? "filled_black" : "outline"}
                onSuccess={async (credential) => {
                  setBusy(true);
                  setError("");
                  try {
                    await api("/auth/google", {
                      method: "POST",
                      body: JSON.stringify({
                        token: credential.credential,
                        ...signupReferral(),
                      }),
                    });
                    forgetInvitation();
                    await refreshSession();
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Gagal masuk dengan Google. Coba lagi.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                onError={() =>
                  setError("Gagal masuk dengan Google. Coba lagi.")
                }
              />
            </div>
          </div>
        )}
        <p className="muted">
          Belum punya akun?{" "}
          <Link
            className="markdown-link"
            href={`/register?next=${encodeURIComponent(next)}`}
          >
            Daftar gratis
          </Link>
        </p>
        <p className="muted" style={{ fontSize: 13 }}>
          Kendala masuk akun?{" "}
          <Link className="markdown-link" href="/support">
            Hubungi bantuan
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
export default function Login() {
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
