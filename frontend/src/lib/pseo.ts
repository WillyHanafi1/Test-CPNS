import instansiDataset from "@/content/pseo-instansi.json";
import jabatanDataset from "@/content/pseo-jabatan.json";

export interface FormasiTypeBreakdown {
  label: string;
  formasi: number;
  pelamarMs: number;
}

export interface InstansiTopJabatan {
  name: string;
  formasi: number;
  pelamarMs: number;
  competitionRatio: number;
  jabatanSlug: string | null;
}

export interface PseoInstansi {
  slug: string;
  name: string;
  category: "Kementerian" | "Lembaga / Badan" | "Pemerintah Daerah" | string;
  totalFormasi: number;
  totalPelamarMs: number;
  competitionRatio: number;
  unitCount: number;
  distinctJabatanCount: number;
  salaryMin: number;
  salaryMax: number;
  formasiTypes: FormasiTypeBreakdown[];
  topJabatan: InstansiTopJabatan[];
}

export interface JabatanTopInstansi {
  name: string;
  formasi: number;
  pelamarMs: number;
  competitionRatio: number;
  instansiSlug: string | null;
}

export interface SkbMateriSection {
  section: string;
  items: string[];
}

export interface PseoJabatan {
  slug: string;
  name: string;
  totalFormasi: number;
  totalPelamarMs: number;
  competitionRatio: number;
  unitCount: number;
  agencyCount: number;
  salaryMin: number;
  salaryMax: number;
  formasiTypes: FormasiTypeBreakdown[];
  topInstansi: JabatanTopInstansi[];
  skbMateri: SkbMateriSection[];
}

export interface PseoDatasetMeta {
  generatedAt: string;
  sourceDataset: string;
  totalDatasetRows: number;
  totalEntitiesInDataset: number;
  skbSource?: string;
}

const INSTANSI_ITEMS: readonly PseoInstansi[] = instansiDataset.items;
const JABATAN_ITEMS: readonly PseoJabatan[] = jabatanDataset.items;

const INSTANSI_BY_SLUG = new Map<string, PseoInstansi>(
  INSTANSI_ITEMS.map((item) => [item.slug, item]),
);
const JABATAN_BY_SLUG = new Map<string, PseoJabatan>(
  JABATAN_ITEMS.map((item) => [item.slug, item]),
);

export function getInstansiDatasetMeta(): PseoDatasetMeta {
  return {
    generatedAt: instansiDataset.generatedAt,
    sourceDataset: instansiDataset.sourceDataset,
    totalDatasetRows: instansiDataset.totalDatasetRows,
    totalEntitiesInDataset: instansiDataset.totalInstansiInDataset,
  };
}

export function getJabatanDatasetMeta(): PseoDatasetMeta {
  return {
    generatedAt: jabatanDataset.generatedAt,
    sourceDataset: jabatanDataset.sourceDataset,
    totalDatasetRows: jabatanDataset.totalDatasetRows,
    totalEntitiesInDataset: jabatanDataset.totalJabatanInDataset,
    skbSource: jabatanDataset.skbSource,
  };
}

export function getAllInstansi(): readonly PseoInstansi[] {
  return INSTANSI_ITEMS;
}

export function getInstansiBySlug(slug: string): PseoInstansi | undefined {
  return INSTANSI_BY_SLUG.get(slug);
}

export function getAllJabatan(): readonly PseoJabatan[] {
  return JABATAN_ITEMS;
}

export function getJabatanBySlug(slug: string): PseoJabatan | undefined {
  return JABATAN_BY_SLUG.get(slug);
}

export function getRelatedInstansi(
  current: PseoInstansi,
  limit = 6,
): PseoInstansi[] {
  return INSTANSI_ITEMS.filter((item) => item.slug !== current.slug)
    .map((item) => {
      const sameCategory = item.category === current.category ? 0 : 1;
      const ratioDistance = Math.abs(
        item.competitionRatio - current.competitionRatio,
      );
      const quotaDistance =
        Math.abs(item.totalFormasi - current.totalFormasi) / 500;
      return {
        item,
        score: sameCategory * 100 + ratioDistance + quotaDistance,
      };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function getRelatedJabatan(
  current: PseoJabatan,
  limit = 6,
): PseoJabatan[] {
  const currentAgencies = new Set(
    current.topInstansi.map((entry) => entry.name),
  );
  return JABATAN_ITEMS.filter((item) => item.slug !== current.slug)
    .map((item) => {
      const overlap = item.topInstansi.reduce(
        (acc, entry) => acc + (currentAgencies.has(entry.name) ? 1 : 0),
        0,
      );
      const ratioDistance = Math.abs(
        item.competitionRatio - current.competitionRatio,
      );
      return {
        item,
        score: overlap * 10 - ratioDistance * 0.2,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

const ID_NUMBER_FORMATTER = new Intl.NumberFormat("id-ID");

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return ID_NUMBER_FORMATTER.format(Math.round(n));
}

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "—";
  return `Rp${ID_NUMBER_FORMATTER.format(Math.round(amount))}`;
}

export function formatRupiahShort(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "—";
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    const formatted = jt.toLocaleString("id-ID", {
      minimumFractionDigits: jt % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    });
    return `Rp${formatted} jt`;
  }
  return formatRupiah(amount);
}

export function formatRatio(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return "—";
  return `1 : ${ratio.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}`;
}

export interface CompetitionBadge {
  label: string;
  tone: "green" | "neutral" | "amber" | "danger";
  summary: string;
}

export function competitionLabel(ratio: number): CompetitionBadge {
  if (ratio >= 40) {
    return {
      label: "Sangat Ketat",
      tone: "danger",
      summary:
        "Persaingan tinggi; peserta perlu skor SKD jauh melampaui nilai ambang batas agar menembus peringkat 3× formasi.",
    };
  }
  if (ratio >= 20) {
    return {
      label: "Ketat",
      tone: "amber",
      summary:
        "Peminat cukup padat; konsistensi skor tinggi di TIU dan TKP sangat menentukan lolos ke tahap SKB.",
    };
  }
  if (ratio >= 10) {
    return {
      label: "Menengah",
      tone: "neutral",
      summary:
        "Rasio keketatan moderat; persiapan terukur pada ketiga subtes SKD memberi peluang kompetitif menuju SKB.",
    };
  }
  return {
    label: "Relatif Longgar",
    tone: "green",
    summary:
      "Rasio pelamar per kursi relatif rendah; memenuhi nilai ambang batas SKD memberi peluang besar melaju ke SKB.",
  };
}

export function badgeClassForTone(tone: CompetitionBadge["tone"]): string {
  switch (tone) {
    case "green":
      return "badge badge-green";
    case "amber":
      return "badge badge-amber";
    case "danger":
      return "badge badge-danger";
    default:
      return "badge badge-neutral";
  }
}

export function skdSlotLimit(totalFormasi: number): number {
  return Math.max(0, totalFormasi * 3);
}

export function skdAdvanceRatePercent(
  totalFormasi: number,
  totalPelamarMs: number,
): number {
  if (totalFormasi <= 0 || totalPelamarMs <= 0) return 0;
  const pct = ((totalFormasi * 3) / totalPelamarMs) * 100;
  return Math.min(100, Math.round(pct * 10) / 10);
}
