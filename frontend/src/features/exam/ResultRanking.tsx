"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useResource } from "@/lib/useResource";
import styles from "./exam.module.css";

type Entry = { rank: number; name: string; score: number };
type Ranking = { rows: Entry[]; current_user: Entry | null; total_participants: number };

export function ResultRanking({ packageId, revisionId, score }: {
  packageId: string;
  revisionId: string;
  score: number;
}) {
  const query = new URLSearchParams({ revision_id: revisionId });
  const { data, error, reload } = useResource<Ranking>(
    `/exam/ranking/${encodeURIComponent(packageId)}?${query}&limit=3`,
  );
  const mine = data?.current_user;
  if (error) return (
    <div className={styles.rankStrip}>
      <span>Peringkat belum bisa dimuat.</span>{" "}
      <button className={styles.rankRetry} onClick={reload}>Coba lagi</button>
    </div>
  );
  if (!data) return <div className={styles.rankStrip} role="status">Memuat peringkat…</div>;
  if (!mine) return null;

  const entries = data.rows.some((row) => row.name === mine.name)
    ? data.rows : [...data.rows, mine];
  return (
    <details className={styles.rankStrip}>
      <summary>
        <span>
          <span className={styles.rankLabel}>Peringkatmu</span>
          <span className={styles.rankValue}>
            {data.total_participants === 1
              ? "Kamu peserta pertama yang selesai"
              : `#${mine.rank.toLocaleString("id-ID")} dari ${data.total_participants.toLocaleString("id-ID")} peserta`}
          </span>
          {mine.score !== score && <span className={styles.rankBest}>Skor terbaikmu {mine.score}</span>}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <table className={styles.rankTable} aria-label="Peringkat peserta">
        <caption>Skor terbaik pada versi tryout ini</caption>
        <thead><tr><th scope="col">Posisi</th><th scope="col">Peserta</th><th scope="col">Skor</th></tr></thead>
        <tbody>
          {entries.map((row, index) => (
            <tr key={`${index}-${row.name}`} data-mine={row.name === mine.name}>
              <td>#{row.rank}</td><th scope="row">{row.name}</th><td>{row.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link className={styles.rankLink} href={`/leaderboard?${new URLSearchParams({ package_id: packageId, revision_id: revisionId })}`}>
        Lihat peringkat paket <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </details>
  );
}
