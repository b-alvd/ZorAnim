import { after } from "next/server";
import { addNotifications, claimDueReminders, type DueReminder } from "@/db/queries";
import { formatEpisodeTag, episodeName } from "@/lib/series";
import { emailLog, mailConfigured, sendMail } from "@/lib/email/mailer";
import { reminderEmail } from "@/lib/email/templates";
import { oneClickUnsubscribeUrl, unsubscribeUrl } from "@/lib/email/unsubscribe";
import { membersAccepting } from "@/lib/email/deliver";

// "Me prévenir": once what a member waits for is out (premiere going live,
// release, new episode), a site notification and, unless they turned them
// off, an email. Runs from the cron route and, a little after visits, from
// the pages themselves (see processRemindersSoon), so it doesn't wait for
// the next cron run.

function notificationFor(r: DueReminder): { message: string; link: string } {
  const f = r.film;
  const title = f.seriesTitle ?? f.title;
  const link = `/watch/${f.id}`;
  if (r.kind === "premiere") return { message: `L'avant-première de « ${title} » commence : rejoins le direct !`, link };
  if (r.kind === "episode")
    return { message: `Nouvel épisode de « ${title} » : ${formatEpisodeTag(f)} · ${episodeName(f.title, title)}.`, link };
  return { message: `« ${title} » est sorti : tu peux le regarder maintenant.`, link };
}

export async function processDueReminders(): Promise<{ notified: number; emailed: number; failed: number }> {
  const due = await claimDueReminders();
  if (due.length === 0) return { notified: 0, emailed: 0, failed: 0 };

  emailLog(`[reminders] ${due.length} rappel(s) dû(s) : ${due.map((r) => `${r.kind} « ${r.film.seriesTitle ?? r.film.title} »`).join(", ")}`);
  await addNotifications(due.map((r) => ({ userId: r.userId, type: "reminder", ...notificationFor(r) })));

  let emailed = 0;
  let failed = 0;
  if (!mailConfigured()) emailLog("[reminders] e-mails non envoyés : SMTP non configuré", true);
  else {
    // "Sorties" emails off, or every email off: the site notification only.
    const accepting = await membersAccepting(
      due.map((r) => r.userId),
      "sorties",
    );
    for (const r of due) {
      if (!accepting.has(r.userId)) {
        emailLog("[reminders] e-mail non envoyé : le membre a coupé ces e-mails");
        continue;
      }
      const f = r.film;
      const title = f.seriesTitle ?? f.title;
      const unsubscribe = unsubscribeUrl(r.userId);
      const mail = reminderEmail({
        kind: r.kind,
        title,
        episode: f.seriesTitle ? `${formatEpisodeTag(f)} · ${episodeName(f.title, f.seriesTitle)}` : null,
        creator: f.artistName,
        poster: f.poster,
        synopsis: f.seriesSynopsis ?? f.synopsis,
        link: notificationFor(r).link,
        unsubscribeUrl: unsubscribe,
      });
      try {
        await sendMail({ to: r.email, ...mail, unsubscribeUrl: oneClickUnsubscribeUrl(r.userId) ?? undefined });
        emailed++;
      } catch (err) {
        failed++;
        emailLog(`[reminders] e-mail non envoyé : ${err instanceof Error ? err.message : String(err)}`, true);
      }
    }
  }
  return { notified: due.length, emailed, failed };
}

// At most one check a minute per server instance.
const CHECK_EVERY_MS = 60_000;
let lastCheck = 0;

// Called by pages: checks for due reminders once the page is sent.
export function processRemindersSoon() {
  const now = Date.now();
  if (now - lastCheck < CHECK_EVERY_MS) return;
  lastCheck = now;
  after(() =>
    processDueReminders().catch((err) => emailLog(`[reminders] ERREUR ${err instanceof Error ? err.stack : String(err)}`, true))
  );
}
