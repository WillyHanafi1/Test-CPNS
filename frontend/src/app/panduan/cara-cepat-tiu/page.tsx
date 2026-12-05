import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import MarkdownRenderer from "@/components/ui/MarkdownRenderer";
import guide from "@/content/tiu-guide.json";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import styles from "./tiu.module.css";

const path = "/panduan/cara-cepat-tiu";
const pdfPath = "/panduan/cara-cepat-tiu-cpns.pdf";
const description = "Unduh rangkuman TIU CPNS 2026. Temukan cara cepat, contoh, dan latihan untuk materi verbal, numerik, dan figural.";
const trail = [{ name: "Beranda", path: "/" }, { name: "Tips CPNS", path: "/tips" }, { name: guide.title, path }];

export const metadata: Metadata = buildPageMetadata({
  title: guide.title,
  description,
  path,
  type: "article",
  publishedTime: guide.published,
  modifiedTime: guide.published,
  keywords: ["cara cepat TIU CPNS", "rumus TIU", "soal pekerja dan hari", "panduan TIU PDF"],
});

function preserveBreaks(text: string): string {
  return text.replace(/\n/g, "  \n");
}

export default function TiuGuidePage() {
  const workerChapter = guide.chapters.find((chapter) => chapter.id === "orang-hari")!;
  const workerExample = workerChapter.examples[0];
  const pageById = new Map(guide.chapters.map((chapter, index) => [chapter.id, index + 2]));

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
      <div className={styles.content}>
        <Breadcrumbs items={trail} />
        <section aria-labelledby="tiu-materi" className={styles.outline}>
          <h2 id="tiu-materi">Materi dalam PDF</h2>
          <div className={styles.groups}>
            {guide.sections.map((section) => (
              <div className="panel" key={section.name}>
                <h3>{section.name}</h3>
                <ul>
                  {section.topics.map((topic) => <li key={topic}>{topic}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className={`panel ${styles.example}`} aria-labelledby="tiu-pekerja">
          <h2 id="tiu-pekerja">Contoh cara cepat menghitung hari kerja</h2>
          {workerChapter.formula && (
            <div className={styles.formula}>
              <strong>Pola cepat:</strong>
              <ul>
                {workerChapter.formula.map((line) => (
                  <li key={line}>
                    <MarkdownRenderer>{line}</MarkdownRenderer>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className={styles.mathBlock}>
            <MarkdownRenderer>{`**Soal:** ${workerExample.question}`}</MarkdownRenderer>
          </div>
          <ol className={styles.steps}>
            {workerExample.solution.map((step) => (
              <li key={step}>
                <MarkdownRenderer>{preserveBreaks(step)}</MarkdownRenderer>
              </li>
            ))}
          </ol>
          {workerExample.answer && (
            <div className={styles.answer}>
              <MarkdownRenderer>{`**Jawaban:** ${workerExample.answer}`}</MarkdownRenderer>
            </div>
          )}
          <p className="muted">Gunakan orang-hari jika produktivitas dan jam kerja per orang sama.</p>
        </section>

        <section aria-labelledby="peta-cara-cepat" className={styles.outline}>
          <h2 id="peta-cara-cepat">Peta cara cepat (15 bab di dalam PDF)</h2>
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
                          <span className="muted">Hal. {pageById.get(chapter.id)}</span>
                        </div>
                        <p className="muted">{chapter.cue}</p>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className="inline">
          <Link className="button button-secondary" href="/catalog">
            Latihan di paket tryout <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link className="button button-secondary" href="/panduan/kisi-kisi-skd-twk-tiu-tkp">Lihat kisi-kisi SKD</Link>
        </div>
      </div>
    </AppShell>
  );
}
