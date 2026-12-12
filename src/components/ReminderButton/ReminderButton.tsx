"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { toggleReminderAction } from "@/lib/actions";
import styles from "./ReminderButton.module.css";

function Bell({ ringing }: { ringing: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill={ringing ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={ringing ? styles.bellOn : undefined}
      aria-hidden
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

// "Me prévenir": a notification and an email once the project (series
// title, else film id) comes out. `variant`: "sheet" in a film's sheet,
// "hero" over a poster (premiere waiting room).
export default function ReminderButton({
  projectKey,
  initialOn,
  loggedIn,
  label = "Me prévenir",
  variant = "sheet",
  waiting = 0,
  showWaiting = true,
  onChange,
}: {
  projectKey: string;
  initialOn: boolean;
  loggedIn: boolean;
  label?: string;
  variant?: "sheet" | "hero";
  // Members already waiting for it (the viewer included when initialOn).
  waiting?: number;
  // false: the parent shows the count itself (see onChange).
  showWaiting?: boolean;
  onChange?: (on: boolean) => void;
}) {
  // initialOn is read once: the sheet only shows the button once it is loaded.
  const [on, setOn] = useState(initialOn);
  // The others stay fixed; the viewer's own click adds or removes one.
  const others = Math.max(0, waiting - (initialOn ? 1 : 0));
  const count = others + (on ? 1 : 0);
  // Hidden when the only one waiting is the viewer.
  const waitingLine =
    showWaiting && others > 0 ? (
      <span className={styles.waiting} data-reminder-waiting="">
        <span className={styles.waitingDot} aria-hidden />
        {count === 1 ? "Une personne attend déjà" : `${count.toLocaleString("fr-FR")} personnes attendent déjà`}
      </span>
    ) : null;
  const wrapClass = `${styles.wrap} ${variant === "hero" ? styles.wrapCentered : ""}`;
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 4500);
    return () => clearTimeout(timer);
  }, [message]);

  const className = `${styles.btn} ${styles[variant]} ${on ? styles.on : ""}`;

  if (!loggedIn) {
    return (
      <span className={wrapClass}>
        <Link href="/connexion" className={className} title="Connecte-toi pour être prévenu">
          <Bell ringing={false} />
          {label}
        </Link>
        {waitingLine}
      </span>
    );
  }

  const toggle = () => {
    const next = !on;
    setOn(next);
    onChange?.(next);
    startTransition(async () => {
      const result = await toggleReminderAction(projectKey, next);
      if ("error" in result) {
        setOn(!next);
        onChange?.(!next);
        setMessage({ text: result.error, error: true });
        return;
      }
      setMessage(
        next
          ? { text: "C'est noté ! On te prévient par notification et par e-mail dès que c'est disponible." }
          : { text: "Rappel annulé." },
      );
    });
  };

  return (
    <span className={wrapClass}>
      <button
        type="button"
        className={className}
        onClick={toggle}
        disabled={pending}
        aria-pressed={on}
        title={on ? "Ne plus me prévenir" : undefined}
      >
        <Bell ringing={on} />
        {on ? "On te prévient" : label}
      </button>
      {waitingLine}
      {message && (
        <span className={`${styles.toast} ${message.error ? styles.toastError : ""}`} role="status">
          {message.text}
        </span>
      )}
    </span>
  );
}
