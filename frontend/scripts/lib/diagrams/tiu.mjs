function triangleSvg(cx, cy, filled, stroke, size = 7) {
  const pts = `${cx},${cy - size} ${cx - size},${cy + size * 0.78} ${cx + size},${cy + size * 0.78}`;
  return `<polygon points="${pts}" fill="${filled ? stroke : "none"}" stroke="${stroke}" stroke-width="1.35" stroke-linejoin="round"/>`;
}

export function renderTiuDiagram(kind, colors) {
  if (!kind) return "";

  if (kind === "venn") {
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 116" width="460" height="112" aria-label="Diagram himpunan silogisme">
          <circle cx="176" cy="58" r="39" fill="#EFEDFF" stroke="${colors.accent}" stroke-width="1.3"/>
          <text x="176" y="13" text-anchor="middle" font-size="9.5" font-weight="700" fill="${colors.accent}">Punya kartu akses</text>

          <circle cx="178" cy="61" r="23" fill="#FFFFFF" stroke="${colors.accent}" stroke-width="1.2"/>
          <text x="180" y="59" text-anchor="middle" font-size="8.6" fill="${colors.ink}">Relawan</text>
          <text x="180" y="70" text-anchor="middle" font-size="8.6" fill="${colors.ink}">malam</text>

          <circle cx="126" cy="63" r="26" fill="none" stroke="${colors.teal}" stroke-width="1.4" stroke-dasharray="4 2.5"/>
          <text x="86" y="34" text-anchor="middle" font-size="9.5" font-weight="700" fill="${colors.teal}">Tim arsip</text>

          <circle cx="156" cy="61" r="3.8" fill="${colors.teal}"/>
          <text x="148" y="110" text-anchor="middle" font-size="8.8" font-weight="700" fill="${colors.teal}">● anggota irisan (punya kartu akses, bukan tamu)</text>

          <text x="258" y="56" text-anchor="middle" font-size="8.5" fill="${colors.muted}">terpisah</text>
          <text x="258" y="67" text-anchor="middle" font-size="8.5" fill="${colors.muted}">(tidak beririsan)</text>

          <circle cx="332" cy="58" r="28" fill="#FFFFFF" stroke="${colors.muted}" stroke-width="1.2"/>
          <text x="332" y="61" text-anchor="middle" font-size="9.5" font-weight="700" fill="${colors.muted}">Tamu</text>
        </svg>
      </div>`;
  }

  if (kind === "slots") {
    const names = ["Ema", "Beni", "Dara", "Nara"];
    const boxW = 84;
    const boxH = 30;
    const gap = 12;
    const totalW = 4 * boxW + 3 * gap;
    const startX = (460 - totalW) / 2;
    const boxY = 26;
    const cards = names
      .map((name, idx) => {
        const x = startX + idx * (boxW + gap);
        const isTarget = idx === 2;
        return `
          <rect x="${x}" y="${boxY}" width="${boxW}" height="${boxH}" rx="6"
                fill="${isTarget ? colors.pale : "#FFFFFF"}"
                stroke="${isTarget ? colors.accent : colors.line}"
                stroke-width="${isTarget ? "1.5" : "1"}"/>
          <text x="${x + boxW / 2}" y="${boxY + 19}" text-anchor="middle" font-size="11" font-weight="700"
                fill="${isTarget ? colors.accent : colors.ink}">${name}</text>
          <text x="${x + boxW / 2}" y="${boxY + boxH + 14}" text-anchor="middle" font-size="9"
                fill="${colors.muted}">Slot ${idx + 1}</text>`;
      })
      .join("");
    const x1 = startX + 1 * (boxW + gap) + 8;
    const x2 = startX + 2 * (boxW + gap) + boxW - 8;
    const x4 = startX + 3 * (boxW + gap) + boxW / 2;
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 74" width="460" height="72" aria-label="Diagram 4 slot urutan">
          <path d="M ${x1} 22 L ${x1} 16 L ${x2} 16 L ${x2} 22" fill="none" stroke="${colors.accent}" stroke-width="1.2"/>
          <text x="${(x1 + x2) / 2}" y="11" text-anchor="middle" font-size="9.2" font-weight="700" fill="${colors.accent}">Blok [Beni–Dara]</text>
          <text x="${x4}" y="11" text-anchor="middle" font-size="9.2" font-weight="700" fill="${colors.teal}">Posisi pasti</text>
          ${cards}
        </svg>
      </div>`;
  }

  if (kind === "graf") {
    const nodes = {
      S: { x: 88, y: 58, cnt: "1 cara", ly: 30 },
      A: { x: 214, y: 32, cnt: "1 cara", ly: 6 },
      B: { x: 214, y: 84, cnt: "2 cara", ly: 111 },
      T: { x: 356, y: 58, cnt: "1 + 2 = 3 rute", ly: 30, end: true },
    };
    const r = 16;
    const edges = [
      ["S", "A"],
      ["S", "B"],
      ["A", "B"],
      ["A", "T"],
      ["B", "T"],
    ];
    const edgeMarkup = edges
      .map(([u, v]) => {
        const a = nodes[u];
        const b = nodes[v];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const sx = a.x + r * Math.cos(ang);
        const sy = a.y + r * Math.sin(ang);
        const ex = b.x - (r + 5) * Math.cos(ang);
        const ey = b.y - (r + 5) * Math.sin(ang);
        return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${colors.muted}" stroke-width="1.3" marker-end="url(#graf-arrow)"/>`;
      })
      .join("");
    const nodeMarkup = Object.entries(nodes)
      .map(
        ([name, n]) => `
        <circle cx="${n.x}" cy="${n.y}" r="${r}"
                fill="${n.end ? colors.pale : "#FFFFFF"}"
                stroke="${colors.accent}" stroke-width="${n.end ? "1.6" : "1.2"}"/>
        <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${colors.ink}">${name}</text>
        <text x="${n.x}" y="${n.ly + 4}" text-anchor="middle" font-size="9" font-weight="700"
              fill="${n.end ? colors.accent : colors.teal}">${n.cnt}</text>`
      )
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 120" width="460" height="114" aria-label="Diagram graf rute berarah">
          <defs>
            <marker id="graf-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${colors.muted}"/>
            </marker>
          </defs>
          ${edgeMarkup}
          ${nodeMarkup}
        </svg>
      </div>`;
  }

  if (kind === "deret") {
    const items = ["5", "96", "8", "48", "11", "24", "14", "12"];
    const step = 52;
    const startX = (460 - step * (items.length - 1)) / 2;
    const y = 42;
    const upper = [0, 2, 4]
      .map((i) => {
        const x1 = startX + i * step;
        const x2 = startX + (i + 2) * step;
        return `
          <path d="M ${x1} ${y - 13} C ${x1 + 16} ${y - 34}, ${x2 - 16} ${y - 34}, ${x2} ${y - 13}"
                fill="none" stroke="${colors.accent}" stroke-width="1.2"/>
          <text x="${(x1 + x2) / 2}" y="${y - 30}" text-anchor="middle" font-size="9" font-weight="700" fill="${colors.accent}">+3</text>`;
      })
      .join("");
    const lower = [1, 3, 5]
      .map((i) => {
        const x1 = startX + i * step;
        const x2 = startX + (i + 2) * step;
        return `
          <path d="M ${x1} ${y + 13} C ${x1 + 16} ${y + 34}, ${x2 - 16} ${y + 34}, ${x2} ${y + 13}"
                fill="none" stroke="${colors.teal}" stroke-width="1.2"/>
          <text x="${(x1 + x2) / 2}" y="${y + 37}" text-anchor="middle" font-size="9" font-weight="700" fill="${colors.teal}">÷2</text>`;
      })
      .join("");
    const pills = items
      .map((val, idx) => {
        const x = startX + idx * step;
        const isAns = idx >= 6;
        const stroke = idx % 2 === 0 ? colors.accent : colors.teal;
        return `
          <rect x="${x - 16}" y="${y - 11}" width="32" height="22" rx="5"
                fill="${isAns ? colors.pale : "#FFFFFF"}"
                stroke="${stroke}" stroke-width="${isAns ? "1.5" : "1"}"/>
          <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10.5" font-weight="700"
                fill="${isAns ? colors.accent : colors.ink}">${val}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 84" width="460" height="80" aria-label="Diagram deret dua jalur">
          ${upper}
          ${lower}
          ${pills}
        </svg>
      </div>`;
  }

  if (kind === "serial" || kind === "analogi") {
    const labels = kind === "serial" ? ["1", "2", "3", "4", "?"] : ["A", "B", "C", "D (?)"];
    const boxSize = 58;
    const step = kind === "serial" ? 78 : 92;
    const origin = (460 - step * (labels.length - 1)) / 2;
    const cy = 36;
    const panels = labels
      .map((title, idx) => {
        const cx = origin + step * idx;
        let inner = "";
        if (title.includes("?")) {
          inner = `<text x="${cx}" y="${cy + 7}" text-anchor="middle" font-size="22" font-weight="700" fill="${colors.accent}">?</text>`;
        } else if (kind === "serial") {
          const offsets = [
            [0, -19],
            [19, 0],
            [0, 19],
            [-19, 0],
          ];
          const [dx, dy] = offsets[idx];
          const dot = `<circle cx="${cx + dx}" cy="${cy + dy}" r="3.6" fill="${colors.accent}"/>`;
          let shape = "";
          if (idx === 0 || idx === 3) {
            shape = `<circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="${colors.accent}" stroke-width="1.35"/>`;
          } else if (idx === 1) {
            shape = triangleSvg(cx, cy, false, colors.accent, 7.5);
          } else {
            shape = `<rect x="${cx - 7}" y="${cy - 7}" width="14" height="14" fill="none" stroke="${colors.accent}" stroke-width="1.35"/>`;
          }
          inner = dot + shape;
        } else {
          const dir = idx === 0 ? 1 : -1;
          const midX = cx + (idx === 1 ? 18 : -18);
          const tip = midX + 5 * dir;
          const tail = tip - 10 * dir;
          const arrow = `
            <line x1="${tail}" y1="${cy}" x2="${tip}" y2="${cy}" stroke="${colors.accent}" stroke-width="1.4" stroke-linecap="round"/>
            <polyline points="${tip - 4 * dir},${cy - 4} ${tip},${cy} ${tip - 4 * dir},${cy + 4}"
                      fill="none" stroke="${colors.accent}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
          inner = arrow + triangleSvg(cx, cy, idx !== 0, colors.accent, 7.5);
        }
        return `
          <rect x="${cx - boxSize / 2}" y="${cy - boxSize / 2}" width="${boxSize}" height="${boxSize}" rx="7"
                fill="${title.includes("?") ? colors.pale : "#FFFFFF"}"
                stroke="${title.includes("?") ? colors.accent : colors.line}"
                stroke-width="${title.includes("?") ? "1.3" : "1"}"/>
          ${inner}
          <text x="${cx}" y="${cy + boxSize / 2 + 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${colors.muted}">${title}</text>`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 86" width="460" height="82" aria-label="Diagram ${kind} gambar">
          ${panels}
        </svg>
      </div>`;
  }

  if (kind === "matriks") {
    const panels = [
      [[0, 1], "triangle"],
      [[1, 2], "square"],
      [[0, 2], "circle"],
      [[0, 2], "square"],
      [[0, 1, 2], "circle"],
      [[1], "triangle"],
      [[1, 2], "circle"],
      [[0], "triangle"],
      [[], "?"],
    ];
    const items = panels
      .map(([active, shape], idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        const cx = 230 + (col - 1) * 80;
        const cy = 22 + row * 44;
        const isQ = shape === "?";
        let inner = "";
        if (isQ) {
          inner = `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="18" font-weight="700" fill="${colors.accent}">?</text>`;
        } else {
          const cells = [0, 1, 2]
            .map((cell) => {
              const filled = active.includes(cell);
              return `<rect x="${cx + (cell - 1) * 11 - 3.5}" y="${cy - 12}" width="7" height="7"
                            fill="${filled ? colors.accent : "#FFFFFF"}" stroke="${colors.accent}" stroke-width="1"/>`;
            })
            .join("");
          let bottom = "";
          if (shape === "triangle") {
            bottom = triangleSvg(cx, cy + 7, false, colors.accent, 6);
          } else if (shape === "square") {
            bottom = `<rect x="${cx - 5.5}" y="${cy + 1.5}" width="11" height="11" fill="none" stroke="${colors.accent}" stroke-width="1.25"/>`;
          } else {
            bottom = `<circle cx="${cx}" cy="${cy + 7}" r="5.5" fill="none" stroke="${colors.accent}" stroke-width="1.25"/>`;
          }
          inner = cells + bottom;
        }
        return `
          <rect x="${cx - 34}" y="${cy - 18}" width="68" height="36" rx="6"
                fill="${isQ ? colors.pale : "#FFFFFF"}"
                stroke="${isQ ? colors.accent : colors.line}"
                stroke-width="${isQ ? "1.3" : "1"}"/>
          ${inner}`;
      })
      .join("");
    return `
      <div class="diagram">
        <svg viewBox="0 0 460 132" width="460" height="128" aria-label="Diagram matriks 3 kali 3">
          ${items}
        </svg>
      </div>`;
  }

  return "";
}
