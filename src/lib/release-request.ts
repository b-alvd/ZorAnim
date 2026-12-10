// Release asked for by a creator in a submission, which the admin can keep
// or change before accepting it. Stored as JSON in
// film_submissions.release_request (migration 0044).

// "announcement": no video yet; the fiche (poster, synopsis, trailers) goes
// to "Bientôt sur ZorAnim" until the content itself is proposed.
export type ReleaseRequestMode = "now" | "scheduled" | "premiere" | "announcement";

export type ReleaseTrailer = { title: string; videoUrl: string };

export type ReleaseRequest = {
  mode: ReleaseRequestMode;
  // ISO dates. "scheduled": releaseAt. "premiere": premiereAt, and optionally
  // releaseAt (official release after the live premiere).
  releaseAt: string | null;
  premiereAt: string | null;
  // Message from the creator to the team.
  note: string | null;
  // Trailers of an announcement.
  trailers?: ReleaseTrailer[];
  // Announcement fiche (film id) this content comes to fill: on acceptance
  // the fiche itself becomes the film (same page, trailers, "Ma liste").
  replacesId?: string | null;
  // Set by the admin only.
  premiereBanner?: string | null;
  releaseBanner?: string | null;
  premiereAdUrl?: string | null;
  premiereAdDurationSeconds?: number | null;
};

export const RELEASE_NOW: ReleaseRequest = { mode: "now", releaseAt: null, premiereAt: null, note: null };

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// Reads a stored or submitted value; anything invalid falls back to "now".
export function parseReleaseRequest(raw: unknown): ReleaseRequest {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return RELEASE_NOW;
    }
  }
  if (!value || typeof value !== "object") return RELEASE_NOW;
  const v = value as Record<string, unknown>;
  const mode: ReleaseRequestMode =
    v.mode === "scheduled" || v.mode === "premiere" || v.mode === "announcement" ? v.mode : "now";
  const trailers = Array.isArray(v.trailers)
    ? v.trailers
        .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
        .map((t) => ({ title: textOrNull(t.title) ?? "Bande-annonce", videoUrl: textOrNull(t.videoUrl) ?? "" }))
        .filter((t) => t.videoUrl)
    : [];
  const duration = Number(v.premiereAdDurationSeconds);
  return {
    mode,
    releaseAt: mode === "scheduled" || mode === "premiere" ? isoOrNull(v.releaseAt) : null,
    premiereAt: mode === "premiere" ? isoOrNull(v.premiereAt) : null,
    note: textOrNull(v.note),
    trailers: mode === "announcement" ? trailers : [],
    replacesId: mode === "announcement" ? null : textOrNull(v.replacesId),
    premiereBanner: mode === "premiere" ? textOrNull(v.premiereBanner) : null,
    releaseBanner: mode === "premiere" ? textOrNull(v.releaseBanner) : null,
    premiereAdUrl: mode === "premiere" ? textOrNull(v.premiereAdUrl) : null,
    premiereAdDurationSeconds:
      mode === "premiere" && Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
  };
}

// Error message when the dates don't fit the chosen mode, null when fine.
// Longest "Message pour l'équipe" accepted with a proposal.
export const NOTE_MAX_LENGTH = 1000;

export function noteProblem(note: string | null | undefined): string | null {
  return (note ?? "").trim().length > NOTE_MAX_LENGTH
    ? `Le message pour l'équipe est trop long (${NOTE_MAX_LENGTH} caractères maximum).`
    : null;
}

export function validateReleaseRequest(r: ReleaseRequest, now: number): string | null {
  if (r.mode === "scheduled") {
    if (!r.releaseAt) return "Choisis la date de sortie.";
    if (new Date(r.releaseAt).getTime() <= now) return "La date de sortie doit être dans le futur.";
  }
  if (r.mode === "premiere") {
    if (!r.premiereAt) return "Choisis la date de l'avant-première.";
    if (new Date(r.premiereAt).getTime() <= now) return "L'avant-première doit être dans le futur.";
    if (r.releaseAt && new Date(r.releaseAt).getTime() <= new Date(r.premiereAt).getTime()) {
      return "La sortie officielle doit venir après l'avant-première.";
    }
  }
  return null;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  return `${day} à ${time}`;
}

// Short French description, e.g. "Avant-première le samedi 12 décembre à 20:00".
export function describeReleaseRequest(r: ReleaseRequest): string {
  if (r.mode === "scheduled" && r.releaseAt) return `Sortie le ${formatDate(r.releaseAt)}`;
  if (r.mode === "premiere" && r.premiereAt) {
    const premiere = `Avant-première le ${formatDate(r.premiereAt)}`;
    return r.releaseAt ? `${premiere}, sortie le ${formatDate(r.releaseAt)}` : premiere;
  }
  if (r.mode === "announcement") {
    const count = r.trailers?.length ?? 0;
    return count > 0 ? `Annonce avec ${count} bande${count > 1 ? "s" : ""}-annonce${count > 1 ? "s" : ""}` : "Annonce";
  }
  return "Dès l'acceptation";
}

// The team's message to the creator when answering a proposal.
export const REVIEW_MESSAGE_MAX_LENGTH = 1000;

export function reviewMessageProblem(message: string | null | undefined): string | null {
  return (message ?? "").trim().length > REVIEW_MESSAGE_MAX_LENGTH
    ? `Le message est trop long (${REVIEW_MESSAGE_MAX_LENGTH} caractères maximum).`
    : null;
}

// ----- Detailed credits of a project -----

// One person and everything they did on the project.
export type ProjectCredit = { name: string; artistId: string | null; roles: string[] };

export const CREDIT_ROLES = [
  "Réalisation",
  "Scénario",
  "Storyboard",
  "Dessin",
  "Character design",
  "Animation",
  "Décors",
  "Couleur",
  "Compositing",
  "Montage",
  "Musique",
  "Son",
  "Voix",
  "Production",
];

export const CREDITS_MAX = 40;
export const CREDIT_ROLES_PER_PERSON_MAX = 8;
export const CREDIT_ROLE_MAX_LENGTH = 40;
export const CREDIT_NAME_MAX_LENGTH = 60;

const lower = (s: string) => s.toLocaleLowerCase("fr");

// Trims, drops empty lines and repeated roles, merges a person entered twice,
// checks lengths. Also reads the first format ({ role, name } per line).
export function cleanCredits(input: unknown): { credits: ProjectCredit[] } | { error: string } {
  if (!Array.isArray(input)) return { error: "Crédits invalides." };
  const credits: ProjectCredit[] = [];
  const byPerson = new Map<string, ProjectCredit>();
  for (const raw of input) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.trim() : "";
    const artistId = typeof r.artistId === "string" && r.artistId ? r.artistId : null;
    const rawRoles = Array.isArray(r.roles) ? r.roles : typeof r.role === "string" ? [r.role] : [];
    const roles = rawRoles.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean);
    if (!name && roles.length === 0) continue;
    if (!name) return { error: `Indique qui s'est occupé de « ${roles[0]} ».` };
    if (roles.length === 0) return { error: `Indique au moins un rôle pour ${name}.` };
    if (name.length > CREDIT_NAME_MAX_LENGTH) return { error: `Le nom « ${name.slice(0, 20)}… » est trop long.` };
    const long = roles.find((x) => x.length > CREDIT_ROLE_MAX_LENGTH);
    if (long) return { error: `Le rôle « ${long.slice(0, 20)}… » est trop long.` };
    const key = artistId ?? `name:${lower(name)}`;
    let person = byPerson.get(key);
    if (!person) {
      person = { name, artistId, roles: [] };
      byPerson.set(key, person);
      credits.push(person);
    }
    for (const role of roles) if (!person.roles.some((x) => lower(x) === lower(role))) person.roles.push(role);
    if (person.roles.length > CREDIT_ROLES_PER_PERSON_MAX)
      return { error: `${CREDIT_ROLES_PER_PERSON_MAX} rôles au maximum pour ${name}.` };
  }
  if (credits.length > CREDITS_MAX) return { error: `${CREDITS_MAX} personnes au maximum.` };
  return { credits };
}

// For the sheet: one line per role, in order of first appearance, with
// everyone who held it.
export function groupCredits(
  credits: ProjectCredit[]
): { role: string; people: { name: string; artistId: string | null }[] }[] {
  const groups: { role: string; people: { name: string; artistId: string | null }[] }[] = [];
  const byRole = new Map<string, (typeof groups)[number]>();
  for (const c of credits) {
    for (const role of c.roles) {
      let g = byRole.get(lower(role));
      if (!g) {
        g = { role, people: [] };
        byRole.set(lower(role), g);
        groups.push(g);
      }
      g.people.push({ name: c.name, artistId: c.artistId });
    }
  }
  return groups;
}
