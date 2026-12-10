"use client";

import { useMemo, useState } from "react";
import type { Film } from "@/data/types";
import type { CreatorStats } from "@/db/queries";
import styles from "./stats.module.css";

const PERIODS = [
  { days: 7, label: "7 jours" },
  { days: 30, label: "30 jours" },
  { days: 90, label: "90 jours" },
] as const;

const DAY_MS = 86_400_000;
// Rows of the "Par contenu" table.
const TOP_CONTENTS = 8;

function shiftDay(day: string, delta: number): string {
  return new Date(new Date(`${day}T12:00:00Z`).getTime() + delta * DAY_MS).toISOString().slice(0, 10);
}

function formatDay(day: string, withYear = false): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

function formatCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")} k` : String(n);
}

function formatPct(x: number | null): string {
  return x === null ? "—" : `${Math.round(x * 100)} %`;
}

// Clean axis maximum: 1, 2, 5 × 10^n at or above the highest value.
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * pow >= value) return step * pow;
  return 10 * pow;
}

type Totals = { views: number; completionSum: number; completionN: number; finished: number };
const zero = (): Totals => ({ views: 0, completionSum: 0, completionN: 0, finished: 0 });

export default function StatsPanel({ stats, films }: { stats: CreatorStats; films: Film[] }) {
  const [days, setDays] = useState<number>(30);
  const [hover, setHover] = useState<number | null>(null);

  const view = useMemo(() => {
    const first = shiftDay(stats.today, -(days - 1));
    const prevFirst = shiftDay(first, -days);
    const dayList = Array.from({ length: days }, (_, i) => shiftDay(first, i));
    const perDay = new Map<string, number>();
    const current = zero();
    const previous = zero();
    // Per project: a series adds up its episodes.
    const titleOf = new Map(films.map((f) => [f.id, f.seriesTitle ?? f.title]));
    const kindOf = new Map(films.map((f) => [f.id, f.seriesTitle ? "Série" : "Film"]));
    const byProject = new Map<string, Totals & { kind: string }>();

    for (const e of stats.entries) {
      if (e.day >= first) {
        perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.views);
        current.views += e.views;
        current.completionSum += e.completionSum;
        current.completionN += e.completionN;
        current.finished += e.finished;
        const title = titleOf.get(e.filmId);
        if (!title) continue;
        const p = byProject.get(title) ?? { ...zero(), kind: kindOf.get(e.filmId) ?? "Film" };
        p.views += e.views;
        p.completionSum += e.completionSum;
        p.completionN += e.completionN;
        p.finished += e.finished;
        byProject.set(title, p);
      } else if (e.day >= prevFirst) {
        previous.views += e.views;
      }
    }

    const daily = dayList.map((day) => ({ day, views: perDay.get(day) ?? 0 }));
    const max = niceMax(Math.max(0, ...daily.map((d) => d.views)));
    const projects = [...byProject.entries()]
      .map(([title, t]) => ({ title, ...t }))
      .filter((p) => p.views > 0 || p.completionN > 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, TOP_CONTENTS);
    // Only compared when the previous period had views and was fully counted.
    const comparable = previous.views > 0 && !!stats.since && stats.since <= prevFirst;
    const delta = comparable ? (current.views - previous.views) / previous.views : null;
    return { daily, max, current, delta, projects, first };
  }, [stats, films, days]);

  if (!stats.enabled) {
    return (
      <section className={styles.panel}>
        <h3 className={styles.title}>Statistiques</h3>
        <p className={styles.empty}>Les statistiques détaillées arrivent bientôt.</p>
      </section>
    );
  }

  const { daily, max, current, delta, projects } = view;
  const completion = current.completionN ? current.completionSum / current.completionN : null;
  const finishedRate = current.completionN ? current.finished / current.completionN : null;
  const periodLabel = PERIODS.find((p) => p.days === days)!.label;
  const hovered = hover !== null ? daily[hover] : null;
  const labelEvery = days === 7 ? 1 : days === 30 ? 7 : 15;

  return (
    <section className={styles.panel} aria-labelledby="stats-title">
      <div className={styles.head}>
        <h3 id="stats-title" className={styles.title}>
          Statistiques
        </h3>
        <div className={styles.segmented} role="tablist" aria-label="Période">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              role="tab"
              aria-selected={p.days === days}
              className={`${styles.segment} ${p.days === days ? styles.segmentActive : ""}`}
              onClick={() => {
                setDays(p.days);
                setHover(null);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.tiles}>
        <div className={styles.tile}>
          <span className={styles.tileLabel}>Vues · {periodLabel}</span>
          <span className={styles.tileValue}>{formatCount(current.views)}</span>
          {delta !== null ? (
            <span className={`${styles.delta} ${delta >= 0 ? styles.deltaUp : styles.deltaDown}`}>
              <span aria-hidden>{delta >= 0 ? "▲" : "▼"}</span>
              {`${delta >= 0 ? "+" : "−"}${Math.abs(Math.round(delta * 100))} % par rapport aux ${days} jours d'avant`}
            </span>
          ) : (
            <span className={styles.tileSub}>Pas encore de période à comparer</span>
          )}
        </div>
        <div className={styles.tile}>
          <span className={styles.tileLabel}>Complétion moyenne</span>
          <span className={styles.tileValue}>{formatPct(completion)}</span>
          <span className={styles.tileSub}>Part de la vidéo regardée en moyenne</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileLabel}>Regardés jusqu&apos;au bout</span>
          <span className={styles.tileValue}>{formatPct(finishedRate)}</span>
          <span className={styles.tileSub}>Visionnages arrivés à 90 % ou plus</span>
        </div>
      </div>

      <div className={styles.chartBlock}>
        <div className={styles.chartHead}>
          <span className={styles.chartTitle}>Vues par jour</span>
          <span className={styles.chartNote} aria-live="polite">
            {hovered
              ? `${formatDay(hovered.day, true)} · ${hovered.views} vue${hovered.views > 1 ? "s" : ""}`
              : stats.since
                ? `Comptées depuis le ${formatDay(stats.since, true)}`
                : "Aucune vue comptée pour l'instant"}
          </span>
        </div>
        <div className={styles.chart} onMouseLeave={() => setHover(null)}>
          <div className={styles.axis} aria-hidden>
            {[max, max / 2, 0].map((t) => (
              <span key={t}>{formatCount(t)}</span>
            ))}
          </div>
          <div className={styles.plot}>
            <div className={styles.grid} aria-hidden>
              <span />
              <span />
              <span />
            </div>
            <div className={styles.columns} style={{ gap: days > 30 ? 1 : 2 }}>
              {daily.map((d, i) => (
                <div
                  key={d.day}
                  className={`${styles.slot} ${hover === i ? styles.slotHover : ""}`}
                  onMouseEnter={() => setHover(i)}
                  aria-hidden
                >
                  {d.views > 0 && <span className={styles.bar} style={{ height: `${(d.views / max) * 100}%` }} />}
                </div>
              ))}
            </div>
            <div className={styles.xLabels} aria-hidden>
              {daily.map((d, i) => (
                <span key={d.day}>
                  {(days - 1 - i) % labelEvery === 0 ? formatDay(d.day) : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
        {/* The same data as a table, for screen readers. */}
        <table className={styles.srOnly}>
          <caption>Vues par jour, {periodLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Jour</th>
              <th scope="col">Vues</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.day}>
                <td>{formatDay(d.day, true)}</td>
                <td>{d.views}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.tableBlock}>
        <span className={styles.chartTitle}>Par contenu · {periodLabel}</span>
        {projects.length === 0 ? (
          <p className={styles.empty}>Aucune vue sur cette période.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Contenu</th>
                <th scope="col" className={styles.num}>
                  Vues
                </th>
                <th scope="col">Complétion</th>
                <th scope="col" className={styles.num}>
                  Jusqu&apos;au bout
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => {
                const rate = p.completionN ? p.completionSum / p.completionN : null;
                return (
                  <tr key={p.title}>
                    <td>
                      <span className={styles.contentName}>{p.title}</span>
                      <span className={styles.contentKind}>{p.kind}</span>
                    </td>
                    <td className={styles.num}>{formatCount(p.views)}</td>
                    <td>
                      <span className={styles.meter}>
                        <span className={styles.meterTrack}>
                          {rate !== null && <span className={styles.meterFill} style={{ width: `${rate * 100}%` }} />}
                        </span>
                        <span className={styles.meterValue}>{formatPct(rate)}</span>
                      </span>
                    </td>
                    <td className={styles.num}>{formatPct(p.completionN ? p.finished / p.completionN : null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
