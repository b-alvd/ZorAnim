import { fullTitle, seo } from "@/lib/seo";
import type { Metadata } from "next";
import AdventCalendar from "@/components/Advent/AdventCalendar";
import { ADVENT, DOOR_COUNT, adventState } from "@/lib/advent";
import { getPosterInfo } from "@/lib/advent-poster";
import { getAdventTrailerHref } from "@/lib/advent-trailer";
import styles from "@/components/Advent/Advent.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = seo({
  title: fullTitle("Calendrier de l'avent"),
  description: `Une case par jour jusqu'au ${ADVENT.lastDay} décembre pour dévoiler une affiche.`,
  path: "/calendrier",
});

export default async function AdventPage() {
  const state = adventState();
  const [poster, trailerHref] = await Promise.all([getPosterInfo(), getAdventTrailerHref()]);
  const before = state.unlockedUpTo === 0;

  return (
    <main className={styles.page}>
      <div className={styles.glow} aria-hidden />
      <header className={styles.header}>
        <span className={styles.kicker}>Calendrier de l&apos;avent</span>
        <h1 className={styles.title}>Une affiche, {DOOR_COUNT} cases</h1>
        <p className={styles.subtitle}>
          Du {ADVENT.firstDay} au {ADVENT.lastDay}&nbsp;décembre, ouvre une case chaque jour pour découvrir un morceau
          d&apos;une affiche. Le titre se dévoile les trois derniers jours… et le {ADVENT.lastDay}, une surprise
          t&apos;attend.
        </p>
        {before && (
          <p className={styles.soon}>La première case s&apos;ouvre le {ADVENT.firstDay}&nbsp;décembre à minuit.</p>
        )}
      </header>

      {!poster && process.env.NODE_ENV !== "production" && (
        <p className={styles.missing}>
          Affiche introuvable : dépose-la dans <code>private/calendrier/affiche.jpg</code> (ou .png, .webp). En
          attendant, les cases ne peuvent pas s&apos;ouvrir.
        </p>
      )}
      {/* Without the poster yet, the doors show but stay shut (portrait by default). */}
      <AdventCalendar
        unlockedUpTo={state.unlockedUpTo}
        today={state.running ? state.today : null}
        posterVersion={poster?.version ?? null}
        aspectRatio={poster ? poster.width / poster.height : 2 / 3}
        trailerHref={trailerHref}
      />
    </main>
  );
}
