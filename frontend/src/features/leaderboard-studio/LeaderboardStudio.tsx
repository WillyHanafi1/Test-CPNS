"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LayoutGrid, SlidersHorizontal } from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  buildScenarioRows,
  LEADERBOARD_DESIGNS,
  SCENARIOS,
  type UserScenarioId,
} from "./data";
import {
  BellCurveVariant,
  DotStripVariant,
  LollipopVariant,
  StackedBarVariant,
  StepTrajectoryVariant,
  type VariantProps,
} from "./variants-charts";
import {
  CutoffZonesVariant,
  DumbbellGapVariant,
  LeftRailSplitVariant,
  NeighborWindowVariant,
  SwissTableVariant,
} from "./variants-layouts";
import styles from "./studio.module.css";

function renderVariant(id: string, props: VariantProps) {
  switch (id) {
    case "bell-curve":
      return <BellCurveVariant {...props} />;
    case "lollipop":
      return <LollipopVariant {...props} />;
    case "stacked-bar":
      return <StackedBarVariant {...props} />;
    case "dot-strip":
      return <DotStripVariant {...props} />;
    case "neighbor-window":
      return <NeighborWindowVariant {...props} />;
    case "left-rail-split":
      return <LeftRailSplitVariant {...props} />;
    case "swiss-table":
      return <SwissTableVariant {...props} />;
    case "dumbbell-gap":
      return <DumbbellGapVariant {...props} />;
    case "cutoff-zones":
      return <CutoffZonesVariant {...props} />;
    case "step-trajectory":
      return <StepTrajectoryVariant {...props} />;
    default:
      return null;
  }
}

export default function LeaderboardStudio() {
  const [scenario, setScenario] = useState<UserScenarioId>("rank11");
  const [selectedId, setSelectedId] = useState<string>("all");

  const data = useMemo(() => buildScenarioRows(scenario), [scenario]);
  const activeScenario =
    SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0];
  const visibleDesigns =
    selectedId === "all"
      ? LEADERBOARD_DESIGNS
      : LEADERBOARD_DESIGNS.filter((d) => d.id === selectedId);

  return (
    <AppShell
      title="Studio Desain Leaderboard (10 Variasi Tanpa Podium)"
      description="Bandingkan 10 bentuk visual leaderboard nilai SKD dengan 20 peserta realistis — coba ganti posisi Kamu (#3, #11, #17) untuk melihat mana yang paling elegan dan memotivasi."
      action={
        <Link className="button button-small button-secondary" href="/leaderboard">
          <ArrowLeft size={14} aria-hidden="true" /> Kembali ke Leaderboard
        </Link>
      }
    >
      <div className={styles.studioWrap}>
        {/* Interactive Control Bar */}
        <section className={styles.controlBar} aria-label="Pengaturan simulasi studio">
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>
              <SlidersHorizontal size={13} style={{ display: "inline", marginRight: 4 }} />
              Simulasi posisi Kamu:
            </span>
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`${styles.pillBtn} ${scenario === sc.id ? styles.pillBtnActive : ""}`}
                onClick={() => setScenario(sc.id)}
              >
                {sc.label}
              </button>
            ))}
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {activeScenario.description}
          </p>
        </section>

        {/* Quick Filter / Focus Switcher */}
        <section className={styles.quickJump} aria-label="Pilih tampilan variasi">
          <button
            type="button"
            className={`${styles.jumpChip} ${selectedId === "all" ? styles.jumpChipActive : ""}`}
            onClick={() => setSelectedId("all")}
          >
            <LayoutGrid size={12} style={{ display: "inline", marginRight: 4 }} />
            Tampilkan semua (10)
          </button>
          {LEADERBOARD_DESIGNS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`${styles.jumpChip} ${selectedId === d.id ? styles.jumpChipActive : ""}`}
              onClick={() => setSelectedId(d.id)}
            >
              {d.number}. {d.title}
            </button>
          ))}
        </section>

        {/* 10 Showcase Cards */}
        <div className={styles.cardsStack}>
          {visibleDesigns.map((design) => (
            <article
              key={design.id}
              id={design.id}
              className={styles.showcaseCard}
              aria-labelledby={`title-${design.id}`}
            >
              <header className={styles.showcaseHead}>
                <div>
                  <div className={styles.showcaseTitleRow}>
                    <span className={styles.numTag}>Desain {design.number}</span>
                    <h2 id={`title-${design.id}`} className={styles.showcaseTitle}>
                      {design.title}
                    </h2>
                  </div>
                  <p className={styles.showcaseSub}>{design.subtitle}</p>
                </div>
                <div className={styles.metaBadges}>
                  <span className="badge badge-neutral">{design.technique}</span>
                  <span className="badge badge-green">{design.bestFor}</span>
                </div>
              </header>

              <div className={styles.stage}>{renderVariant(design.id, data)}</div>

              <footer className={styles.evalStrip}>
                <div>
                  <strong>Kelebihan:</strong> {design.pros}
                </div>
                <div>
                  <strong>Catatan:</strong> {design.tradeoff}
                </div>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
