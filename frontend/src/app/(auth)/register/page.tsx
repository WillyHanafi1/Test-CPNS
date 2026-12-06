"use client";
import { Suspense, useEffect, useState } from "react";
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

function RegisterForm() {
  const { user, loading: authLoading, register, refreshSession } = useAuth();
  const { resolvedTheme } = useTheme();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeReturn(params.get("next"));
  const destination = loginDestination(
    user?.role || "participant",
    params.get("next"),
  );
  const [name, setName] = useState("");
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
          <p className="eyebrow">LANGKAH PERTAMA</p>
          <h1>Daftar akun baru.</h1>
          <p className="muted" style={{ marginTop: 12 }}>
            Daftar gratis dan mulai dengan 110 soal TO 1 tanpa biaya.
          </p>
        </div>
        <InvitationField manual />
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const trimmedName = name.trim();
            if (!trimmedName) {
              setError("Masukkan nama lengkapmu terlebih dahulu.");
              return;
            }
            setBusy(true);
            setError("");
            try {
              const signedIn = await register(
                email.trim(),
                password,
                trimmedName,
              );
              if (signedIn) {
                router.replace(destination);
              } else {
                router.push(
                  `/login?registered=true&next=${encodeURIComponent(next)}`,
                );
              }
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Pendaftaran belum berhasil.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="field">
            Nama lengkap
            <input
              className="input"
              autoComplete="name"
              required
              disabled={busy}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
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
            autoComplete="new-password"
            minLength={8}
            disabled={busy}
            hint="Gunakan sedikitnya 8 karakter."
          />
          {error && <ErrorPanel message={error} />}
          <button className="button" disabled={busy}>
            {busy ? "Membuat akun…" : "Daftar gratis"}
          </button>
        </form>
        {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
          <div className="stack" style={{ gap: 14 }}>
            <p className="muted" style={{ textAlign: "center", fontSize: 13 }}>
              atau daftar cepat dengan Google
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
                text="signup_with"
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
                        : "Gagal daftar dengan Google. Coba lagi.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                onError={() =>
                  setError("Gagal daftar dengan Google. Coba lagi.")
                }
              />
            </div>
          </div>
        )}
        <p className="muted" style={{ fontSize: 13 }}>
          Dengan mendaftar, kamu menyetujui{" "}
          <Link className="markdown-link" href="/terms">
            Ketentuan Layanan
          </Link>{" "}
          dan{" "}
          <Link className="markdown-link" href="/privacy">
            Kebijakan Privasi
          </Link>
          .
        </p>
        <div className="between" style={{ flexWrap: "wrap", gap: 8 }}>
          <p className="muted">
            Sudah terdaftar?{" "}
            <Link
              className="markdown-link"
              href={`/login?next=${encodeURIComponent(next)}`}
            >
              Masuk
            </Link>
          </p>
          <Link
            className="markdown-link"
            href="/support"
            style={{ fontSize: 13 }}
          >
            Butuh bantuan?
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

export default function Register() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Loading />
        </AppShell>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
