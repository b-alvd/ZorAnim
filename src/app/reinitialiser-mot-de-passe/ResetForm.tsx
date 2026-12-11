"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "@/components/PasswordField/PasswordField";
import PasswordChecklist from "@/components/PasswordChecklist/PasswordChecklist";
import styles from "../inscription/auth.module.css";

export default function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Nouveau mot de passe</h1>
        <p className={styles.subtitle}>Choisis ton nouveau mot de passe. Tu seras déconnecté de tes autres appareils.</p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Nouveau mot de passe</span>
            <PasswordField
              value={password}
              onChange={setPassword}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              minLength={8}
              className={styles.input}
              placeholder="Nouveau mot de passe"
            />
            {focused && <PasswordChecklist password={password} />}
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Confirmation</span>
            <PasswordField value={confirm} onChange={setConfirm} className={styles.input} placeholder="Une deuxième fois" />
          </label>
          {error && <p className={styles.error}>{error}</p>}
          <button type="submit" className={styles.cta} disabled={loading}>
            {loading ? "Enregistrement..." : "Enregistrer et me connecter"}
          </button>
        </form>
      </div>
    </main>
  );
}
