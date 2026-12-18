import type { ExamScores, Subject } from "./evaluation";

// KepmenPANRB 674/2026, Lampiran II. Store the chosen rule, not applicant data.
export const profiles = {
  package: "Ambang paket saat ujian",
  "general-2026": "Kebutuhan umum",
  "311-85-2026": "Cum laude atau diaspora",
  "286-60-2026": "Disabilitas atau putra/putri Papua",
  "relative-2026": "Olahragawan berprestasi",
};
export type Profile = keyof typeof profiles;
export type Metric = Subject | "Total";
type Scores = Omit<ExamScores, "passing_grades"> & {
  passing_grades?: Record<string, number> | null;
};
export const isProfile = (value: unknown): value is Profile =>
  typeof value === "string" && Object.hasOwn(profiles, value);

const rules: Record<Profile, Partial<Record<Metric, number>>> = {
  package: {},
  "general-2026": { TWK: 65, TIU: 80, TKP: 166 },
  "311-85-2026": { TIU: 85, Total: 311 },
  "286-60-2026": { TIU: 60, Total: 286 },
  "relative-2026": {},
};

export function metrics(profile: Profile): Metric[] {
  if (profile === "relative-2026") return [];
  return rules[profile].Total != null
    ? ["Total", "TIU"]
    : ["TWK", "TIU", "TKP"];
}

export function difference(row: Scores, profile: Profile, metric: Metric) {
  const score = {
    TWK: row.score_twk,
    TIU: row.score_tiu,
    TKP: row.score_tkp,
    Total: row.total_score,
  }[metric];
  const threshold =
    profile === "package"
      ? row.passing_grades?.[metric]
      : rules[profile][metric];
  if (
    threshold == null ||
    !Number.isFinite(threshold) ||
    !Number.isFinite(score)
  )
    return null;
  return { metric, score, threshold, margin: score - threshold };
}

export function compare(scores: Scores, profile: Profile) {
  const values = metrics(profile).map((m) => difference(scores, profile, m));
  // A relative threshold or an incomplete snapshot cannot establish a verdict.
  if (!values.length || values.some((value) => !value)) return null;
  const details = values.filter((value) => value !== null);
  return { details, met: details.every((value) => value.margin >= 0) };
}
