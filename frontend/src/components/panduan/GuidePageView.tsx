import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import MarkdownRenderer from "@/components/ui/MarkdownRenderer";
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from "@/lib/seo";
import styles from "./guide.module.css";

export interface GuideTier {
  badge: string;
  tone?: string;
  option: string;
  why?: string;
}

export interface GuideExample {
  title: string;
  question: string;
  questionLabel?: string;
  solution?: string[];
  tiers?: GuideTier[];
  answer?: string;
  answerLabel?: string;
}

export interface GuideChapter {
  id: string;
  section: string;
  title: string;
  lead: string;
  cue: string;
  formula_label?: string;
  formula?: string[];
  methods: string[][];
  examples: GuideExample[];
  pitfall: string;
  practice: string[];
}

export interface GuideData {
  title: string;
  published: string;
  sections: { name: string; topics: string[] }[];
  chapters: GuideChapter[];
  sources: string[][];
}

export interface SiblingGuideLink {
  id: "twk" | "tiu" | "tkp";
  badge: string;
  title: string;
  description: string;
  href: string;
  cta: string;
}

export const ALL_SKD_GUIDES: SiblingGuideLink[] = [
  {
    id: "twk",
    badge: "TWK · 30 Soal",
    title: "Cara Cepat TWK CPNS",
    description:
      "Peta pembeda 4 dimensi kebangsaan, pasal kunci UUD 1945, dan trik cepat 6 tipe Bahasa Indonesia.",
    href: "/panduan/cara-cepat-twk",
    cta: "Buka panduan TWK",
  },
  {
    id: "tiu",
    badge: "TIU · 35 Soal",
    title: "Cara Cepat TIU CPNS",
    description:
      "Rumus cepat, contoh langkah demi langkah, dan diagram untuk materi verbal, numerik, serta figural.",
    href: "/panduan/cara-cepat-tiu",
    cta: "Buka panduan TIU",
  },
  {
    id: "tkp",
    badge: "TKP · 45 Soal",
    title: "Cara Cepat TKP CPNS",
    description:
      "Kompas Skor 5 vs Skor 4, aturan prioritas dilema ganda, dan bedah 6 domain resmi TKP 2026.",
    href: "/panduan/cara-cepat-tkp",
    cta: "Buka panduan TKP",
  },
];

function preserveBreaks(text: string): string {
  return text.replace(/\n/g, "  \n");
}

function tierBadgeClass(tone?: GuideTier["tone"]): string {
  if (tone === "best") return "badge badge-green";
  if (tone === "mid") return "badge badge-amber";
  return "badge badge-neutral";
}

interface GuidePageViewProps {
  guideId: "twk" | "tiu" | "tkp";
  guide: GuideData;
  path: string;
  pdfPath: string;
  description: string;
  ogImagePath: string;
  about: string[];
  featuredChapterId: string;
  featuredHeading: string;
  featuredHeadingId: string;
  featuredFormulaLabel?: string;
  featuredFootnote?: string;
  mapHeading?: string;
}

export default function GuidePageView({
  guideId,
  guide,
  path,
  pdfPath,
  description,
  ogImagePath,
  about,
  featuredChapterId,
  featuredHeading,
  featuredHeadingId,
  featuredFormulaLabel = "Pola cepat:",
  featuredFootnote,
  mapHeading,
}: GuidePageViewProps) {
  const featuredChapter =
    guide.chapters.find((chapter) => chapter.id === featuredChapterId) ??
    guide.chapters[0];
  const featuredExample = featuredChapter.examples[0];
  const pageById = new Map(
    guide.chapters.map((chapter, index) => [chapter.id, index + 2]),
  );
  const trail = [
    { name: "Beranda", path: "/" },
    { name: "Tips CPNS", path: "/tips" },
    { name: guide.title, path },
  ];
  const siblings = ALL_SKD_GUIDES.filter((item) => item.id !== guideId);
  const resolvedMapHeading =
    mapHeading ?? `Peta cara cepat (${guide.chapters.length} bab di dalam PDF)`;

  return (
    <AppShell
      title={guide.title}
      action={
        <a className="button shrink-0" href={pdfPath} download>
          <Download size={18} aria-hidden="true" /> Unduh PDF gratis
        </a>
      }
    >
      <JsonLd data={buildBreadcrumbJsonLd(trail)} />
      <JsonLd
        data={buildArticleJsonLd({
          headline: `${guide.title} — Panduan PDF Gratis SKD 2026`,
          description,
          path,
          imagePath: ogImagePath,
          datePublished: `${guide.published}T09:00:00+07:00`,
          dateModified: `${guide.published}T09:00:00+07:00`,
          about,
        })}
      />
      <div className={styles.content}>
        <Breadcrumbs items={trail} />

        <section aria-labelledby={`${guideId}-materi`} className={styles.outline}>
          <h2 id={`${guideId}-materi`}>Materi dalam PDF</h2>
          <div className={styles.groups}>
            {guide.sections.map((section) => (
              <div className="panel" key={section.name}>
                <h3>{section.name}</h3>
                <ul>
                  {section.topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section
          className={`panel ${styles.example}`}
          aria-labelledby={featuredHeadingId}
        >
          <h2 id={featuredHeadingId}>{featuredHeading}</h2>
          {featuredChapter.formula && featuredChapter.formula.length > 0 && (
            <div className={styles.formula}>
              <strong>{featuredFormulaLabel}</strong>
              <ul>
                {featuredChapter.formula.map((line) => (
                  <li key={line}>
                    <MarkdownRenderer>{line}</MarkdownRenderer>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className={styles.mathBlock}>
            <MarkdownRenderer>
              {`**${featuredExample.questionLabel ?? "Soal"}:** ${featuredExample.question}`}
            </MarkdownRenderer>
          </div>
          {featuredExample.tiers && featuredExample.tiers.length > 0 && (
            <div className={styles.tiers}>
              {featuredExample.tiers.map((tier) => (
                <div
                  key={`${tier.badge}-${tier.option}`}
                  className={`${styles.tierCard} ${tier.tone === "best" ? styles.tierBest : ""}`}
                >
                  <div className={styles.tierHead}>
                    <span className={tierBadgeClass(tier.tone)}>
                      {tier.badge}
                    </span>
                  </div>
                  <div className={styles.tierOption}>
                    <MarkdownRenderer>{tier.option}</MarkdownRenderer>
                  </div>
                  {tier.why && (
                    <div className={`muted ${styles.tierWhy}`}>
                      <MarkdownRenderer>{tier.why}</MarkdownRenderer>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {featuredExample.solution && featuredExample.solution.length > 0 && (
            <ol className={styles.steps}>
              {featuredExample.solution.map((step) => (
                <li key={step}>
                  <MarkdownRenderer>{preserveBreaks(step)}</MarkdownRenderer>
                </li>
              ))}
            </ol>
          )}
          {featuredExample.answer && (
            <div className={styles.answer}>
              <MarkdownRenderer>
                {`**${featuredExample.answerLabel ?? "Jawaban"}:** ${featuredExample.answer}`}
              </MarkdownRenderer>
            </div>
          )}
          {featuredFootnote && <p className="muted">{featuredFootnote}</p>}
        </section>

        <section aria-labelledby="peta-cara-cepat" className={styles.outline}>
          <h2 id="peta-cara-cepat">{resolvedMapHeading}</h2>
          <div className={styles.cheatList}>
            {guide.sections.map((section) => (
              <div className={`panel ${styles.cheatGroup}`} key={section.name}>
                <h3>{section.name}</h3>
                <ul className={styles.cueList}>
                  {guide.chapters
                    .filter((chapter) => chapter.section === section.name)
                    .map((chapter) => (
                      <li key={chapter.id} className={styles.cueItem}>
                        <div className={styles.cueHead}>
                          <strong>{chapter.title}</strong>
                          <span className="muted">
                            Hal. {pageById.get(chapter.id)}
                          </span>
                        </div>
                        <p className="muted">{chapter.cue}</p>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="panduan-skd-lain" className={styles.outline}>
          <h2 id="panduan-skd-lain">Lengkapi persiapan subtes SKD lainnya</h2>
          <div className={styles.siblings}>
            {siblings.map((item) => (
              <article className={`panel ${styles.siblingCard}`} key={item.id}>
                <span className="eyebrow" style={{ margin: 0 }}>
                  {item.badge}
                </span>
                <h3 style={{ margin: 0 }}>{item.title}</h3>
                <p className="muted">{item.description}</p>
                <div style={{ marginTop: 4 }}>
                  <Link
                    className="button button-small button-secondary"
                    href={item.href}
                  >
                    {item.cta} <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="inline">
          <Link className="button button-secondary" href="/catalog">
            Latihan di paket tryout <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            className="button button-secondary"
            href="/panduan/kisi-kisi-skd-twk-tiu-tkp"
          >
            Lihat kisi-kisi SKD
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
