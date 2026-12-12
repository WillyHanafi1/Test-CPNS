"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ClipboardList, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { ErrorPanel } from "@/components/AppShell";
import { AdminBadge } from "./AdminBadge";
import { formatDateTimeJakarta } from "@/lib/admin-format";
import type {
  AdminUserSessionItem,
  AdminUserSessionList,
  AdminUserSessionSummary,
} from "@/types/admin";

const INITIAL_LIMIT = 5;
const LOAD_MORE_LIMIT = 10;

const PG = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
} as const;

function sessionStatusBadge(session: AdminUserSessionItem) {
  if (session.status === "finished") {
    return session.is_passed ? (
      <AdminBadge tone="success" dot>
        Lulus PG
      </AdminBadge>
    ) : (
      <AdminBadge tone="warning" dot>
        Belum PG
      </AdminBadge>
    );
  }
  if (session.status === "ongoing") {
    return (
      <AdminBadge tone="accent" dot>
        Sedang ujian
      </AdminBadge>
    );
  }
  if (session.status === "scoring" || session.status === "submitting") {
    return (
      <AdminBadge tone="neutral" dot>
        Menghitung
      </AdminBadge>
    );
  }
  return <AdminBadge tone="neutral">{session.status}</AdminBadge>;
}

export default function UserExamHistory({
  userId,
  totalSessionsHint,
}: {
  userId: string;
  totalSessionsHint?: number;
}) {
  const [items, setItems] = useState<AdminUserSessionItem[]>([]);
  const [summary, setSummary] = useState<AdminUserSessionSummary | null>(null);
  const [total, setTotal] = useState(totalSessionsHint ?? 0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const loadPage = useCallback(
    async (offset: number, limit: number, append: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (append) setLoadingMore(true);
      else setLoading(true);
      setError("");

      try {
        const data = await api<AdminUserSessionList>(
          `/admin/users/${encodeURIComponent(userId)}/sessions?limit=${limit}&offset=${offset}`,
          { signal: controller.signal },
        );
        setTotal(data.total);
        setSummary(data.summary);
        setHasMore(data.has_more);
        setItems((prev) => {
          if (!append) return data.items;
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...data.items.filter((s) => !seen.has(s.id))];
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat riwayat ujian pengguna.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [userId],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPage(0, INITIAL_LIMIT, false);
    }, 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [loadPage]);

  const remaining = Math.max(0, total - items.length);

  return (
    <section
      className="space-y-3 rounded-xl border border-line bg-surface p-4"
      aria-labelledby="admin-user-sessions-title"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardList
            className="h-4 w-4 shrink-0 text-accent"
            aria-hidden="true"
          />
          <h3
            id="admin-user-sessions-title"
            className="text-sm font-semibold text-ink truncate"
          >
            Riwayat ujian terakhir
          </h3>
        </div>
        <AdminBadge tone={total > 0 ? "accent" : "neutral"}>
          {total} sesi
        </AdminBadge>
      </div>

      {loading ? (
        <div className="space-y-2.5" aria-busy="true">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-14 rounded-lg bg-surface-subtle animate-pulse" />
            <div className="h-14 rounded-lg bg-surface-subtle animate-pulse" />
            <div className="h-14 rounded-lg bg-surface-subtle animate-pulse" />
          </div>
          <div className="h-20 rounded-xl bg-surface-subtle animate-pulse" />
          <div className="h-20 rounded-xl bg-surface-subtle animate-pulse" />
        </div>
      ) : error && items.length === 0 ? (
        <ErrorPanel
          message={error}
          retry={() => void loadPage(0, INITIAL_LIMIT, false)}
        />
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-subtle/40 px-4 py-5 text-center text-xs text-muted">
          Peserta ini belum pernah memulai sesi ujian.
        </p>
      ) : (
        <>
          {summary && summary.total_sessions > 0 && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-line bg-surface-subtle/50 px-3 py-2">
                <p className="text-[11px] text-muted">Selesai</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {summary.finished_count}
                  <span className="text-xs font-normal text-muted">
                    /{summary.total_sessions}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface-subtle/50 px-3 py-2">
                <p className="text-[11px] text-muted">Lulus PG</p>
                <p
                  className={`text-sm font-semibold tabular-nums ${
                    summary.passed_count > 0 ? "text-success" : "text-ink"
                  }`}
                >
                  {summary.passed_count}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface-subtle/50 px-3 py-2">
                <p className="text-[11px] text-muted">Skor terbaik</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {summary.best_score !== null ? summary.best_score : "—"}
                </p>
                {summary.avg_score !== null && (
                  <p className="text-[11px] text-muted tabular-nums">
                    Rata² {summary.avg_score}
                  </p>
                )}
              </div>
            </div>
          )}

          <ul className="space-y-2" aria-label="Daftar sesi ujian pengguna">
            {items.map((session) => {
              const isFinished = session.status === "finished";
              const timestamp = session.end_time || session.start_time;
              return (
                <li
                  key={session.id}
                  className="rounded-xl border border-line bg-surface-subtle/40 px-3.5 py-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/admin/questions?package_id=${session.package_id}`}
                      className="text-xs font-semibold text-ink hover:text-accent hover:underline truncate min-w-0"
                      title={session.package_title}
                    >
                      {session.package_title}
                    </Link>
                    <div className="shrink-0">{sessionStatusBadge(session)}</div>
                  </div>

                  {isFinished ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1 tabular-nums">
                        <span className="text-lg font-bold text-ink">
                          {session.total_score}
                        </span>
                        <span className="text-[11px] text-muted">/ 550</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium tabular-nums">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 ${
                            session.score_twk >= PG.TWK
                              ? "border-line bg-surface text-success"
                              : "border-warning-solid/30 bg-warning-soft text-warning"
                          }`}
                          title={`Ambang batas TWK ${PG.TWK}`}
                        >
                          TWK {session.score_twk}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 ${
                            session.score_tiu >= PG.TIU
                              ? "border-line bg-surface text-success"
                              : "border-warning-solid/30 bg-warning-soft text-warning"
                          }`}
                          title={`Ambang batas TIU ${PG.TIU}`}
                        >
                          TIU {session.score_tiu}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 ${
                            session.score_tkp >= PG.TKP
                              ? "border-line bg-surface text-success"
                              : "border-warning-solid/30 bg-warning-soft text-warning"
                          }`}
                          title={`Ambang batas TKP ${PG.TKP}`}
                        >
                          TKP {session.score_tkp}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">
                      {session.status === "ongoing"
                        ? "Peserta masih mengerjakan sesi ini."
                        : "Nilai sedang diproses oleh server."}
                    </p>
                  )}

                  <p className="text-[11px] text-muted tabular-nums">
                    {isFinished ? "Selesai" : "Mulai"}{" "}
                    {formatDateTimeJakarta(timestamp)}
                  </p>
                </li>
              );
            })}
          </ul>

          {error && (
            <ErrorPanel
              message={error}
              retry={() => void loadPage(items.length, LOAD_MORE_LIMIT, true)}
            />
          )}

          {hasMore && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadPage(items.length, LOAD_MORE_LIMIT, true)}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-hover disabled:opacity-50"
            >
              {loadingMore && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              {loadingMore
                ? "Memuat riwayat…"
                : `Muat lebih banyak (sisa ${remaining} sesi)`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
