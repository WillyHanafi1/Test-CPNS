"use client";

import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import {
  captureInvitation,
  currentInvitation,
  forgetInvitation,
  normalizeInvitation,
  subscribeInvitation,
  tryoutBonusRequirement,
} from "@/lib/referrals";
import { useResource } from "@/lib/useResource";

export default function InvitationField({ manual = false }: { manual?: boolean }) {
  const saved = useSyncExternalStore(
    subscribeInvitation,
    currentInvitation,
    () => "",
  );
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, loading } = useResource<{
    valid: boolean;
    first_name: string | null;
  }>(`/referrals/validate?code=${encodeURIComponent(saved)}`, !!saved);

  if (saved && loading) {
    return (
      <p className="muted" role="status" style={{ fontSize: 13 }}>
        Memeriksa kode undangan…
      </p>
    );
  }

  if (saved && data?.valid) {
    return (
      <aside className="notice" aria-live="polite" style={{ alignItems: "flex-start" }}>
        <div className="stack" style={{ gap: 4, flex: "1 1 200px" }}>
          <strong>
            {data.first_name
              ? `Undangan dari ${data.first_name}`
              : "Undangan teman"}
          </strong>
          <p style={{ fontSize: 13.5 }}>
            Daftar lewat undangan ini dan selesaikan TO 1 untuk buka TO 2
            gratis. {tryoutBonusRequirement}
          </p>
        </div>
        {manual && (
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => {
              forgetInvitation();
              setInput("");
              setNotice("");
            }}
          >
            Ganti kode
          </button>
        )}
      </aside>
    );
  }

  if (!manual) return null;

  async function applyCode(rawValue = input) {
    const code = normalizeInvitation(rawValue);
    if (!code) {
      setNotice(
        "Kode harus 8 karakter huruf/angka valid (tanpa 0, 1, I, L, O, U).",
      );
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ valid: boolean }>(
        `/referrals/validate?code=${encodeURIComponent(code)}`,
      );
      if (result.valid) {
        captureInvitation(code);
        setInput("");
        setNotice("");
      } else {
        setNotice("Kode tidak ditemukan. Cek lagi kode dari temanmu.");
      }
    } catch {
      setNotice("Gagal memeriksa kode. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details>
      <summary style={{ cursor: "pointer", fontWeight: 500 }}>
        Punya kode undangan?
      </summary>
      <div className="stack" style={{ marginTop: 10, gap: 10 }}>
        <label className="field">
          Kode dari teman
          <div className="inline" style={{ flexWrap: "nowrap", gap: 8 }}>
            <input
              className="input"
              maxLength={8}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Contoh: K7M9P2XR"
              disabled={busy}
              value={input}
              onChange={(event) => {
                const nextVal = event.target.value
                  .toUpperCase()
                  .replace(/\s+/g, "");
                setInput(nextVal);
                setNotice("");
                if (nextVal.length === 8 && normalizeInvitation(nextVal)) {
                  void applyCode(nextVal);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void applyCode();
                }
              }}
            />
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={busy || !input.trim()}
              onClick={() => void applyCode()}
            >
              {busy ? "Memeriksa…" : "Gunakan kode"}
            </button>
          </div>
        </label>
        {notice && (
          <p
            role="alert"
            style={{ fontSize: 13, color: "var(--danger)", margin: 0 }}
          >
            {notice}
          </p>
        )}
      </div>
    </details>
  );
}
