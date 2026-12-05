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
const description = "Cara cepat TIU CPNS 2026 berdasarkan 735 soal dari 21 paket TOCPNS. Pelajari strategi, contoh berlangkah, dan latihan verbal, numerik, serta figural.";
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
    <AppShell title={guide.title} description="Strategi untuk 10 submateri TIU, dengan contoh berlangkah dan latihan yang bisa kamu kerjakan sendiri.">
      <JsonLd data={buildBreadcrumbJsonLd(trail)} />
      <div className={styles.content}>
        <Breadcrumbs items={trail} />
        <section className={`feature-card ${styles.download}`} aria-labelledby="tiu-download">
          <div>
            <h2 id="tiu-download">Panduan TIU untuk belajar offline</h2>
            <p className="muted">Disusun dari telaah {guide.questions} soal TIU dalam {guide.packages} paket TOCPNS. Pelajari polanya, coba latihan, lalu cek kuncinya.</p>
          </div>
          <a className="button" href={pdfPath} download>
            <Download size={18} aria-hidden="true" /> Unduh PDF gratis
          </a>
        </section>
        <section aria-labelledby="tiu-materi" className={styles.outline}>
          <h2 id="tiu-materi">Materi dalam panduan</h2>
          <div className={styles.groups}>
            {guide.sections.map((section) => (
              <div className="panel" key={section.name}>
                <h3>{section.name}</h3>
                <ul>
                  {section.topics.map((topic) => <li key={topic.name}>{topic.name}</li>)}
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
          <p className="muted">Gunakan orang-hari jika produktivitas dan jam kerja per orang sama. Di PDF ada contoh saat pekerja berkurang, proyek berhenti, atau laju tiap pekerja berbeda.</p>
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
