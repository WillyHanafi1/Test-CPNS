"use client";
import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { GoogleLogin } from "@react-oauth/google";
import AppShell, { Loading, ErrorPanel } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { api, loginDestination, safeReturn } from "@/lib/api";
import InvitationField from "@/components/InvitationField";
import { forgetInvitation, signupReferral } from "@/lib/referrals";
function Form() {
  const { user, login, refreshSession } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeReturn(params.get("next"));
  const destination = loginDestination(
    user?.role || "participant",
    params.get("next"),
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) router.replace(destination);
  }, [user, router, destination]);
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
          <p className="notice">Akunmu sudah siap. Masuk untuk mulai latihan.</p>
        )}
        {error && <ErrorPanel message={error} />}
        <InvitationField />
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await login(email, password);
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
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="field">
            Password
            <div className="inline" style={{ flexWrap: "nowrap" }}>
              <input
                className="input"
                aria-label="Password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                className="button button-secondary button-small"
                type="button"
                aria-pressed={show}
                onClick={() => setShow((v) => !v)}
              >
                {show ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </label>
          <Link href="/forgot-password" className="muted">
            Lupa password?
          </Link>
          <button className="button" disabled={busy}>
            {busy ? "Sedang masuk…" : "Masuk"}
          </button>
        </form>
        {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
          <>
            <p className="muted" style={{ textAlign: "center" }}>
              atau gunakan akun Google
            </p>
            <GoogleLogin
              onSuccess={async (credential) => {
                setBusy(true);
                setError("");
                try {
                  await api("/auth/google", {
                    method: "POST",
                    body: JSON.stringify({ token: credential.credential, ...signupReferral() }),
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
              onError={() => setError("Gagal masuk dengan Google. Coba lagi.")}
            />
          </>
        )}
        <p className="muted">
          Belum punya akun?{" "}
          <Link
            style={{ color: "var(--accent)" }}
            href={`/register?next=${encodeURIComponent(next)}`}
          >
            Daftar gratis
          </Link>
        </p>
        <p className="muted" style={{ fontSize: 13 }}>
          Kendala masuk akun?{" "}
          <Link href="/support" style={{ color: "var(--accent)" }}>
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
