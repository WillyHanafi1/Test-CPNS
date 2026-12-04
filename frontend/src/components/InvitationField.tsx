"use client";

import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { captureInvitation, currentInvitation, normalizeInvitation, subscribeInvitation } from "@/lib/referrals";
import { useResource } from "@/lib/useResource";

export default function InvitationField({ manual = false }: { manual?: boolean }) {
  const saved = useSyncExternalStore(subscribeInvitation, currentInvitation, () => "");
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { data } = useResource<{ valid: boolean; first_name: string | null }>(
    `/referrals/validate?code=${encodeURIComponent(saved)}`, !!saved,
  );
  if (saved && data?.valid) {
    return (
      <aside className="notice" aria-live="polite">
        <strong>{data.first_name ? `Undangan dari ${data.first_name}` : "Undangan teman"}</strong>
        <p>Akun baru dapat membuka TO 2 gratis setelah menyelesaikan TO 1 dengan sedikitnya 55 jawaban dan waktu pengerjaan minimal 10 menit.</p>
      </aside>
    );
  }
  if (!manual) return null;
  async function applyCode() {
    const code = normalizeInvitation(input);
    if (!code) { setNotice("Masukkan delapan karakter kode undangan."); return; }
    setBusy(true);
    try {
      const result = await api<{ valid: boolean }>(`/referrals/validate?code=${encodeURIComponent(code)}`);
      if (result.valid) { captureInvitation(code); setNotice(""); }
      else setNotice("Kode belum dikenali. Periksa kembali kode dari temanmu.");
    } catch {
      setNotice("Kode belum bisa diperiksa. Silakan coba lagi.");
    } finally { setBusy(false); }
  }
  return (
    <details>
      <summary style={{ cursor: "pointer" }}>Punya kode undangan?</summary>
      <div className="stack" style={{ marginTop: 10 }}>
        <label className="field">Kode dari teman
          <input className="input" maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            value={input} onChange={(event) => { setInput(event.target.value.toUpperCase()); setNotice(""); }} />
        </label>
        <button type="button" className="button button-secondary button-small" disabled={busy} onClick={applyCode}>
          {busy ? "Memeriksa…" : "Gunakan kode"}
        </button>
        {notice && <p role="status" className="muted">{notice}</p>}
      </div>
    </details>
  );
}
