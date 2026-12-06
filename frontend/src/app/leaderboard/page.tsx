"use client";
import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import AppShell, {
  Loading,
  ErrorPanel,
  EmptyState,
} from "@/components/AppShell";
import SplitRankBoard, {
  type RankBoardEntry,
} from "@/components/leaderboard/SplitRankBoard";
import { useResource } from "@/lib/useResource";
import { PackageInfo } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

function Ranking() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const packages = useResource<PackageInfo[]>("/packages?limit=100");
  const [chosen, setChosen] = useState(params.get("package_id") || "");
  const id = chosen || packages.data?.[0]?.id;
  const revision =
    chosen === params.get("package_id") ? params.get("revision_id") : null;
  const ranking = useResource<{
    notice: string;
    current_user: RankBoardEntry | null;
    total_participants: number;
    rows: RankBoardEntry[];
  }>(
    `/exam/ranking/${id}${revision ? "?revision_id=" + encodeURIComponent(revision) : ""}`,
    !!id && !!user,
  );
  useEffect(() => {
    if (!authLoading && !user) {
      const qs = params.toString();
      const next = `/leaderboard${qs ? `?${qs}` : ""}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [user, authLoading, router, params]);

  return (
    <AppShell
      title="Leaderboard"
      description="Bandingkan skor percobaan pertama peserta pada versi paket yang sama."
    >
      {packages.loading || authLoading ? (
        <Loading />
      ) : packages.error ? (
        <ErrorPanel message={packages.error} retry={packages.reload} />
      ) : (
        <div className="stack">
          <div className="inline" style={{ alignItems: "flex-end" }}>
            <label
              className="field"
              style={{ flex: "1 1 220px", minWidth: 0, maxWidth: 520 }}
            >
              Paket latihan
              <select
                className="input"
                value={id || ""}
                onChange={(e) => setChosen(e.target.value)}
              >
                {chosen && !packages.data?.some((p) => p.id === chosen) && (
                  <option value={chosen}>Paket dari hasil latihan</option>
                )}
                {packages.data?.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            {id && (
              <Link
                className="button button-secondary"
                href={`/catalog/${encodeURIComponent(id)}`}
              >
                Lihat Paket <ArrowRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>
          {ranking.loading ? (
            <Loading />
          ) : ranking.error ? (
            <ErrorPanel message={ranking.error} retry={ranking.reload} />
          ) : !ranking.data?.rows.length ? (
            <section className="panel">
              <EmptyState title="Belum ada skor untuk versi tryout ini." />
            </section>
          ) : (
            <div className="stack">
              <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                Peringkat dihitung dari <strong>percobaan pertama</strong>{" "}
                setiap peserta agar adil. Peserta yang lulus Passing Grade
                diurutkan lebih dahulu, lalu total skor (seri: TKP, TIU, lalu
                TWK). Percobaan ulang tetap tersimpan di Riwayat untuk latihan.
              </p>
              <SplitRankBoard
                rows={ranking.data.rows}
                currentUser={ranking.data.current_user}
                totalParticipants={ranking.data.total_participants}
                initialVisibleCount={10}
                showProNudge={!user?.is_pro}
              />
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

export default function Leaderboard() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Loading />
        </AppShell>
      }
    >
      <Ranking />
    </Suspense>
  );
}
