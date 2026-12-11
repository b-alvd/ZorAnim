import Link from "next/link";
import { PRIVATE_PAGE, fullTitle } from "@/lib/seo";
import { checkUnsubscribe } from "@/lib/email/unsubscribe";
import UnsubscribeCard from "./UnsubscribeCard";
import styles from "./desabonnement.module.css";

export const metadata = { ...PRIVATE_PAGE, title: fullTitle("E-mails") };

// Opened from "Ne plus recevoir d'e-mails" at the bottom of an email. Asks
// before changing anything: mail filters open links to scan them.
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ u?: string; s?: string }> }) {
  const { u = "", s = "" } = await searchParams;
  const valid = checkUnsubscribe(u, s);
  return (
    <main className={styles.page}>
      {valid ? (
        <UnsubscribeCard userId={u} sig={s} />
      ) : (
        <div className={styles.card}>
          <h1 className={styles.title}>Ce lien n&apos;est pas valide.</h1>
          <p className={styles.text}>
            Il est peut-être incomplet. Tu peux choisir les e-mails que tu reçois depuis ton profil, dans l&apos;onglet
            Compte.
          </p>
          <div className={styles.actions}>
            <Link href="/profil?onglet=compte" className={styles.primary}>
              Ouvrir mon profil
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
