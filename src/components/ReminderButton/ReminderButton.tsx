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
}: {
  projectKey: string;
  initialOn: boolean;
  loggedIn: boolean;
  label?: string;
  variant?: "sheet" | "hero";
}) {
  // initialOn is read once: the sheet only shows the button once it is loaded.
  const [on, setOn] = useState(initialOn);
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
      <Link href="/connexion" className={className} title="Connecte-toi pour être prévenu">
        <Bell ringing={false} />
        {label}
      </Link>
    );
  }

  const toggle = () => {
    const next = !on;
    setOn(next);
    startTransition(async () => {
      const result = await toggleReminderAction(projectKey, next);
      if ("error" in result) {
        setOn(!next);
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
    <span className={`${styles.wrap} ${variant === "hero" ? styles.wrapCentered : ""}`}>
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
      {message && (
        <span className={`${styles.toast} ${message.error ? styles.toastError : ""}`} role="status">
          {message.text}
        </span>
      )}
    </span>
  );
}
