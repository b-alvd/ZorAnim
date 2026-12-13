import { after } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { EMAIL_CATEGORIES, categoryOfNotification, type EmailCategory } from "./categories";
import { emailLog, mailConfigured, sendMail } from "./mailer";
import { messageEmail, type MessageEmailInput } from "./templates";
import { oneClickUnsubscribeUrl, unsubscribeUrl } from "./unsubscribe";

// Sending happens once the response is out, so nothing waits on the mail
// server; outside a request (scripts), right away. Never throws.
export function runAfterResponse(task: () => Promise<unknown>) {
  const run = () =>
    task().catch((err) => emailLog(`[email] ERREUR ${err instanceof Error ? err.stack : String(err)}`, true));
  try {
    after(run);
  } catch {
    void run();
  }
}

const missingTable = (e: unknown) => {
  const message = e instanceof Error ? `${e.message} ${e.cause instanceof Error ? e.cause.message : ""}` : String(e);
  return /no such table/i.test(message);
};

const inList = (ids: string[]) => sql.join(ids.map((id) => sql`${id}`), sql`, `);

type Recipient = {
  id: string;
  email: string;
  name: string;
  role: string;
  // Every email off, or only some kinds.
  allOff: boolean;
  off: Set<string>;
};

async function loadRecipients(userIds: string[]): Promise<Map<string, Recipient>> {
  const map = new Map<string, Recipient>();
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return map;
  const users = await db.all<{ id: string; email: string; name: string; role: string }>(
    sql`SELECT id, email, name, role FROM users WHERE banned = 0 AND id IN (${inList(ids)})`
  );
  for (const u of users) map.set(u.id, { ...u, allOff: false, off: new Set() });
  try {
    const rows = await db.all<{ user_id: string }>(
      sql`SELECT user_id FROM email_opt_outs WHERE user_id IN (${inList(ids)})`
    );
    for (const r of rows) map.get(r.user_id)!.allOff = true;
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  try {
    const rows = await db.all<{ user_id: string; category: string }>(
      sql`SELECT user_id, category FROM email_category_opt_outs WHERE user_id IN (${inList(ids)})`
    );
    for (const r of rows) map.get(r.user_id)?.off.add(r.category);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return map;
}

const wants = (r: Recipient | undefined, category: EmailCategory) => !!r && !r.allOff && !r.off.has(category);

// Who among these members accepts this kind of email.
export async function membersAccepting(userIds: string[], category: EmailCategory): Promise<Set<string>> {
  const recipients = await loadRecipients(userIds);
  return new Set([...recipients.values()].filter((r) => wants(r, category)).map((r) => r.id));
}

/* ---------- Preferences (profile) ---------- */

export async function getEmailPreferences(userId: string): Promise<{ all: boolean; off: string[] }> {
  const r = (await loadRecipients([userId])).get(userId);
  return { all: !r?.allOff, off: r ? [...r.off] : [] };
}

export async function setEmailCategoryOptOut(userId: string, category: EmailCategory, off: boolean): Promise<void> {
  try {
    if (off) {
      await db.run(
        sql`INSERT INTO email_category_opt_outs (user_id, category) VALUES (${userId}, ${category}) ON CONFLICT DO NOTHING`
      );
    } else {
      await db.run(sql`DELETE FROM email_category_opt_outs WHERE user_id = ${userId} AND category = ${category}`);
    }
  } catch (e) {
    if (missingTable(e)) throw new Error("Les réglages d'e-mails ne sont pas encore activés (migration 0054 à lancer).");
    throw e;
  }
}

/* ---------- Site notifications ---------- */

export type NotificationEmail = {
  userId: string;
  type: string;
  message: string;
  link: string | null;
  // The message itself (team reply, comment...), quoted in the email.
  quote?: string | null;
  // A poster, for news about a content.
  image?: string | null;
};

type Copy = { kicker: string; subject: string; cta: string; quoteLabel?: string };

function copyFor(n: NotificationEmail): Copy {
  switch (n.type) {
    case "film_submission_accepted":
      return { kicker: "Proposition acceptée", subject: "Ta proposition a été acceptée", cta: "Ouvrir mon espace créateur", quoteLabel: "Message de l'équipe" };
    case "film_submission_refused":
      return { kicker: "Réponse de l'équipe", subject: "Réponse à ta proposition", cta: "Voir la réponse", quoteLabel: "Message de l'équipe" };
    case "artist_submission_accepted":
      return { kicker: "Demande acceptée", subject: "Tu es maintenant artiste sur ZorAnim", cta: "Voir mon profil" };
    case "artist_submission_refused":
      return { kicker: "Réponse de l'équipe", subject: "Réponse à ta demande d'artiste", cta: "Voir mon profil" };
    case "message_reply":
      return { kicker: "Message", subject: "L'équipe t'a répondu", cta: "Voir mes messages", quoteLabel: "Réponse de l'équipe" };
    case "studio_invite":
      return { kicker: "Studio", subject: "Invitation à rejoindre un studio", cta: "Répondre à l'invitation" };
    case "studio_invite_response":
      return { kicker: "Studio", subject: "Réponse à ton invitation", cta: "Voir mon studio" };
    case "studio_join_request":
      return { kicker: "Studio", subject: "Demande pour rejoindre ton studio", cta: "Répondre à la demande" };
    case "studio_join_request_response":
      return { kicker: "Studio", subject: "Réponse à ta demande de studio", cta: "Voir mon profil" };
    case "studio_owner":
      return { kicker: "Studio", subject: "Changement de fondateur", cta: "Voir mon profil" };
    case "comment_reply":
      return { kicker: "Commentaires", subject: "Nouvelle réponse à ton commentaire", cta: "Voir la discussion", quoteLabel: "Sa réponse" };
    case "new_comment":
      return { kicker: "Commentaires", subject: "Nouveau commentaire sur ton contenu", cta: "Voir le commentaire", quoteLabel: "Son commentaire" };
    case "followed_content": {
      const subject = n.message.replace(/\.$/, "");
      return { kicker: "Nouveauté", subject, cta: n.link?.startsWith("/watch/") ? "Regarder" : "Voir sur ZorAnim" };
    }
    default:
      return { kicker: "Notification", subject: "Du nouveau sur ZorAnim", cta: "Voir sur ZorAnim" };
  }
}

const categoryLabel = (id: EmailCategory) => EMAIL_CATEGORIES.find((c) => c.id === id)?.label ?? id;

// The email for one site notification.
export function notificationEmail(n: NotificationEmail, recipientId: string) {
  const category = categoryOfNotification(n.type);
  const copy = copyFor(n);
  return messageEmail({
    subject: copy.subject,
    kicker: copy.kicker,
    title: copy.subject,
    // News from a followed creator: the title already says it all.
    lead:
      n.type === "followed_content"
        ? "Tu suis ce créateur sur ZorAnim : voici sa dernière nouveauté."
        : n.message,
    quote: n.quote ? { label: copy.quoteLabel, text: n.quote } : null,
    image: n.image ?? null,
    cta: n.link ? { label: copy.cta, link: n.link } : { label: "Ouvrir ZorAnim", link: "/" },
    footer: {
      kind: "notification",
      reason: `Tu reçois cet e-mail pour tes notifications « ${categoryLabel(category)} ».`,
      unsubscribeUrl: unsubscribeUrl(recipientId),
    },
  });
}

// The email that goes with each site notification, to those who accept
// this kind of email.
export function emailNotifications(items: NotificationEmail[]) {
  if (items.length === 0 || !mailConfigured()) return;
  runAfterResponse(async () => {
    const recipients = await loadRecipients(items.map((n) => n.userId));
    for (const n of items) {
      const r = recipients.get(n.userId);
      if (!r || !wants(r, categoryOfNotification(n.type))) {
        emailLog(
          `[email] « ${n.type} » non envoyé au compte ${n.userId} : ${r ? "il a coupé ces e-mails" : "compte introuvable ou suspendu"}`,
        );
        continue;
      }
      const mail = notificationEmail(n, r.id);
      try {
        await sendMail({ to: r.email, ...mail, unsubscribeUrl: oneClickUnsubscribeUrl(r.id) ?? undefined });
      } catch (err) {
        console.error("[email] notification", n.type, r.id, err);
      }
    }
  });
}

/* ---------- Staff alerts ---------- */

export type StaffAlert = {
  subject: string;
  title: string;
  lead: string | string[];
  quote?: { label?: string; text: string } | null;
  link: string;
  cta?: string;
};

export function staffEmail(alert: StaffAlert, recipientId: string | null) {
  return messageEmail({
    subject: `[Équipe] ${alert.subject}`,
    kicker: "À traiter",
    title: alert.title,
    lead: alert.lead,
    quote: alert.quote ?? null,
    cta: { label: alert.cta ?? "Ouvrir l'admin", link: alert.link },
    footer: { kind: "staff", unsubscribeUrl: recipientId ? unsubscribeUrl(recipientId) : null },
  });
}

// The team mailbox: TEAM_EMAIL, else the sending address (SMTP_USER).
function teamMailbox(): string | null {
  const address = (process.env.TEAM_EMAIL || process.env.SMTP_USER || "").trim();
  return address.includes("@") ? address : null;
}

// To the team mailbox, always, and to every admin who accepts "Alertes de
// l'équipe" (except who caused it).
export function alertStaff(alert: StaffAlert, exceptUserId?: string) {
  if (!mailConfigured()) return;
  runAfterResponse(async () => {
    const team = teamMailbox();
    if (team) {
      try {
        await sendMail({ to: team, ...staffEmail(alert, null) });
      } catch {
        // Already in the log (sendMail).
      }
    }
    const admins = await db.all<{ id: string }>(sql`SELECT id FROM users WHERE role = 'admin' AND banned = 0`);
    const recipients = await loadRecipients(admins.map((a) => a.id).filter((id) => id !== exceptUserId));
    for (const r of recipients.values()) {
      if (!wants(r, "equipe")) continue;
      if (team && r.email.toLowerCase() === team.toLowerCase()) continue;
      try {
        await sendMail({ to: r.email, ...staffEmail(alert, r.id) });
      } catch {
        // Already in the log (sendMail).
      }
    }
  });
}

/* ---------- Account ---------- */

export type AccountEmail = Omit<MessageEmailInput, "footer">;

// Account and security emails: always sent (when email is set up).
export function sendAccountEmail(to: string, email: AccountEmail) {
  if (!mailConfigured()) return;
  runAfterResponse(() => sendMail({ to, ...messageEmail({ ...email, footer: { kind: "account" } }) }));
}

// Same, waiting for the result (the password reset says if it failed).
export async function sendAccountEmailNow(to: string, email: AccountEmail): Promise<boolean> {
  if (!mailConfigured()) return false;
  await sendMail({ to, ...messageEmail({ ...email, footer: { kind: "account" } }) });
  return true;
}
