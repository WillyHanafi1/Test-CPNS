import Link from "next/link";
import { ArrowRight, Download, ExternalLink } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import MarkdownRenderer from "@/components/ui/MarkdownRenderer";
import { dateLabel } from "@/lib/api";
import { buildArticleJsonLd, buildBreadcrumbJsonLd, SITE_URL } from "@/lib/seo";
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
  formula_grid_headers?: string[];
  formula_grid?: string[][];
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
      "Bedakan dua opsi yang mirip, uji argumen dalam bacaan dan latih lima bidang TWK melalui 60 soal.",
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
  if (tone === "low") return "badge badge-danger";
  return "badge badge-neutral";
}

function ChapterExample({
  chapter,
  formulaLabel,
  example,
}: {
  chapter: GuideChapter;
  formulaLabel?: string;
  example: GuideExample;
}) {
  return (
    <>
      {chapter.formula && chapter.formula.length > 0 && (
        <div className={styles.formula}>
          <strong>{formulaLabel}</strong>
          <ul>
            {chapter.formula.map((line) => (
              <li key={line}>
                <MarkdownRenderer>{line}</MarkdownRenderer>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.mathBlock}>
        <MarkdownRenderer>
          {`**${example.questionLabel ?? "Soal"}:** ${example.question}`}
        </MarkdownRenderer>
      </div>
      {example.tiers && example.tiers.length > 0 && (
        <div className={styles.tiers}>
          {example.tiers.map((tier) => (
            <div
              key={`${tier.badge}-${tier.option}`}
              className={`${styles.tierCard} ${tier.tone === "best" ? styles.tierBest : ""}`}
            >
              <div className={styles.tierHead}>
                <span className={tierBadgeClass(tier.tone)}>{tier.badge}</span>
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
      {example.solution && example.solution.length > 0 && (
        <ol className={styles.steps}>
          {example.solution.map((step) => (
            <li key={step}>
              <MarkdownRenderer>{preserveBreaks(step)}</MarkdownRenderer>
            </li>
          ))}
        </ol>
      )}
      {example.answer && (
        <div className={styles.answer}>
          <MarkdownRenderer>
            {`**${example.answerLabel ?? "Jawaban"}:** ${example.answer}`}
          </MarkdownRenderer>
        </div>
      )}
    </>
  );
}

function ChapterDetails({
  chapter,
  featured,
}: {
  chapter: GuideChapter;
  featured: boolean;
}) {
  const [prompt, answer, why] = chapter.practice;
  return (
    <details className={styles.details}>
      <summary aria-label={`Baca materi dan latihan ${chapter.title}`}>
        Baca materi dan latihan
      </summary>
      <div className={styles.lesson}>
        <p>{chapter.lead}</p>
        {chapter.formula_grid && (
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  {chapter.formula_grid_headers?.map((header, i) => (
                    <th key={i} scope="col">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chapter.formula_grid.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) => (
                      <td key={i}>
                        <MarkdownRenderer>{cell}</MarkdownRenderer>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {chapter.methods.map(([label, text]) => (
          <MarkdownRenderer
            key={label}
          >{`**${label}.** ${text}`}</MarkdownRenderer>
        ))}
        {!featured &&
          chapter.examples.map((example) => (
            <ChapterExample
              key={example.title}
              chapter={chapter}
              formulaLabel={chapter.formula_label}
              example={example}
            />
          ))}
        <MarkdownRenderer>{`**Jebakan.** ${chapter.pitfall}`}</MarkdownRenderer>
        <div className={styles.formula}>
          <strong>Coba sendiri</strong>
          <MarkdownRenderer>{prompt}</MarkdownRenderer>
          <details>
            <summary>Lihat jawaban dan alasan</summary>
            <MarkdownRenderer>{`**${answer}.** ${why}`}</MarkdownRenderer>
          </details>
        </div>
      </div>
    </details>
  );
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
  practiceHref?: string;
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
  featuredFormulaLabel,
  featuredFootnote,
  mapHeading,
  practiceHref,
}: GuidePageViewProps) {
  const featuredChapter =
    guide.chapters.find((chapter) => chapter.id === featuredChapterId) ??
    guide.chapters[0];
  const resolvedFormulaLabel =
    featuredFormulaLabel ?? featuredChapter.formula_label ?? "Pola cepat:";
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
      description={description}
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
        <div>
          <Breadcrumbs items={trail} />
          <p className="muted" style={{ fontSize: 13, margin: "0 0 12px" }}>
            Diperbarui{" "}
            <time dateTime={guide.published}>{dateLabel(guide.published)}</time>{" "}
            · Format PDF ({guide.chapters.length} bab) ·{" "}
            <a
              href={pdfPath}
              target="_blank"
              rel="noopener noreferrer"
              className="markdown-link"
            >
              Pratinjau di tab baru{" "}
              <ExternalLink
                size={12}
                aria-hidden="true"
                style={{ display: "inline", verticalAlign: "-1px" }}
              />
            </a>
          </p>
          {practiceHref && (
            <Link className="button" href={practiceHref}>
              Latihan {guideId.toUpperCase()} per submateri{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          <nav className={styles.tocNav} aria-label="Daftar isi panduan">
            <a className={styles.tocLink} href={`#${guideId}-materi`}>
              Materi PDF
            </a>
            <a className={styles.tocLink} href={`#${featuredHeadingId}`}>
              Contoh bedah
            </a>
            <a className={styles.tocLink} href="#peta-cara-cepat">
              {practiceHref ? "Baca per bab" : "Peta cara cepat"}
            </a>
            {guide.sources?.length > 0 && (
              <a className={styles.tocLink} href="#sumber-referensi">
                Sumber
              </a>
            )}
          </nav>
        </div>

        <section
          aria-labelledby={`${guideId}-materi`}
          className={styles.outline}
        >
          <h2 id={`${guideId}-materi`}>Materi dalam PDF</h2>
          <div className={styles.groups}>
            {guide.sections.map((section) => (
              <div className="panel" key={section.name}>
                <h3>{section.name}</h3>
                <ul>
                  {practiceHref
                    ? guide.chapters
                        .filter((chapter) => chapter.section === section.name)
                        .map((chapter) => (
                          <li key={chapter.id}>
                            <a
                              className="markdown-link"
                              href={`#bab-${chapter.id}`}
                            >
                              {chapter.title}
                            </a>
                          </li>
                        ))
                    : section.topics.map((topic) => (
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
          <ChapterExample
            chapter={featuredChapter}
            formulaLabel={resolvedFormulaLabel}
            example={featuredExample}
          />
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
                      <li
                        key={chapter.id}
                        id={`bab-${chapter.id}`}
                        className={styles.cueItem}
                      >
                        <div className={styles.cueHead}>
                          <strong>{chapter.title}</strong>
                          <span className="muted">
                            Hal. {pageById.get(chapter.id)}
                          </span>
                        </div>
                        <p className="muted">{chapter.cue}</p>
                        {practiceHref && (
                          <ChapterDetails
                            chapter={chapter}
                            featured={chapter === featuredChapter}
                          />
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {guide.sources && guide.sources.length > 0 && (
          <section
            id="sumber-referensi"
            className="panel stack"
            aria-labelledby="sumber-referensi-title"
          >
            <h2 id="sumber-referensi-title">Sumber &amp; Acuan Materi</h2>
            <ul className="prose-list muted" style={{ fontSize: 14 }}>
              {guide.sources.map((entry, idx) => {
                const [label, detail] = entry;
                const isUrl = Boolean(detail && /^(?:https?:\/\/|\/)/i.test(detail));
                const href =
                  detail && detail.startsWith(`${SITE_URL}/dokumen/`)
                    ? detail.slice(SITE_URL.length)
                    : detail;
                return (
                  <li key={`${label}-${idx}`}>
                    {isUrl && href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="markdown-link"
                      >
                        {label}{" "}
                        <ExternalLink
                          size={12}
                          aria-hidden="true"
                          style={{ display: "inline", verticalAlign: "-1px" }}
                        />
                      </a>
                    ) : (
                      <>
                        <strong>{label}</strong>
                        {detail ? ` — ${detail}` : ""}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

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

        <section className="feature-card between" style={{ flexWrap: "wrap" }}>
          <div style={{ maxWidth: 500 }}>
            <h2>Langsung praktikkan di simulasi CAT</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Uji pemahamanmu pada 110 soal berwaktu 100 menit sesuai
              KepmenPANRB 674/2026 lengkap dengan pembahasan per soal.
            </p>
          </div>
          <div className="inline">
            {practiceHref && (
              <Link className="button button-secondary" href={practiceHref}>
                Pilih sesi {guideId.toUpperCase()}
              </Link>
            )}
            <Link className="button" href="/catalog">
              Latihan di Paket Soal <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a className="button button-secondary" href={pdfPath} download>
              <Download size={16} aria-hidden="true" /> Unduh salinan PDF
            </a>
            <Link
              className="button button-secondary"
              href="/panduan/passing-grade-cpns-2026"
            >
              Passing Grade 2026
            </Link>
            <Link
              className="button button-secondary"
              href="/panduan/kisi-kisi-skd-twk-tiu-tkp"
            >
              Kisi-Kisi SKD
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
