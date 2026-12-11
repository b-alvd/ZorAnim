import Link from "next/link";
import { PRIVATE_PAGE, fullTitle } from "@/lib/seo";
import { isPasswordResetValid } from "@/lib/auth/password-reset";
import ResetForm from "./ResetForm";
import styles from "../inscription/auth.module.css";

export const metadata = { ...PRIVATE_PAGE, title: fullTitle("Nouveau mot de passe") };

// Opened from the "Mot de passe oublié" email (?jeton=...).
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton = "" } = await searchParams;
  if (await isPasswordResetValid(jeton)) return <ResetForm token={jeton} />;
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Lien expiré</h1>
        <p className={styles.subtitle}>
          Ce lien n&apos;est plus valable : il a déjà servi, ou il date de plus d&apos;une heure. Demande-en un nouveau.
        </p>
        <Link href="/mot-de-passe-oublie" className={styles.cta}>
          Recevoir un nouveau lien
        </Link>
      </div>
    </main>
  );
}
