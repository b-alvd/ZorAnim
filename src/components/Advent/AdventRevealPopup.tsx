"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADVENT } from "@/lib/advent";
import styles from "./Advent.module.css";

// Remembered for the browser session only: shown each time the site is
// opened that day, not on every page change.
const SHOWN_KEY = `zoranim-advent-${ADVENT.year}-reveal`;
// Pages where a popup would get in the way.
const SKIP = ["/watch", "/admin", "/connexion", "/inscription"];

// The whole poster with the trailer link under it: shown when the last door
// is opened, and on arrival on the site the day after.
export function RevealDialog({
  posterVersion,
  trailerHref,
  onClose,
  onCalendar = false,
}: {
  posterVersion: string;
  // Null while the trailer isn't posted yet.
  trailerHref: string | null;
  onClose: () => void;
  // Opened from the calendar page: without a trailer yet, the button just
  // closes instead of leading back to the calendar.
  onCalendar?: boolean;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShown(false);
        setTimeout(onClose, 250);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const close = () => {
    setShown(false);
    setTimeout(onClose, 250);
  };

  return (
    <div className={`${styles.popupOverlay} ${shown ? styles.popupShown : ""}`} onClick={close}>
      <div
        className={`${styles.popup} ${styles.revealPopup}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="advent-reveal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className={styles.popupClose} onClick={close} aria-label="Fermer">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <span className={styles.kicker}>Calendrier de l&apos;avent</span>
        <h2 id="advent-reveal-title" className={styles.popupTitle}>
          L&apos;affiche est dévoilée !
        </h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/calendrier/affiche?v=${posterVersion}`}
          alt="L'affiche dévoilée par le calendrier de l'avent"
          className={styles.revealPoster}
        />
        {trailerHref && <p className={styles.revealText}>Le trailer est disponible !</p>}
        <div className={styles.popupActions}>
          {trailerHref ? (
            <Link href={trailerHref} className={styles.primaryBtn} onClick={close}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
              Voir le trailer
            </Link>
          ) : onCalendar ? (
            <button type="button" className={styles.primaryBtn} onClick={close}>
              Fermer
            </button>
          ) : (
            <Link href="/calendrier" className={styles.primaryBtn} onClick={close}>
              Revoir le calendrier
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

// The day after the last door: the same dialog, on arrival on the site.
export default function AdventRevealPopup({
  posterVersion,
  trailerHref,
}: {
  posterVersion: string;
  trailerHref: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const skipped = SKIP.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (skipped) return;
    try {
      if (sessionStorage.getItem(SHOWN_KEY)) return;
    } catch {
      // Storage blocked: show it, it can't be remembered anyway.
    }
    // Marked as shown only when it actually opens (an effect can run twice
    // in development, the first run being cancelled).
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN_KEY, "1");
      } catch {}
      setOpen(true);
    }, 700);
    return () => clearTimeout(t);
  }, [skipped]);

  if (!open) return null;
  return <RevealDialog posterVersion={posterVersion} trailerHref={trailerHref} onClose={() => setOpen(false)} />;
}
