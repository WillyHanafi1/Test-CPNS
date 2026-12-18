type WeightedChoice = { label: string; score: number };
type Reason = { label: string; points?: number; reason: string };
type Explanation = { reasons: Map<string, string>; issue?: string };

const bullet =
  /^ {0,3}[-*+]\s+(?:\*\*)?Opsi\s+([A-E])(?:\s+\((?:skor\s+)?([0-5])(?:\s+poin)?\))?(?:\*\*)?\s*:(?:\*\*)?\s*(.+)$/i;

// A few older TWK/TIU packages explicitly name a single distractor in a
// sentence. Keep the whole statement and skip grouped or ambiguous references.
function explicitStatements(text: string, maximum: number): Reason[] {
  const rows: Reason[] = [];
  const intro =
    /^Jawaban yang benar adalah (?:\*\*)?Opsi ([A-E])(?:\*\*)?\.\s+(.+)/i.exec(
      text,
    );
  if (intro) {
    const reason = intro[2].split(/(?<=\.)\s+(?=Opsi\s+[A-E]\b)/i, 1)[0].trim();
    if (
      reason.endsWith(".") &&
      !/\bOpsi\s+[A-E]\b/i.test(reason) &&
      !/^\d+\./.test(reason)
    )
      rows.push({ label: intro[1].toUpperCase(), points: maximum, reason });
  }
  for (const sentence of text.split(/(?<=\.)[ \t]+|\r?\n/)) {
    const match =
      /^(?:-\s+)?Opsi\s+([A-E])\s+((?:salah|keliru|kurang tepat|tidak tepat)\s+karena\s+.+\.)$/i.exec(
        sentence,
      );
    if (match && !/\bOpsi\s+[A-E]\b/i.test(match[2]))
      rows.push({
        label: match[1].toUpperCase(),
        points: 0,
        reason: sentence.replace(/^-\s+/, ""),
      });
  }
  return rows;
}

// Earlier packages used a single paragraph with five weighted explanations.
// Accept this format only as a complete set. Never assign options by position.
function weightedParagraph(text: string): Reason[] {
  const headers = Array.from(
    text.matchAll(
      /\bOpsi\s+([A-E])\s*(?:=\s*([1-5])\s*\(|\((?:skor\s+)?([1-5])(?:\s+poin)?\)(?!\.))\s*/gi,
    ),
  );
  if (headers.length !== 5) return [];
  const rows: Reason[] = [];
  for (const [i, header] of headers.entries()) {
    const [, label, equal, score] = header;
    const prefix = text.slice(0, header.index).trimEnd();
    if (prefix && !/[.,:;!?\n-]$/.test(prefix)) return [];
    let reason = text
      .slice(header.index! + header[0].length, headers[i + 1]?.index)
      .trim();
    if (equal) {
      reason = reason.replace(/[.,;]$/, "").trimEnd();
      if (!reason.endsWith(")")) return [];
      reason = reason.slice(0, -1).trim();
    }
    if (!reason || reason.includes("\n") || /\bOpsi\s+[A-E]\b/i.test(reason))
      return [];
    rows.push({
      label: label.toUpperCase(),
      points: Number(equal || score),
      reason,
    });
  }
  return rows;
}

/**
 * The original discussion remains the source of truth. A malformed list must
 * not attach one option's explanation to another (e.g. after shuffling).
 */
export function optionReasons(
  discussion: string | null | undefined,
  options: readonly WeightedChoice[],
  segment: string,
): Explanation {
  const reasons = new Map<string, string>();
  const invalid = (issue: string) => ({
    reasons: new Map<string, string>(),
    issue,
  });
  if (!discussion || !options.length) return { reasons };
  const scores = new Map(options.map((o) => [o.label.toUpperCase(), o.score]));
  if (scores.size !== options.length)
    return invalid("Periksa label opsi yang berulang.");
  const maximum = Math.max(...scores.values());
  const key =
    /^Jawaban (?:yang benar|dengan skor tertinggi) adalah (?:\*\*)?Opsi ([A-E])\b/i.exec(
      discussion.trim(),
    );
  if (key && scores.get(key[1].toUpperCase()) !== maximum)
    return invalid("Kunci di pembahasan berbeda dari opsi bernilai tertinggi.");

  let entries: Reason[] = [];
  let fence = "";
  for (const line of discussion.split(/\r?\n/)) {
    const delimiter = /^\s*(```|~~~|\$\$\s*$)/.exec(line)?.[1].trim();
    if (delimiter) {
      if (!fence || fence === delimiter) fence = fence ? "" : delimiter;
      continue;
    }
    if (fence) continue;
    const match = bullet.exec(line);
    if (match) {
      entries.push({
        label: match[1].toUpperCase(),
        points: match[2] ? Number(match[2]) : undefined,
        reason: match[3].trim(),
      });
    }
  }
  if (!entries.length && !/```|~~~|\$\$/.test(discussion)) {
    if (segment === "TKP" && options.length === 5)
      entries = weightedParagraph(discussion);
    else if (segment === "TIU" || segment === "TWK")
      entries = explicitStatements(discussion.trim(), maximum);
  }

  for (const { label, points, reason } of entries) {
    if (!scores.has(label))
      return invalid("Opsi " + label + " di pembahasan tidak ditemukan.");
    if (points != null && scores.get(label) !== points)
      return invalid(
        "Bobot di pembahasan berbeda dari nilai opsi " + label + ".",
      );
    if (reasons.has(label))
      return invalid("Alasan opsi " + label + " ditulis lebih dari sekali.");
    if (reason) reasons.set(label, reason);
  }
  return { reasons };
}
