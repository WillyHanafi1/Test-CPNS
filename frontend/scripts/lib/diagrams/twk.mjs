export function renderTwkDiagram(kind, colors) {
  if (!kind) return "";

  if (kind === "twk-matrix-4dim") {
    const cards = [
      {
        x: 6,
        y: 8,
        title: "Nasionalisme",
        sub: "Identitas & persatuan",
        cue: "Bangga produk/budaya · tolak SARA",
        fill: "#FFF1F2",
        stroke: colors.accent,
      },
      {
        x: 234,
        y: 8,
        title: "Bela Negara",
        sub: "Ancaman & peran profesi",
        cue: "Hoaks, siber, kedaulatan · UU 23/2019",
        fill: "#FEF3C7",
        stroke: "#B45309",
      },
      {
        x: 6,
        y: 66,
        title: "Integritas",
        sub: "Jujur saat ada celah",
        cue: "Tolak suap/gratifikasi · anti loyalitas buta",
        fill: "#ECFDF5",
        stroke: "#0F766E",
      },
      {
        x: 234,
        y: 66,
        title: "4 Konsensus",
        sub: "Ideologi & konstitusi",
        cue: "Pancasila · UUD 1945 · NKRI · Bhinneka",
        fill: "#EEF2FF",
        stroke: "#4033A0",
      },
    ];
    const markup = cards
      .map(
        (c) => `
          <rect x="${c.x}" y="${c.y}" width="220" height="50" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.2"/>
          <text x="${c.x + 10}" y="${c.y + 17}" font-size="10.2" font-weight="700" fill="${c.stroke}">${c.title}</text>
          <text x="${c.x + 210}" y="${c.y + 17}" text-anchor="end" font-size="8.4" font-weight="600" fill="${colors.muted}">${c.sub}</text>
          <text x="${c.x + 10}" y="${c.y + 36}" font-size="8.8" fill="${colors.ink}">${c.cue}</text>`
      )
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 124" width="460" height="118" aria-label="Matriks pembeda empat dimensi TWK">
          ${markup}
        </svg>
      </div>`;
  }

  if (kind === "pancasila-sila-map") {
    const items = [
      { n: "1", title: "Ketuhanan", l1: "Ibadah &", l2: "toleransi agama", col: "#9F1239", bg: "#FFF1F2" },
      { n: "2", title: "Kemanusiaan", l1: "Martabat, HAM,", l2: "anti-bully", col: "#B45309", bg: "#FFFBEB" },
      { n: "3", title: "Persatuan", l1: "Kepentingan RI,", l2: "anti-SARA", col: "#0F766E", bg: "#F0FDFA" },
      { n: "4", title: "Kerakyatan", l1: "Musyawarah &", l2: "terima putusan", col: "#4033A0", bg: "#EEF2FF" },
      { n: "5", title: "Keadilan", l1: "Hak-kewajiban", l2: "& pemerataan", col: "#1D4ED8", bg: "#EFF6FF" },
    ];
    const w = 88;
    const gap = 4;
    const startX = (460 - (5 * w + 4 * gap)) / 2;
    const boxes = items
      .map((it, idx) => {
        const x = startX + idx * (w + gap);
        return `
          <rect x="${x}" y="8" width="${w}" height="62" rx="6" fill="${it.bg}" stroke="${it.col}" stroke-width="1.15"/>
          <circle cx="${x + 13}" cy="22" r="8" fill="${it.col}"/>
          <text x="${x + 13}" y="25.2" text-anchor="middle" font-size="9" font-weight="700" fill="#FFFFFF">${it.n}</text>
          <text x="${x + 25}" y="25" font-size="8.2" font-weight="700" fill="${it.col}">${it.title}</text>
          <text x="${x + 7}" y="44" font-size="7.7" fill="${colors.ink}">${it.l1}</text>
          <text x="${x + 7}" y="57" font-size="7.7" fill="${colors.muted}">${it.l2}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 94" width="460" height="90" aria-label="Peta kunci 5 sila Pancasila">
          ${boxes}
          <rect x="${startX}" y="75" width="${5 * w + 4 * gap}" height="15" rx="4" fill="#F8FAFC" stroke="${colors.line}" stroke-width="0.8"/>
          <text x="230" y="85.5" text-anchor="middle" font-size="8.2" font-weight="600" fill="${colors.ink}">Jebakan utama: Sila 2 = martabat &amp; empati individu · Sila 5 = pemerataan publik &amp; hak-kewajiban</text>
        </svg>
      </div>`;
  }

  if (kind === "lembaga-negara-uud") {
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 112" width="460" height="106" aria-label="Bagan pembagian kewenangan lembaga negara UUD 1945">
          <rect x="130" y="4" width="200" height="22" rx="5" fill="${colors.pale}" stroke="${colors.accent}" stroke-width="1.2"/>
          <text x="230" y="18.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="${colors.accent}">UUD NRI 1945 (Hukum Dasar Tertinggi)</text>

          <line x1="230" y1="26" x2="230" y2="36" stroke="${colors.muted}" stroke-width="1"/>
          <line x1="60" y1="36" x2="400" y2="36" stroke="${colors.muted}" stroke-width="1"/>
          <line x1="60" y1="36" x2="60" y2="44" stroke="${colors.muted}" stroke-width="1"/>
          <line x1="173" y1="36" x2="173" y2="44" stroke="${colors.muted}" stroke-width="1"/>
          <line x1="287" y1="36" x2="287" y2="44" stroke="${colors.muted}" stroke-width="1"/>
          <line x1="400" y1="36" x2="400" y2="44" stroke="${colors.muted}" stroke-width="1"/>

          <rect x="6" y="44" width="108" height="62" rx="6" fill="#FFFFFF" stroke="${colors.accent}" stroke-width="1.1"/>
          <text x="60" y="59" text-anchor="middle" font-size="9.2" font-weight="700" fill="${colors.accent}">Legislatif</text>
          <text x="60" y="72" text-anchor="middle" font-size="8.2" font-weight="600" fill="${colors.ink}">MPR · DPR · DPD</text>
          <text x="60" y="84" text-anchor="middle" font-size="7.6" fill="${colors.muted}">Ubah UUD (Psl 3, 37)</text>
          <text x="60" y="96" text-anchor="middle" font-size="7.6" fill="${colors.muted}">Bentuk UU &amp; APBN</text>

          <rect x="119" y="44" width="108" height="62" rx="6" fill="#FFFFFF" stroke="#B45309" stroke-width="1.1"/>
          <text x="173" y="59" text-anchor="middle" font-size="9.2" font-weight="700" fill="#B45309">Eksekutif</text>
          <text x="173" y="72" text-anchor="middle" font-size="8.2" font-weight="600" fill="${colors.ink}">Presiden &amp; Wapres</text>
          <text x="173" y="84" text-anchor="middle" font-size="7.6" fill="${colors.muted}">Grasi/Rehab → MA</text>
          <text x="173" y="96" text-anchor="middle" font-size="7.6" fill="${colors.muted}">Amnesti/Abolisi → DPR</text>

          <rect x="233" y="44" width="108" height="62" rx="6" fill="#FFFFFF" stroke="#0F766E" stroke-width="1.1"/>
          <text x="287" y="59" text-anchor="middle" font-size="9.2" font-weight="700" fill="#0F766E">Yudikatif</text>
          <text x="287" y="72" text-anchor="middle" font-size="8.2" font-weight="600" fill="${colors.ink}">MA · MK · KY</text>
          <text x="287" y="84" text-anchor="middle" font-size="7.6" fill="${colors.muted}">MA: uji di bawah UU</text>
          <text x="287" y="96" text-anchor="middle" font-size="7.6" fill="${colors.muted}">MK: uji UU vs UUD</text>

          <rect x="346" y="44" width="108" height="62" rx="6" fill="#FFFFFF" stroke="#4033A0" stroke-width="1.1"/>
          <text x="400" y="59" text-anchor="middle" font-size="9.2" font-weight="700" fill="#4033A0">Eksaminatif</text>
          <text x="400" y="72" text-anchor="middle" font-size="8.2" font-weight="600" fill="${colors.ink}">BPK (Mandiri)</text>
          <text x="400" y="84" text-anchor="middle" font-size="7.6" fill="${colors.muted}">Audit keuangan negara</text>
          <text x="400" y="96" text-anchor="middle" font-size="7.6" fill="${colors.muted}">Lapor DPR/DPD/DPRD</text>
        </svg>
      </div>`;
  }

  if (kind === "kalimat-efektif-check") {
    const checks = [
      { n: "1", t: "S-P Jelas", d: "Tak ada 'bagi/dalam' di S" },
      { n: "2", t: "Paralel", d: "me-... dan me-..." },
      { n: "3", t: "Hemat", d: "Coret pleonasme" },
      { n: "4", t: "Koma EYD V", d: ", melainkan / , sedangkan" },
    ];
    const w = 107;
    const gap = 8;
    const startX = (460 - (4 * w + 3 * gap)) / 2;
    const items = checks
      .map((c, idx) => {
        const x = startX + idx * (w + gap);
        return `
          <rect x="${x}" y="8" width="${w}" height="48" rx="6" fill="#FFFFFF" stroke="${colors.accent}" stroke-width="1.1"/>
          <rect x="${x}" y="8" width="${w}" height="17" rx="5" fill="${colors.pale}"/>
          <text x="${x + w / 2}" y="20" text-anchor="middle" font-size="8.8" font-weight="700" fill="${colors.accent}">${c.n}. ${c.t}</text>
          <text x="${x + w / 2}" y="42" text-anchor="middle" font-size="8.1" fill="${colors.ink}">${c.d}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 64" width="460" height="60" aria-label="Empat cek cepat kalimat efektif dan EYD V">
          ${items}
        </svg>
      </div>`;
  }

  return "";
}
