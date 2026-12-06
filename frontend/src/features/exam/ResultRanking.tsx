"use client";

import SplitRankBoard, {
  type RankBoardEntry,
} from "@/components/leaderboard/SplitRankBoard";
import { useAuth } from "@/context/AuthContext";
import { useResource } from "@/lib/useResource";
import styles from "./exam.module.css";

type Ranking = {
  rows: RankBoardEntry[];
  current_user: RankBoardEntry | null;
  total_participants: number;
};

export function ResultRanking({
  packageId,
  revisionId,
  score,
  isPassed,
}: {
  packageId: string;
  revisionId: string;
  score: number;
  isPassed?: boolean;
}) {
  const { user } = useAuth();
  const query = new URLSearchParams({ revision_id: revisionId, limit: "10" });
  const { data, error, reload } = useResource<Ranking>(
    `/exam/ranking/${encodeURIComponent(packageId)}?${query}`,
  );
  const mine = data?.current_user;
  if (error) {
    return (
      <div className={styles.rankStrip}>
        <span>Peringkat belum bisa dimuat.</span>{" "}
        <button className={styles.rankRetry} onClick={reload}>
          Coba lagi
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className={styles.rankStrip} role="status">
        Memuat peringkat…
      </div>
    );
  }
  if (!mine) return null;

  const fullHref = `/leaderboard?${new URLSearchParams({
    package_id: packageId,
    revision_id: revisionId,
  })}`;

  return (
    <section
      id="result-leaderboard"
      className={styles.rankSection}
      aria-labelledby="result-leaderboard-heading"
    >
      <div className={styles.rankSectionHeader}>
        <h2 id="result-leaderboard-heading">Leaderboard Paket Ini</h2>
        <p className="muted">
          Posisimu dibandingkan peserta lain pada versi paket yang sama.
        </p>
      </div>
      <SplitRankBoard
        rows={data.rows}
        currentUser={mine}
        totalParticipants={data.total_participants}
        attemptScore={score}
        attemptPassed={isPassed}
        initialVisibleCount={10}
        fullLeaderboardHref={fullHref}
        showProNudge={!user?.is_pro}
      />
    </section>
  );
}
