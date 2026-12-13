import { sendAccountEmail, sendAccountEmailNow, type AccountEmail } from "./deliver";
import { RESET_LINK_MINUTES } from "@/lib/auth/password-reset";

// The account emails, in one place.

export function sendWelcomeEmail(to: string, name: string) {
  send(to, {
    subject: `Bienvenue sur ZorAnim, ${name}`,
    kicker: "Bienvenue",
    title: `Bienvenue sur ZorAnim, ${name} !`,
    lead: [
      "Ton compte est prêt. ZorAnim, c'est la plateforme des animations des Zorins : des films et des séries d'animation 2D et 3D, créés par la communauté, gratuits et sans pub.",
      "Avec ton compte, tu peux garder tes contenus dans Ma liste, reprendre là où tu t'étais arrêté, noter et commenter, suivre tes artistes et studios préférés, et cliquer sur « Me prévenir » pour ne rater aucune sortie.",
      "Tu crées toi aussi ? Deviens artiste ou crée ton studio pour proposer tes films et tes séries.",
    ],
    cta: { label: "Découvrir le catalogue", link: "/catalogue" },
  });
}

export async function sendPasswordResetEmail(to: string, name: string, token: string): Promise<boolean> {
  return sendAccountEmailNow(to, passwordResetEmail(name, token));
}

export function passwordResetEmail(name: string, token: string): AccountEmail {
  return {
    subject: "Réinitialise ton mot de passe ZorAnim",
    kicker: "Mot de passe",
    title: "Réinitialise ton mot de passe",
    lead: [
      `Bonjour ${name}, tu as demandé à changer le mot de passe de ton compte ZorAnim.`,
      `Ce lien ne fonctionne qu'une fois, pendant ${RESET_LINK_MINUTES} minutes. Si tu n'es pas à l'origine de cette demande, ignore cet e-mail : ton mot de passe ne change pas.`,
    ],
    cta: { label: "Choisir un nouveau mot de passe", link: `/reinitialiser-mot-de-passe?jeton=${encodeURIComponent(token)}` },
  };
}

export function sendPasswordChangedEmail(to: string, name: string) {
  send(to, {
    subject: "Ton mot de passe a été modifié",
    kicker: "Sécurité",
    title: "Ton mot de passe a été modifié",
    lead: [
      `Bonjour ${name}, le mot de passe de ton compte ZorAnim vient d'être changé.`,
      "Si c'est bien toi, tout est en ordre. Sinon, choisis tout de suite un nouveau mot de passe avec « Mot de passe oublié », puis écris-nous.",
    ],
    cta: { label: "Mot de passe oublié", link: "/mot-de-passe-oublie" },
  });
}

export function sendPasswordResetByStaffEmail(to: string, name: string) {
  send(to, {
    subject: "Ton mot de passe a été réinitialisé",
    kicker: "Sécurité",
    title: "Ton mot de passe a été réinitialisé",
    lead: [
      `Bonjour ${name}, l'équipe ZorAnim a réinitialisé le mot de passe de ton compte, et tu as été déconnecté partout.`,
      "L'équipe te transmet un mot de passe temporaire. Tu peux aussi en choisir un nouveau toi-même avec « Mot de passe oublié ».",
    ],
    cta: { label: "Choisir un nouveau mot de passe", link: "/mot-de-passe-oublie" },
  });
}

export function sendEmailChangedEmails(oldEmail: string, newEmail: string, name: string) {
  send(oldEmail, {
    subject: "L'adresse e-mail de ton compte a changé",
    kicker: "Sécurité",
    title: "Ton adresse e-mail a changé",
    lead: [
      `Bonjour ${name}, l'adresse de ton compte ZorAnim est maintenant ${newEmail}. Les prochains e-mails partiront à cette adresse.`,
      "Si tu n'es pas à l'origine de ce changement, écris-nous tout de suite.",
    ],
    cta: { label: "Contacter l'équipe", link: "/contact" },
  });
  send(newEmail, {
    subject: "Ta nouvelle adresse e-mail est enregistrée",
    kicker: "Compte",
    title: "Nouvelle adresse enregistrée",
    lead: `Bonjour ${name}, c'est désormais à cette adresse que tu te connectes à ZorAnim et que tu reçois nos e-mails.`,
    cta: { label: "Ouvrir mon profil", link: "/profil?onglet=compte" },
  });
}

export function sendAccountDeletedEmail(to: string, name: string) {
  send(to, {
    subject: "Ton compte ZorAnim a été supprimé",
    kicker: "Compte",
    title: "Ton compte a été supprimé",
    lead: [
      `Au revoir ${name}. Ton compte ZorAnim a bien été supprimé, avec ta liste, ton historique et tes avis.`,
      "Tu peux revenir quand tu veux : il suffit de créer un nouveau compte.",
    ],
    cta: { label: "Revenir sur ZorAnim", link: "/" },
  });
}

export function sendBannedEmail(to: string, name: string, reason: string | null) {
  send(to, {
    subject: "Ton compte ZorAnim est suspendu",
    kicker: "Compte",
    title: "Ton compte est suspendu",
    lead: [
      `Bonjour ${name}, l'équipe a suspendu ton compte ZorAnim : tu ne peux plus l'utiliser pour l'instant.`,
      "Si tu penses que c'est une erreur, connecte-toi : tu pourras demander un réexamen.",
    ],
    quote: reason ? { label: "Motif", text: reason } : null,
    cta: { label: "Demander un réexamen", link: "/connexion" },
  });
}

export function sendUnbannedEmail(to: string, name: string) {
  send(to, {
    subject: "Ton compte ZorAnim est réactivé",
    kicker: "Compte",
    title: "Ton compte est réactivé",
    lead: `Bonne nouvelle ${name} : ton compte ZorAnim est de nouveau actif. Content de te revoir.`,
    cta: { label: "Revenir sur ZorAnim", link: "/" },
  });
}

export function sendAppealRefusedEmail(to: string, name: string) {
  send(to, {
    subject: "Réponse à ta demande de réexamen",
    kicker: "Compte",
    title: "Ta demande de réexamen",
    lead: `Bonjour ${name}, l'équipe a examiné ta demande avec attention : la suspension de ton compte est maintenue.`,
  });
}

// Every account email, with sample values (scripts/test-email.ts).
// Receipt for a message sent through the contact form.
export function sendContactReceivedEmail(to: string, name: string, subject: string, message: string) {
  send(to, {
    subject: `On a bien reçu ton message : ${subject}`,
    kicker: "Contact",
    title: "Message bien reçu",
    lead: [
      `Bonjour ${name}, ton message « ${subject} » est bien arrivé chez l'équipe ZorAnim.`,
      "On te répond dès que possible : tu recevras une notification sur le site et un e-mail.",
    ],
    quote: { label: "Ton message", text: message },
    cta: { label: "Voir le site", link: "/" },
  });
}

export function accountEmailSamples(name: string): { id: string; email: AccountEmail }[] {
  const samples: { id: string; email: AccountEmail }[] = [];
  const capture = (id: string, send: () => void) => {
    let n = 0;
    capturing = (email) => samples.push({ id: n++ ? `${id}-${n}` : id, email });
    send();
    capturing = null;
  };
  capture("bienvenue", () => sendWelcomeEmail("", name));
  capture("mot-de-passe-modifie", () => sendPasswordChangedEmail("", name));
  capture("mot-de-passe-reinitialise-equipe", () => sendPasswordResetByStaffEmail("", name));
  capture("adresse-modifiee", () => sendEmailChangedEmails("", "nouvelle@adresse.fr", name));
  capture("compte-supprime", () => sendAccountDeletedEmail("", name));
  capture("compte-suspendu", () => sendBannedEmail("", name, "Commentaires insultants répétés."));
  capture("compte-reactive", () => sendUnbannedEmail("", name));
  capture("reexamen-refuse", () => sendAppealRefusedEmail("", name));
  capture("contact-recu", () =>
    sendContactReceivedEmail("", name, "Signaler un bug", "Bonjour, la vidéo de l'épisode 2 ne se lance pas sur mon téléphone."),
  );
  return samples;
}

// While samples are taken, emails are handed over instead of sent.
let capturing: ((email: AccountEmail) => void) | null = null;
function send(to: string, email: AccountEmail) {
  if (capturing) capturing(email);
  else sendAccountEmail(to, email);
}
