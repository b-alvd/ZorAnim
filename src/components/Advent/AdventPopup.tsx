"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADVENT, DOOR_COUNT, OPENED_KEY, doorNumber } from "@/lib/advent";
import { RevealDialog } from "./AdventRevealPopup";
import styles from "./Advent.module.css";

// Remembered for the browser session only: the popup comes back each time
// the site is opened again, but not on every page change.
const SHOWN_KEY = `zoranim-advent-${ADVENT.year}-popup`;
// Pages where a popup would get in the way.
const SKIP = ["/calendrier", "/watch", "/admin", "/connexion", "/inscription"];

function lastDoorOpened(): boolean {
  try {
    return (localStorage.getItem(OPENED_KEY) ?? "").split(",").includes(String(ADVENT.lastDay));
  } catch {
    return false;
  }
}

// Shown on arrival on the site while the calendar runs. On the last day, once
// the last door has been opened, it shows the whole poster and the trailer
// link instead.
export default function AdventPopup({
  today,
  reveal = null,
}: {
  today: number;
  // Only on the last day: what the poster popup needs.
  reveal?: { posterVersion: string; trailerHref: string | null } | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState<"door" | "poster" | null>(null);
  const [shown, setShown] = useState(false);
  const skipped = SKIP.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (skipped) return;
    try {
      if (sessionStorage.getItem(SHOWN_KEY) === String(today)) return;
    } catch {
      // Storage blocked: show it, it can't be remembered anyway.
    }
    // Marked as shown only when it actually opens (an effect can run twice
    // in development, the first run being cancelled).
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN_KEY, String(today));
      } catch {}
      setOpen(reveal && lastDoorOpened() ? "poster" : "door");
      requestAnimationFrame(() => setShown(true));
    }, 700);
    return () => clearTimeout(t);
  }, [today, skipped, reveal]);

  useEffect(() => {
    if (open !== "door") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShown(false);
        setTimeout(() => setOpen(null), 250);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => {
    setShown(false);
    setTimeout(() => setOpen(null), 250);
  };

  if (!open) return null;
  if (open === "poster" && reveal) {
    return (
      <RevealDialog
        posterVersion={reveal.posterVersion}
        trailerHref={reveal.trailerHref}
        onClose={() => setOpen(null)}
      />
    );
  }

  const doorIndex = doorNumber(today);
  const last = today === ADVENT.lastDay;
  const titleBand = today > ADVENT.lastDay - 3;

  return (
    <div className={`${styles.popupOverlay} ${shown ? styles.popupShown : ""}`} onClick={close}>
      <div
        className={styles.popup}
        role="dialog"
        aria-modal="true"
        aria-labelledby="advent-popup-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className={styles.popupClose} onClick={close} aria-label="Fermer">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className={styles.popupArt} aria-hidden>
          <span className={styles.popupLogo}>
            <Image src={ADVENT.logo} alt="" fill sizes="220px" unoptimized />
          </span>
          <span className={styles.popupDay}>{doorIndex}</span>
        </div>
        <span className={styles.kicker}>
          Calendrier de l&apos;avent · case {doorIndex}/{DOOR_COUNT}
        </span>
        <h2 id="advent-popup-title" className={styles.popupTitle}>
          {last ? "Dernière case aujourd'hui !" : `La case ${doorIndex} t'attend`}
        </h2>
        <p className={styles.popupText}>
          {last
            ? "Ouvre-la pour dévoiler l'affiche en entier… et découvrir une surprise."
            : titleBand
              ? "Le titre de l'affiche commence à se dévoiler. Ouvre la case du jour !"
              : "Chaque jour, une case révèle un nouveau morceau de l'affiche. Viens ouvrir celle du jour !"}
        </p>
        <div className={styles.popupActions}>
          <Link href="/calendrier" className={styles.primaryBtn} onClick={close}>
            Ouvrir la case
          </Link>
          <button type="button" className={styles.ghostBtn} onClick={close}>
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}
