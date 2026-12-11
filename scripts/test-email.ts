import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { getFilm, setContentReminder } from "@/db/queries";
import { isReleased, formatEpisodeTag, episodeName } from "@/lib/series";
import { emailLogo, mailConfigured, MAIL_ENV_VARS, sendMail } from "@/lib/email/mailer";
import { LOGO_CID, reminderEmail } from "@/lib/email/templates";
import { unsubscribeUrl } from "@/lib/email/unsubscribe";
import { processDueReminders } from "@/lib/reminders";
import { accountEmailSamples, passwordResetEmail } from "@/lib/email/account";
import { messageEmail } from "@/lib/email/templates";
import { notificationEmail, staffEmail, type NotificationEmail, type StaffAlert } from "@/lib/email/deliver";

// Tests the emails, on the dev database (.env.local).
//
// 1. See every email (reminders, notifications, account, team alerts):
//      npx tsx --env-file=.env.local scripts/test-email.ts
//    Without SMTP: saves them as .html files and prints where (open them in
//    a browser). With SMTP: also sends them to --to.
//      npx tsx --env-file=.env.local scripts/test-email.ts --to you@gmail.com
//
// 2. The whole chain, as on the site: sets a "Me prévenir" for that member
//    on a series already out, as if it was set before its release, then runs
//    the sending (site notification + email to the member's address).
//      npx tsx --env-file=.env.local scripts/test-email.ts --flow member@email.com

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

async function sampleFilm() {
  const rows = (await db.all(sql`SELECT id FROM films WHERE episode_kind != 'announcement' ORDER BY series_title IS NULL, created_at DESC`)) as {
    id: string;
  }[];
  for (const { id } of rows) {
    const f = await getFilm(id);
    if (f && isReleased(f)) return f;
  }
  throw new Error("Aucun contenu sorti dans la base pour servir d'exemple.");
}

type Mail = { subject: string; html: string; text: string };

const NOTIFICATIONS = (posterOf: string, filmId: string): NotificationEmail[] => [
  { userId: "test", type: "film_submission_accepted", message: "« Nebulor · Épisode 2 » a été accepté. Il est en ligne. L'équipe t'a laissé un message.", link: "/mon-espace", quote: "Super épisode, bravo pour l'animation des combats.", image: posterOf },
  { userId: "test", type: "film_submission_refused", message: "« Nebulor · Épisode 3 » n'a pas été accepté. L'équipe t'explique pourquoi dans ton Espace créateur.", link: "/mon-espace", quote: "Le son sature à plusieurs moments : corrige-le et propose-le à nouveau.", image: posterOf },
  { userId: "test", type: "artist_submission_accepted", message: "Ta demande pour devenir artiste a été acceptée. Bienvenue !", link: "/profil" },
  { userId: "test", type: "message_reply", message: "L'équipe a répondu à ton message \"Problème de lecture\".", link: "/profil", quote: "Merci, c'est corrigé : recharge la page et ça devrait marcher." },
  { userId: "test", type: "studio_invite", message: "Zorins Studio t'invite à rejoindre son équipe.", link: "/profil" },
  { userId: "test", type: "comment_reply", message: "Léa a répondu à ton commentaire.", link: `/watch/${filmId}`, quote: "Complètement d'accord, la fin est incroyable." },
  { userId: "test", type: "new_comment", message: "Léa a commenté \"Nebulor\".", link: `/watch/${filmId}`, quote: "J'adore les couleurs, vivement la suite !", image: posterOf },
  { userId: "test", type: "followed_content", message: "Zorins Studio a publié « Nebulor · Épisode 2 ».", link: `/watch/${filmId}`, image: posterOf },
];

const STAFF: StaffAlert[] = [
  { subject: "Nouvelle proposition : « Nebulor »", title: "Nouvelle proposition : « Nebulor »", lead: "Zorins Studio propose « Épisode 4 » (série « Nebulor »).", quote: { label: "Synopsis", text: "Le vaisseau tombe en panne au pire moment." }, link: "/admin/demandes", cta: "Voir la proposition" },
  { subject: "Nouveau message : Problème de lecture", title: "Nouveau message", lead: "Léa a écrit à l'équipe (Problème de lecture).", quote: { label: "Son message", text: "La vidéo se coupe au bout de deux minutes." }, link: "/admin/messages", cta: "Répondre" },
];

async function previews(to: string | undefined) {
  const f = await sampleFilm();
  const dir = join(tmpdir(), "zoranim-emails");
  mkdirSync(dir, { recursive: true });
  const save = async (id: string, mail: Mail) => {
    const file = join(dir, `${id}.html`);
    // A browser can't read "cid:" images: the preview carries the logo itself.
    writeFileSync(file, mail.html.replace(`cid:${LOGO_CID}`, `data:image/png;base64,${emailLogo().toString("base64")}`));
    console.log(`Aperçu « ${mail.subject} » : ${file}`);
    if (to) {
      await sendMail({ to, ...mail });
      console.log(`  envoyé à ${to}`);
    }
  };
  for (const n of NOTIFICATIONS(f.poster, f.id)) await save(`notification-${n.type}`, notificationEmail(n, "test"));
  for (const [i, alert] of STAFF.entries()) await save(`equipe-${i + 1}`, staffEmail(alert, "test"));
  for (const { id, email } of accountEmailSamples("Léa")) await save(`compte-${id}`, messageEmail({ ...email, footer: { kind: "account" } }));
  await save("compte-mot-de-passe-oublie", messageEmail({ ...passwordResetEmail("Léa", "exemple"), footer: { kind: "account" } }));
  for (const kind of ["premiere", "episode", "release"] as const) {
    const mail = reminderEmail({
      kind,
      title: f.seriesTitle ?? f.title,
      episode: f.seriesTitle && kind !== "release" ? `${formatEpisodeTag(f)} · ${episodeName(f.title, f.seriesTitle)}` : null,
      creator: f.artistName,
      poster: f.poster,
      synopsis: f.seriesSynopsis ?? f.synopsis,
      link: `/watch/${f.id}`,
      unsubscribeUrl: unsubscribeUrl("test"),
    });
    await save(`rappel-${kind}`, mail);
  }
  console.log(`\nOuvre le dossier : ${dir}`);
}

async function flow(email: string) {
  const [user] = (await db.all(sql`SELECT id, name FROM users WHERE lower(email) = lower(${email})`)) as {
    id: string;
    name: string;
  }[];
  if (!user) throw new Error(`Aucun membre avec l'adresse ${email} dans cette base.`);
  const f = await sampleFilm();
  const key = f.seriesTitle ?? f.id;
  await setContentReminder(user.id, key, true);
  // As if it had been set before the content came out.
  await db.run(sql`UPDATE content_reminders SET created_at = '2000-01-01T00:00:00.000Z' WHERE user_id = ${user.id} AND project_key = ${key}`);
  console.log(`Rappel posé pour ${user.name} sur « ${key} ». Envoi…`);
  const result = await processDueReminders();
  console.log(`Notifications : ${result.notified}, e-mails envoyés : ${result.emailed}, échecs : ${result.failed}.`);
  if (!mailConfigured()) console.log("(SMTP non configuré : seule la notification sur le site a été créée.)");
  else console.log(`Regarde la boîte de ${email}, et la cloche des notifications sur le site.`);
}

async function main() {
  const to = arg("--to");
  const flowEmail = arg("--flow");
  if ((to || flowEmail) && !mailConfigured()) {
    console.log(`SMTP non configuré (il manque : ${MAIL_ENV_VARS.filter((n) => !process.env[n]).join(", ")}).`);
  }
  if (flowEmail) await flow(flowEmail);
  else await previews(mailConfigured() ? to : undefined);
  process.exit(0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
