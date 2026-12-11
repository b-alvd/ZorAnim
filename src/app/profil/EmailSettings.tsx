"use client";

import { useState, useTransition } from "react";
import { setEmailCategoryAction, setEmailsEnabledAction } from "@/lib/actions";
import { EMAIL_CATEGORIES } from "@/lib/email/categories";
import styles from "./settings.module.css";

function Switch({
  on,
  label,
  disabled,
  onToggle,
}: {
  on: boolean;
  label: string;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`${styles.switch} ${on ? styles.switchOn : ""}`}
      onClick={onToggle}
      disabled={disabled}
    >
      <span className={styles.switchKnob} />
    </button>
  );
}

// Emails on or off, all at once or kind by kind. Account emails (password,
// address...) always go.
export default function EmailSettings({
  initialAll,
  initialOff,
  isStaff,
}: {
  initialAll: boolean;
  initialOff: string[];
  isStaff: boolean;
}) {
  const [all, setAll] = useState(initialAll);
  const [off, setOff] = useState(() => new Set(initialOff));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const categories = EMAIL_CATEGORIES.filter((c) => !("staffOnly" in c) || isStaff);

  const toggleAll = () => {
    const next = !all;
    setAll(next);
    setError(null);
    startTransition(async () => {
      const result = await setEmailsEnabledAction(next);
      if (result.error) {
        setAll(!next);
        setError(result.error);
      }
    });
  };

  const toggleCategory = (id: string) => {
    const enable = off.has(id);
    const update = (on: boolean) =>
      setOff((prev) => {
        const copy = new Set(prev);
        if (on) copy.delete(id);
        else copy.add(id);
        return copy;
      });
    update(enable);
    setError(null);
    startTransition(async () => {
      const result = await setEmailCategoryAction(id, enable);
      if (result.error) {
        update(!enable);
        setError(result.error);
      }
    });
  };

  return (
    <div className={styles.emailSettings}>
      <div className={styles.switchRow}>
        <Switch on={all} label="Recevoir des e-mails" disabled={pending} onToggle={toggleAll} />
        <span className={styles.switchLabel}>{all ? "E-mails activés" : "Aucun e-mail"}</span>
      </div>
      {all && (
        <ul className={styles.emailCategories}>
          {categories.map((c) => (
            <li key={c.id} className={styles.emailCategory}>
              <span className={styles.emailCategoryText}>
                <span className={styles.emailCategoryLabel}>{c.label}</span>
                <span className={styles.emailCategoryDesc}>{c.desc}</span>
              </span>
              <Switch on={!off.has(c.id)} label={c.label} disabled={pending} onToggle={() => toggleCategory(c.id)} />
            </li>
          ))}
        </ul>
      )}
      {error && <span className={styles.switchError}>{error}</span>}
    </div>
  );
}
