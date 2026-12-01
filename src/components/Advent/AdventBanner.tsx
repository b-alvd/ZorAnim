import Image from "next/image";
import Link from "next/link";
import { ADVENT, adventState, doorNumber } from "@/lib/advent";
import styles from "./Advent.module.css";

// Home page strip pointing to the calendar, from the first door's day to the
// last one's (included).
export default function AdventBanner() {
  const state = adventState();
  if (!state.running || state.today === null) return null;
  const last = state.today === ADVENT.lastDay;

  return (
    <section className={styles.bannerWrap}>
      <Link href="/calendrier" className={styles.banner}>
        <span className={styles.bannerLogo}>
          <Image src={ADVENT.logo} alt="" fill sizes="96px" unoptimized />
        </span>
        <span className={styles.bannerBody}>
          <span className={styles.bannerKicker}>Calendrier de l&apos;avent</span>
          <strong className={styles.bannerTitle}>
            {last ? "Dernière case : l'affiche se dévoile en entier" : `La case ${doorNumber(state.today)} est ouverte`}
          </strong>
          <span className={styles.bannerText}>
            Une case par jour jusqu&apos;au {ADVENT.lastDay}&nbsp;décembre pour découvrir une affiche.
          </span>
        </span>
        <span className={styles.bannerCta}>
          Ouvrir la case
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
            <path d="M9 6l6 6-6 6" />
          </svg>
        </span>
      </Link>
    </section>
  );
}
