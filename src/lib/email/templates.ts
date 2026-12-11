import { SITE_URL } from "@/lib/seo";

// Emails are built with tables and inline styles: the only layout every mail
// app (Gmail, Outlook, Apple Mail...) renders the same way.

const RED = "#ff1a25";
const BG = "#0b0b0b";
const CARD = "#161616";
const TEXT = "#f2f2f2";
const MUTED = "#a3a3a3";
const FAINT = "#6b6b6b";
const FONT = "'Montserrat', 'Helvetica Neue', Helvetica, Arial, sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// The logo travels inside the email (attached, shown with "cid:"), so it
// shows even where the site can't be reached (local tests) and in apps that
// block remote images by default.
export const LOGO_CID = "zoranim-logo";

// Posters may be WebP, which Outlook can't show: Cloudinary hands out a JPEG
// at the email's width instead.
function emailImage(url: string): string {
  const match = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/.exec(url);
  return match ? `${match[1]}f_jpg,q_auto,w_1120,c_limit/${match[2]}` : url;
}

const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `${SITE_URL}${url.startsWith("/") ? "" : "/"}${url}`);

// A red button that holds in every mail app (the table cell carries the
// colour where the link's own background is dropped).
function button(label: string, href: string): string {
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
    <tr>
      <td align="center" bgcolor="${RED}" style="border-radius:999px;background:${RED};">
        <a href="${escapeHtml(href)}" target="_blank"
           style="display:inline-block;padding:15px 34px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">
          ${escapeHtml(label)}
        </a>
      </td>
    </tr>
  </table>`;
}

// The frame shared by every email: logo, card, footer.
export function layout({
  preheader,
  card,
  footer,
}: {
  // Line shown after the subject in the inbox list.
  preheader: string;
  card: string;
  footer: string;
}): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>ZorAnim</title>
</head>
<body style="margin:0;padding:0;background:${BG};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BG};">${escapeHtml(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BG}" style="background:${BG};">
    <tr>
      <td align="center" style="padding:32px 16px 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td align="center" style="padding:0 0 24px;">
              <a href="${SITE_URL}" target="_blank" style="text-decoration:none;">
                <img src="cid:${LOGO_CID}" width="150" height="40" alt="ZorAnim"
                     style="display:block;border:0;width:150px;height:40px;">
              </a>
            </td>
          </tr>
          <tr>
            <td bgcolor="${CARD}" style="background:${CARD};border-radius:16px;overflow:hidden;border:1px solid #262626;">
              ${card}
            </td>
          </tr>
          <tr>
            <td style="padding:24px 12px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${FAINT};text-align:center;">
              ${footer}
              <p style="margin:14px 0 0;color:${FAINT};">ZorAnim · Créer. Rêver. Partager.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Who the email is for, said at the bottom.
export type EmailFooter =
  // A site notification: why, and how to stop them.
  | { kind: "notification"; reason: string; unsubscribeUrl: string }
  // Account and security: always sent.
  | { kind: "account" }
  // Staff alerts.
  // Staff alerts. No unsubscribeUrl: the team mailbox (TEAM_EMAIL).
  | { kind: "staff"; unsubscribeUrl: string | null };

export type MessageEmailInput = {
  subject: string;
  // Small red line above the title.
  kicker: string;
  title: string;
  // Grey line under the title ("S1E4 · Par Studio X").
  meta?: string | null;
  // One or more paragraphs.
  lead: string | string[];
  // A message quoted as it was written (team reply, comment...).
  quote?: { label?: string; text: string } | null;
  // Wide picture at the top (a poster).
  image?: string | null;
  cta?: { label: string; link: string } | null;
  footer: EmailFooter;
};

const QUOTE_MAX = 700;
const SYNOPSIS_MAX = 220;

const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max).trimEnd()}…` : value);
const withBreaks = (value: string) => escapeHtml(value).replace(/\r?\n/g, "<br>");
const SETTINGS_URL = () => `${SITE_URL}/profil?onglet=compte`;

// Every email: a card with an optional picture, a title, a few lines, maybe
// a quoted message, and a button.
export function messageEmail(input: MessageEmailInput): { subject: string; html: string; text: string } {
  const paragraphs = Array.isArray(input.lead) ? input.lead : [input.lead];
  const link = input.cta ? absolute(input.cta.link) : null;
  const quote = input.quote ? { ...input.quote, text: clip(input.quote.text.trim(), QUOTE_MAX) } : null;

  const picture = input.image
    ? `
    <${link ? `a href="${escapeHtml(link)}" target="_blank" style="text-decoration:none;display:block;"` : "div"}>
      <img src="${escapeHtml(emailImage(absolute(input.image)))}" width="560" alt=""
           style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:16px 16px 0 0;">
    </${link ? "a" : "div"}>`
    : "";

  const card = `
    ${picture}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding:${input.image ? "28px" : "34px"} 32px 34px;font-family:${FONT};">
          <p style="margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${RED};">
            ${escapeHtml(input.kicker)}
          </p>
          <h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:800;color:${TEXT};">${escapeHtml(input.title)}</h1>
          ${input.meta ? `<p style="margin:8px 0 0;font-size:14px;color:${MUTED};">${escapeHtml(input.meta)}</p>` : ""}
          ${paragraphs
            .map((p) => `<p style="margin:18px 0 0;font-size:15px;line-height:1.65;color:${TEXT};">${withBreaks(p)}</p>`)
            .join("")}
          ${
            quote
              ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;">
                  <tr>
                    <td style="padding:14px 16px;border-left:3px solid ${RED};background:#1f1f1f;border-radius:0 10px 10px 0;font-family:${FONT};">
                      ${quote.label ? `<p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${MUTED};">${escapeHtml(quote.label)}</p>` : ""}
                      <p style="margin:0;font-size:14px;line-height:1.6;color:${TEXT};">${withBreaks(quote.text)}</p>
                    </td>
                  </tr>
                </table>`
              : ""
          }
          ${
            link
              ? `<div style="height:28px;line-height:28px;">&nbsp;</div>
          ${button(input.cta!.label, link)}
          <p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:${FAINT};text-align:center;">
            Le bouton ne marche pas ? Copie ce lien :<br>
            <a href="${escapeHtml(link)}" target="_blank" style="color:${MUTED};word-break:break-all;">${escapeHtml(link)}</a>
          </p>`
              : ""
          }
        </td>
      </tr>
    </table>`;

  const linkStyle = `color:${MUTED};text-decoration:underline;`;
  const f = input.footer;
  const footerText =
    f.kind === "account"
      ? "Cet e-mail concerne ton compte ZorAnim : il t'est envoyé même si tu as coupé les autres e-mails."
      : f.kind === "staff"
        ? f.unsubscribeUrl
          ? "Tu reçois cette alerte parce que tu fais partie de l'équipe ZorAnim."
          : "Alerte envoyée à la boîte de l'équipe ZorAnim."
        : f.reason;
  const footerLinks =
    f.kind === "account" || !f.unsubscribeUrl
      ? []
      : [
          { label: "Gérer mes e-mails", url: SETTINGS_URL() },
          { label: "Ne plus recevoir d'e-mails", url: f.unsubscribeUrl },
        ];
  const footer = `
    <p style="margin:0;">${escapeHtml(footerText)}</p>
    ${
      footerLinks.length
        ? `<p style="margin:8px 0 0;">${footerLinks
            .map((l) => `<a href="${escapeHtml(l.url)}" target="_blank" style="${linkStyle}">${escapeHtml(l.label)}</a>`)
            .join(` <span style="color:${FAINT};">·</span> `)}</p>`
        : ""
    }`;

  const text = [
    input.kicker,
    "",
    input.title,
    ...(input.meta ? [input.meta] : []),
    "",
    ...paragraphs.flatMap((p) => [p, ""]),
    ...(quote ? [`${quote.label ? `${quote.label} :\n` : ""}« ${quote.text} »`, ""] : []),
    ...(input.cta && link ? [`${input.cta.label} : ${link}`, ""] : []),
    "—",
    footerText,
    ...footerLinks.map((l) => `${l.label} : ${l.url}`),
  ].join("\n");

  return { subject: input.subject, html: layout({ preheader: paragraphs[0], card, footer }), text };
}

export type ReminderEmailInput = {
  kind: "premiere" | "episode" | "release";
  // Series title, else film title.
  title: string;
  // "S1E4 · Le réveil" for an episode.
  episode: string | null;
  creator: string;
  poster: string;
  synopsis: string | null;
  link: string;
  unsubscribeUrl: string;
};

export function reminderEmail(input: ReminderEmailInput): { subject: string; html: string; text: string } {
  const { kind, title, episode, creator } = input;
  const copy = {
    premiere: {
      subject: `« ${title} » : l'avant-première commence`,
      kicker: "Avant-première en direct",
      lead: `C'est maintenant : l'avant-première de « ${title} » vient de commencer. Tout le monde regarde en même temps, alors rejoins le direct pour ne rien rater.`,
      cta: "Rejoindre le direct",
    },
    episode: {
      subject: `Nouvel épisode de « ${title} »`,
      kicker: "Nouvel épisode",
      lead: `Tu nous avais demandé de te prévenir : un nouvel épisode de « ${title} » vient de sortir sur ZorAnim.`,
      cta: "Regarder l'épisode",
    },
    release: {
      subject: `« ${title} » est disponible`,
      kicker: "C'est sorti",
      lead: `Tu nous avais demandé de te prévenir : « ${title} » est disponible sur ZorAnim. À regarder quand tu veux, gratuitement.`,
      cta: "Regarder maintenant",
    },
  }[kind];
  return messageEmail({
    subject: copy.subject,
    kicker: copy.kicker,
    title,
    meta: `${episode ? `${episode} · ` : ""}Par ${creator}`,
    lead: copy.lead,
    quote: input.synopsis ? { text: clip(input.synopsis, SYNOPSIS_MAX) } : null,
    image: input.poster,
    cta: { label: copy.cta, link: input.link },
    footer: {
      kind: "notification",
      reason: `Tu reçois cet e-mail parce que tu as cliqué sur « Me prévenir » pour « ${title} ». Ce rappel n'est envoyé qu'une fois.`,
      unsubscribeUrl: input.unsubscribeUrl,
    },
  });
}
