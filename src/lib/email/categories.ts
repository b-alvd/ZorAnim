// Kinds of emails a member can turn off one by one (profile, Compte tab).
// Account emails (password, address, suspension...) always go.
export const EMAIL_CATEGORIES = [
  {
    id: "sorties",
    label: "Sorties et créateurs suivis",
    desc: "Ce que tu attends avec « Me prévenir », et les nouveautés des artistes et studios que tu suis.",
  },
  {
    id: "demandes",
    label: "Mes propositions et messages",
    desc: "Les réponses de l'équipe à tes propositions, à ta demande d'artiste et à tes messages.",
  },
  {
    id: "studios",
    label: "Studios",
    desc: "Les invitations, les demandes pour rejoindre ton studio et leurs réponses.",
  },
  {
    id: "commentaires",
    label: "Commentaires",
    desc: "Les réponses à tes commentaires, et les commentaires laissés sur tes contenus.",
  },
  {
    id: "equipe",
    label: "Alertes de l'équipe",
    desc: "Les nouvelles propositions, demandes, messages et demandes de réexamen à traiter.",
    staffOnly: true,
  },
] as const;

export type EmailCategory = (typeof EMAIL_CATEGORIES)[number]["id"];

// The category of a site notification, by its type.
export function categoryOfNotification(type: string): EmailCategory {
  if (type === "reminder" || type === "followed_content") return "sorties";
  if (type.startsWith("studio_")) return "studios";
  if (type === "comment_reply" || type === "new_comment") return "commentaires";
  return "demandes";
}

export function isEmailCategory(value: string): value is EmailCategory {
  return EMAIL_CATEGORIES.some((c) => c.id === value);
}
