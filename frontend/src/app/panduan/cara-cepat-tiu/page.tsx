import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import AppShell from "@/components/AppShell";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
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

export default function TiuGuidePage() {
  const workerExample = guide.chapters.find((chapter) => chapter.id === "orang-hari")!.examples[0];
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
          <p>{workerExample.question}</p>
          <ol>
            {workerExample.solution.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <p className="muted">Gunakan orang-hari jika produktivitas dan jam kerja per orang sama.</p>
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
