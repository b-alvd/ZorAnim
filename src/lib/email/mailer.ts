import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { LOGO_CID } from "./templates";

// Emails go through any SMTP service (Brevo, Gmail, Resend...), set with:
//   SMTP_HOST, SMTP_PORT (587 by default), SMTP_USER, SMTP_PASS
//   MAIL_FROM, e.g. "ZorAnim <zoranim@example.com>"
// Without them, nothing is sent (the site notifications still are).
export const MAIL_ENV_VARS = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"] as const;

export function mailConfigured(): boolean {
  return MAIL_ENV_VARS.every((name) => !!process.env[name]);
}

// The connection is rebuilt when the settings change (an app password
// fixed in .env.local while the dev server runs), never kept with old ones.
let transporter: { key: string; t: Transporter } | null = null;

function transport(): Transporter {
  const port = Number(process.env.SMTP_PORT) || 587;
  const key = [process.env.SMTP_HOST, port, process.env.SMTP_USER, process.env.SMTP_PASS].join("|");
  if (transporter?.key !== key) {
    transporter = {
      key,
      t: nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      }),
    };
  }
  return transporter.t;
}

// Every send, in the server logs (Vercel: Logs tab). In development, also
// in %TEMP%/zoranim-emails/envois.log, easier to read than the terminal.
// The address in full on your own machine. In the Vercel logs, partly
// hidden (members' addresses): "ba•••@gmail.com".
function shownAddress(to: string): string {
  if (process.env.NODE_ENV !== "production") return to;
  const [name, domain] = to.split("@");
  return `${name.slice(0, 2)}•••@${domain ?? "?"}`;
}

function logSend(subject: string, to: string, error?: unknown) {
  const line = error
    ? `[email] ÉCHEC « ${subject} » vers ${shownAddress(to)} : ${error instanceof Error ? error.message : String(error)}`
    : `[email] envoyé « ${subject} » vers ${shownAddress(to)}`;
  emailLog(line, !!error);
}

export function emailLog(line: string, isError = false) {
  if (isError) console.error(line);
  else console.info(line);
  if (process.env.NODE_ENV === "production") return;
  try {
    const dir = join(tmpdir(), "zoranim-emails");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "envois.log");
    // With a BOM, so Windows tools show the accents right.
    if (!existsSync(file)) appendFileSync(file, "\uFEFF");
    appendFileSync(file, `${new Date().toISOString()} ${line}\n`);
  } catch {
    // Logging must never break a send.
  }
}

export type Mail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  // Address of the one-click unsubscribe (mail apps show a button for it).
  unsubscribeUrl?: string;
};

// The logo shown in every email (see LOGO_CID), read once. next.config
// ships this file with the server code.
let logo: Buffer | null = null;
export function emailLogo(): Buffer {
  logo ??= readFileSync(join(process.cwd(), "public", "logo-text.png"));
  return logo;
}

// Addresses that can't receive anything: reserved test domains (the test
// accounts of a dev database). Sending there only brings back a bounce.
const UNDELIVERABLE = /@(?:[^@]+\.)?(?:local|test|invalid|example|localhost)$|@example\.(?:com|net|org)$/i;

export async function sendMail(mail: Mail): Promise<void> {
  if (UNDELIVERABLE.test(mail.to.trim())) {
    emailLog(`[email] ignoré « ${mail.subject} » : adresse de test (${shownAddress(mail.to)})`);
    return;
  }
  if (!mailConfigured()) {
    logSend(mail.subject, mail.to, new Error("SMTP non configuré"));
    return;
  }
  try {
    await send(mail);
  } catch (err) {
    // A broken connection (idle, dropped by Gmail): once more, from scratch.
    transporter = null;
    try {
      await send(mail);
    } catch (retryErr) {
      logSend(mail.subject, mail.to, retryErr);
      throw retryErr;
    }
    void err;
  }
  logSend(mail.subject, mail.to);
}

async function send(mail: Mail) {
  await transport().sendMail({
    from: process.env.MAIL_FROM,
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    attachments: mail.html.includes(`cid:${LOGO_CID}`)
      ? [{ filename: "zoranim.png", content: emailLogo(), cid: LOGO_CID, contentType: "image/png" }]
      : [],
    headers: {
      // Gmail groups emails with the same subject into one conversation: a
      // new "L'équipe t'a répondu" would hide inside an old thread. A unique
      // id per email keeps each one apart.
      "X-Entity-Ref-ID": randomUUID(),
      ...(mail.unsubscribeUrl
        ? { "List-Unsubscribe": `<${mail.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
        : {}),
    },
  });
}
