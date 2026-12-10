"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { followCreatorAction } from "@/lib/actions";
import type { FollowKind } from "@/db/queries";
import styles from "./FollowButton.module.css";

function formatCount(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")} k` : String(n);
}

// "Suivre" on an artist's or a studio's page: followers are told when new
// content of theirs comes out.
export default function FollowButton({
  kind,
  targetId,
  initialFollowing,
  initialCount,
  isLoggedIn,
}: {
  kind: FollowKind;
  targetId: string;
  initialFollowing: boolean;
  initialCount: number;
  isLoggedIn: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const countLabel = `${formatCount(count)} abonné${count > 1 ? "s" : ""}`;

  if (!isLoggedIn) {
    return (
      <div className={styles.wrap}>
        <Link href="/connexion" className={styles.button} title="Connecte-toi pour suivre ce créateur">
          <PlusIcon />
          Suivre
        </Link>
        {count > 0 && <span className={styles.count}>{countLabel}</span>}
      </div>
    );
  }

  const toggle = () => {
    const next = !following;
    // Shown right away, put back if the server refuses.
    setFollowing(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    setError(null);
    startTransition(async () => {
      const result = await followCreatorAction(kind, targetId, next);
      if ("error" in result) {
        setFollowing(!next);
        setCount((c) => Math.max(0, c + (next ? -1 : 1)));
        setError(result.error);
        return;
      }
      setFollowing(result.following);
      setCount(result.count);
    });
  };

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={`${styles.button} ${following ? styles.following : ""}`}
        onClick={toggle}
        disabled={isPending}
        aria-pressed={following}
        title={following ? "Ne plus suivre" : "Être prévenu de ses nouveaux contenus"}
      >
        {following ? <CheckIcon /> : <PlusIcon />}
        <span className={styles.label}>{following ? "Abonné" : "Suivre"}</span>
        {following && <span className={styles.unfollow}>Ne plus suivre</span>}
      </button>
      {count > 0 && <span className={styles.count}>{countLabel}</span>}
      {error && <span className={styles.error}>{error}</span>}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
