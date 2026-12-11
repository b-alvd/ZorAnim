"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setRemindersByLinkAction } from "./actions";
import styles from "./desabonnement.module.css";

export default function UnsubscribeCard({ userId, sig }: { userId: string; sig: string }) {
  const [state, setState] = useState<"ask" | "off" | "on">("ask");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const apply = (enabled: boolean) =>
    startTransition(async () => {
      setError(null);
      const result = await setRemindersByLinkAction(userId, sig, enabled);
      if (result.error) setError(result.error);
      else setState(enabled ? "on" : "off");
    });

  return (
    <div className={styles.card}>
      <span className={styles.icon} aria-hidden>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {state === "off" ? (
            <>
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              <path d="M18.63 13A17.9 17.9 0 0 1 18 8" />
              <path d="M6.26 6.26A5.9 5.9 0 0 0 6 8c0 7-3 9-3 9h14" />
              <path d="M18 8a6 6 0 0 0-9.33-5" />
              <path d="M3 3l18 18" />
            </>
          ) : (
            <>
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </>
          )}
        </svg>
      </span>
      {state === "ask" && (
        <>
          <h1 className={styles.title}>Ne plus recevoir d&apos;e-mails de ZorAnim ?</h1>
          <p className={styles.text}>
            Tu ne recevras plus nos e-mails : sorties, réponses, commentaires, studios. Les notifications sur le site, elles,
            continuent. Pour ne couper que certains e-mails, va plutôt dans ton profil, onglet Compte.
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => apply(false)} disabled={pending}>
              {pending ? "Un instant…" : "Me désabonner"}
            </button>
            <Link href="/" className={styles.secondary}>
              Garder les e-mails
            </Link>
          </div>
        </>
      )}
      {state === "off" && (
        <>
          <h1 className={styles.title}>C&apos;est fait.</h1>
          <p className={styles.text}>
            Tu ne recevras plus d&apos;e-mails de notre part, sauf ceux qui concernent ton compte (mot de passe, adresse).
            Tu peux les réactiver à tout moment ici ou depuis ton profil.
          </p>
          <div className={styles.actions}>
            <Link href="/" className={styles.primary}>
              Retour à l&apos;accueil
            </Link>
            <button type="button" className={styles.secondary} onClick={() => apply(true)} disabled={pending}>
              Me réabonner
            </button>
          </div>
        </>
      )}
      {state === "on" && (
        <>
          <h1 className={styles.title}>E-mails réactivés.</h1>
          <p className={styles.text}>Tu reçois de nouveau nos e-mails. Tu peux choisir lesquels dans ton profil.</p>
          <div className={styles.actions}>
            <Link href="/" className={styles.primary}>
              Retour à l&apos;accueil
            </Link>
          </div>
        </>
      )}
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
