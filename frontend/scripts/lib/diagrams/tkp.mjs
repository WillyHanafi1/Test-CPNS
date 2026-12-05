export function renderTkpDiagram(kind, colors) {
  if (!kind) return "";

  if (kind === "tkp-ladder-5to1") {
    const levels = [
      {
        score: "Skor 5",
        label: "Proaktif · Akar Masalah · Sistemik · Taat SOP",
        bg: "#ECFDF5",
        border: "#0F766E",
        badge: "#0F766E",
        w: 444,
      },
      {
        score: "Skor 4",
        label: "Positif & sopan, tetapi parsial / reaktif / satu arah",
        bg: "#FFFBEB",
        border: "#D97706",
        badge: "#B45309",
        w: 406,
      },
      {
        score: "Skor 3",
        label: "Normatif / standar minimal tanpa perbaikan sistem",
        bg: "#F8FAFC",
        border: "#94A3B8",
        badge: "#475569",
        w: 368,
      },
      {
        score: "Skor 1–2",
        label: "Pasif, menunda, menyalahkan, main hakim, atau langgar SOP",
        bg: "#FEF2F2",
        border: "#DC2626",
        badge: "#B91C1C",
        w: 374,
      },
    ];
    const rows = levels
      .map((lv, idx) => {
        const y = 6 + idx * 26;
        return `
          <rect x="8" y="${y}" width="${lv.w}" height="21" rx="5" fill="${lv.bg}" stroke="${lv.border}" stroke-width="1"/>
          <rect x="8" y="${y}" width="54" height="21" rx="5" fill="${lv.badge}"/>
          <text x="35" y="${y + 13.8}" text-anchor="middle" font-size="8.8" font-weight="700" fill="#FFFFFF">${lv.score}</text>
          <text x="70" y="${y + 13.8}" font-size="8.8" font-weight="600" fill="${colors.ink}">${lv.label}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 112" width="460" height="106" aria-label="Tangga gradasi skor 5 sampai 1 TKP">
          ${rows}
        </svg>
      </div>`;
  }

  if (kind === "tkp-dilemma-quadrant") {
    const boxes = [
      {
        x: 6,
        y: 8,
        title: "Empati vs SOP",
        rule: "Bantu maksimal DI DALAM aturan",
        bad: "Jangan langgar syarat demi kasihan",
        col: colors.accent,
        bg: "#F0FDFA",
      },
      {
        x: 234,
        y: 8,
        title: "Bantu Rekan vs Tupoksi",
        rule: "Amankan tugas utama, lalu bantu",
        bad: "Jangan abaikan target inti sendiri",
        col: "#4033A0",
        bg: "#EEF2FF",
      },
      {
        x: 6,
        y: 64,
        title: "Cepat vs Aman (TIK)",
        rule: "Efisien + jaga privasi & hak akses",
        bad: "Jangan bagi akun / pakai bajakan",
        col: "#B45309",
        bg: "#FFFBEB",
      },
      {
        x: 234,
        y: 64,
        title: "Atasan Salah vs Loyalitas",
        rule: "Tolak halus, ingatkan aturan, lapor jalur resmi",
        bad: "Jangan ikut melanggar atau diam",
        col: "#9F1239",
        bg: "#FFF1F2",
      },
    ];
    const items = boxes
      .map(
        (b) => `
          <rect x="${b.x}" y="${b.y}" width="220" height="48" rx="6" fill="${b.bg}" stroke="${b.col}" stroke-width="1.15"/>
          <text x="${b.x + 10}" y="${b.y + 15}" font-size="9.5" font-weight="700" fill="${b.col}">${b.title}</text>
          <text x="${b.x + 10}" y="${b.y + 29}" font-size="8.4" font-weight="600" fill="${colors.ink}">✓ ${b.rule}</text>
          <text x="${b.x + 10}" y="${b.y + 42}" font-size="8" fill="${colors.muted}">✗ ${b.bad}</text>`
      )
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 118" width="460" height="112" aria-label="Empat aturan prioritas dilema ganda TKP">
          ${items}
        </svg>
      </div>`;
  }

  if (kind === "tkp-antirad-escalation") {
    const steps = [
      {
        x: 8,
        t: "1. Verifikasi & Saring",
        d1: "Cek fakta & perilaku nyata",
        d2: "Hindari stereotip penampilan",
        col: "#0F766E",
        bg: "#F0FDFA",
      },
      {
        x: 158,
        t: "2. Dialog & Cegah",
        d1: "Luruskan dengan data/etika",
        d2: "Hentikan sebaran di grup resmi",
        col: "#B45309",
        bg: "#FFFBEB",
      },
      {
        x: 308,
        t: "3. Lapor Berjenjang",
        d1: "Atasan / PPK / aparat resmi",
        d2: "Anti diam & anti main hakim",
        col: "#9F1239",
        bg: "#FFF1F2",
      },
    ];
    const boxes = steps
      .map(
        (s) => `
          <rect x="${s.x}" y="10" width="142" height="58" rx="6" fill="${s.bg}" stroke="${s.col}" stroke-width="1.2"/>
          <text x="${s.x + 71}" y="26" text-anchor="middle" font-size="9.2" font-weight="700" fill="${s.col}">${s.t}</text>
          <text x="${s.x + 71}" y="42" text-anchor="middle" font-size="8.1" fill="${colors.ink}">${s.d1}</text>
          <text x="${s.x + 71}" y="55" text-anchor="middle" font-size="8.1" fill="${colors.muted}">${s.d2}</text>`
      )
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 76" width="460" height="72" aria-label="Tangga eskalasi respons anti radikalisme">
          <defs>
            <marker id="tkp-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${colors.muted}"/>
            </marker>
          </defs>
          ${boxes}
          <line x1="150" y1="39" x2="156" y2="39" stroke="${colors.muted}" stroke-width="1.3" marker-end="url(#tkp-arr)"/>
          <line x1="300" y1="39" x2="306" y2="39" stroke="${colors.muted}" stroke-width="1.3" marker-end="url(#tkp-arr)"/>
        </svg>
      </div>`;
  }

  return "";
}
