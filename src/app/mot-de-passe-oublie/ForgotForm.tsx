"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "../inscription/auth.module.css";

export default function ForgotForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue.");
        return;
      }
      setSent(true);
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Mot de passe oublié</h1>
        {sent ? (
          <>
            <p className={styles.subtitle}>
              Si un compte existe avec l&apos;adresse <strong>{email}</strong>, un e-mail vient de partir avec un lien pour
              choisir un nouveau mot de passe. Il est valable une heure.
            </p>
            <p className={styles.subtitle}>Pense à regarder dans tes indésirables.</p>
            <p className={styles.switch}>
              <Link href="/connexion">Retour à la connexion</Link>
            </p>
          </>
        ) : (
          <>
            <p className={styles.subtitle}>
              Donne l&apos;adresse de ton compte : on t&apos;envoie un lien pour choisir un nouveau mot de passe.
            </p>
            <form className={styles.form} onSubmit={handleSubmit}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Email</span>
                <input
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={styles.input}
                  placeholder="ton@email.com"
                />
              </label>
              {error && <p className={styles.error}>{error}</p>}
              <button type="submit" className={styles.cta} disabled={loading}>
                {loading ? "Envoi..." : "Recevoir le lien"}
              </button>
            </form>
            <p className={styles.switch}>
              Tu t&apos;en souviens ? <Link href="/connexion">Se connecter</Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
