"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ADVENT, DOORS, GRID_COLS, OPENED_KEY, ROWS, doorNumber, type AdventDoor } from "@/lib/advent";
import { RevealDialog } from "./AdventRevealPopup";
import styles from "./Advent.module.css";

const OPEN_MS = 900;

const listeners = new Set<() => void>();
function readOpened(): string {
  try {
    return localStorage.getItem(OPENED_KEY) ?? "";
  } catch {
    return "";
  }
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function saveOpened(days: Set<number>) {
  try {
    localStorage.setItem(OPENED_KEY, [...days].sort((a, b) => a - b).join(","));
  } catch {
    // Private mode: the doors stay open until the page is left.
  }
  listeners.forEach((cb) => cb());
}

function tileUrl(day: number, version: string) {
  return `/api/calendrier/${day}?v=${version}`;
}

function preload(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

// The logo, on black like its own background.
const LOGO_BG = `url("${ADVENT.logo}")`;

const pct = (n: number) => `${n * 100}%`;

function doorBox(d: AdventDoor) {
  return {
    left: pct(d.col / GRID_COLS),
    top: pct(d.row / ROWS),
    width: pct(d.colSpan / GRID_COLS),
    height: pct(d.rowSpan / ROWS),
  };
}

// The closed face shows its part of one big logo spread over the calendar:
// the art layer is calendar-sized and shifted to the door's position.
function artBox(d: AdventDoor) {
  return {
    left: pct(-d.col / d.colSpan),
    top: pct(-d.row / d.rowSpan),
    width: pct(GRID_COLS / d.colSpan),
    height: pct(ROWS / d.rowSpan),
  };
}

export default function AdventCalendar({
  unlockedUpTo,
  today,
  posterVersion,
  aspectRatio,
  trailerHref,
}: {
  unlockedUpTo: number;
  today: number | null;
  posterVersion: string | null;
  // Poster width / height.
  aspectRatio: number;
  // Null while the trailer isn't posted yet.
  trailerHref: string | null;
}) {
  const stored = useSyncExternalStore(subscribe, readOpened, () => null);
  const hydrated = stored !== null;
  const opened = new Set(
    (stored ?? "")
      .split(",")
      .map(Number)
      .filter((n) => n > 0 && n <= unlockedUpTo)
  );
  // Doors swinging open right now (their face animates, then disappears).
  const [opening, setOpening] = useState<Set<number>>(new Set());
  const [hint, setHint] = useState<{ day: number; key: number } | null>(null);
  const [finale, setFinale] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), 2600);
    return () => clearTimeout(t);
  }, [hint]);

  const openDoors = async (days: number[]) => {
    if (busy.current || !posterVersion) return;
    busy.current = true;
    const ordered = [...days].sort((a, b) => a - b);
    await Promise.all(ordered.map((d) => preload(tileUrl(d, posterVersion))));
    const done = new Set(opened);
    for (const [i, day] of ordered.entries()) {
      if (i > 0) await new Promise((r) => setTimeout(r, 180));
      setOpening((s) => new Set(s).add(day));
      done.add(day);
    }
    await new Promise((r) => setTimeout(r, OPEN_MS));
    saveOpened(done);
    setOpening(new Set());
    busy.current = false;
    if (ordered.includes(ADVENT.lastDay)) setFinale(true);
  };

  const onDoor = (day: number) => {
    if (day > unlockedUpTo) {
      // A new key replays the shake and the message on each click.
      setHint((h) => ({ day, key: (h?.key ?? 0) + 1 }));
      return;
    }
    if (!opened.has(day)) openDoors([day]);
  };

  const waiting = DOORS.map((d) => d.day).filter((d) => d <= unlockedUpTo && !opened.has(d));
  const openedCount = DOORS.filter((d) => opened.has(d.day)).length;
  const complete = hydrated && opened.has(ADVENT.lastDay);

  return (
    <div className={styles.calendarWrap}>
      {/* Every door open: said first, above the calendar. */}
      {complete && !finale && (
        <div className={`${styles.doneCard} ${styles.doneCardTop}`}>
          <div>
            <strong className={styles.doneTitle}>
              {trailerHref ? "Le trailer est disponible !" : "L'affiche est dévoilée !"}
            </strong>
            <p className={styles.doneText}>
              {trailerHref
                ? "Toutes les cases sont ouvertes, l'affiche est dévoilée."
                : "Toutes les cases sont ouvertes. Le trailer arrive ce soir à 21h00 !"}
            </p>
          </div>
          {trailerHref && (
            <Link href={trailerHref} className={styles.primaryBtn}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
              Voir le trailer
            </Link>
          )}
        </div>
      )}

      <div className={styles.progressRow}>
        <span className={styles.progressText}>
          <strong>{hydrated ? openedCount : "–"}</strong> / {DOORS.length} cases ouvertes
        </span>
        <span className={styles.progressBar} aria-hidden>
          <span style={{ width: pct(hydrated ? openedCount / DOORS.length : 0) }} />
        </span>
        {hydrated && waiting.length > 1 && (
          <button type="button" className={styles.openAll} onClick={() => openDoors(waiting)}>
            Ouvrir les {waiting.length} cases en attente
          </button>
        )}
      </div>

      <div
        className={`${styles.calendar} ${aspectRatio >= 1 ? styles.calendarWide : ""}`}
        style={{ aspectRatio: String(aspectRatio) }}
      >
        {DOORS.map((d) => {
          const locked = d.day > unlockedUpTo;
          const isOpen = opened.has(d.day) || opening.has(d.day);
          const swinging = opening.has(d.day);
          const showFace = !opened.has(d.day) || swinging;
          return (
            <div key={d.day} className={styles.door} style={doorBox(d)}>
              {isOpen && posterVersion && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tileUrl(d.day, posterVersion)} alt="" className={styles.tile} draggable={false} />
              )}
              {showFace && (
                <button
                  type="button"
                  className={`${styles.face} ${swinging ? styles.faceOpening : ""} ${
                    locked ? styles.faceLocked : ""
                  } ${!locked && d.day === today && !isOpen ? styles.faceToday : ""} ${
                    hint?.day === d.day ? styles.faceShake : ""
                  }`}
                  key={hint?.day === d.day ? hint.key : undefined}
                  onClick={() => onDoor(d.day)}
                  disabled={!hydrated || swinging}
                  aria-label={
                    locked ? `Case ${doorNumber(d.day)}, s'ouvre le ${d.day} décembre` : `Ouvrir la case ${doorNumber(d.day)}`
                  }
                >
                  <span className={styles.faceArt} style={{ ...artBox(d), backgroundImage: LOGO_BG }} aria-hidden />
                  <span className={styles.number}>{doorNumber(d.day)}</span>
                  {locked && (
                    <svg className={styles.lock} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                  )}
                </button>
              )}
            </div>
          );
        })}

        {hint && (
          <p className={styles.hint} key={hint.key} role="status">
            Patience ! Cette case s&apos;ouvre le {hint.day}&nbsp;décembre.
          </p>
        )}

      </div>

      {/* Last door opened: the whole poster and the trailer link, in a popup. */}
      {finale && posterVersion && (
        <RevealDialog
          posterVersion={posterVersion}
          trailerHref={trailerHref}
          onClose={() => setFinale(false)}
          onCalendar
        />
      )}

    </div>
  );
}
