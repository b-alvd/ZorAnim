"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isRateLimited } from "@/lib/rateLimit";
import {
  addComment,
  createBanAppeal,
  deleteComment,
  getFilmComments,
  getFilmCreatorUserIds,
  getFollowState,
  getNotifications,
  getSeriesEpisodes,
  getUnreadNotificationCount,
  getUserRating,
  getWatchedFilmIds,
  isOpenForReviews,
  isFilmFavorite,
  markAllNotificationsRead,
  toggleCommentReaction,
  toggleFavorite,
  setFollow,
  upsertRating,
  type Comment,
  type FollowKind,
  type Notification,
  getProjectCredits,
  getFilm,
  hasContentReminder,
  getReminderCounts,
  getReportableComment,
  reportComment,
  setContentReminder,
  setEmailOptOut,
} from "@/db/queries";
import { isReleased } from "@/lib/series";
import type { ProjectCredit } from "@/lib/release-request";
import type { Film } from "@/data/types";
import { alertStaff, setEmailCategoryOptOut } from "@/lib/email/deliver";
import { isEmailCategory } from "@/lib/email/categories";
import { REPORT_DETAILS_MAX, REPORT_REASONS, isReportReason } from "@/lib/comment-reports";

export async function submitBanAppealAction(message: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");
  if (!user.banned) throw new Error("Ce compte n'est pas banni.");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Merci d'expliquer ta demande.");
  await createBanAppeal(user.id, trimmed);
  alertStaff({
    subject: `Demande de réexamen : ${user.name}`,
    title: "Demande de réexamen",
    lead: `${user.name}, dont le compte est suspendu, demande un réexamen.`,
    quote: { label: "Son message", text: trimmed },
    link: "/admin/demandes",
    cta: "Examiner la demande",
  });
}

export async function toggleFavoriteAction(filmId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");

  const isFavorite = await toggleFavorite(user.id, filmId);
  revalidatePath("/", "layout");
  return isFavorite;
}

export async function rateFilmAction(filmId: string, value: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");
  if (!Number.isInteger(value) || value < 1 || value > 5) throw new Error("Note invalide.");
  if (isRateLimited(`rate:${user.id}`, 20, 5 * 60 * 1000)) {
    throw new Error("Trop de notes envoyées, réessaie dans quelques minutes.");
  }
  if (!(await isOpenForReviews(filmId))) throw new Error("Pas encore sorti : les notes ouvriront à la sortie.");

  await upsertRating(user.id, filmId, value);
  revalidatePath("/", "layout");
}

export async function getFilmSocialDataAction(filmId: string): Promise<{
  comments: Comment[];
  userRating: number | null;
  currentUserId: string | null;
  canModerate: boolean;
  creatorUserIds: string[];
  isFavorite: boolean;
}> {
  const user = await getCurrentUser();
  const [filmComments, userRating, creatorUserIds, isFavorite] = await Promise.all([
    getFilmComments(filmId, user?.id),
    user ? getUserRating(user.id, filmId) : Promise.resolve(null),
    getFilmCreatorUserIds(filmId),
    user ? isFilmFavorite(user.id, filmId) : Promise.resolve(false),
  ]);

  return {
    comments: filmComments,
    userRating,
    currentUserId: user?.id ?? null,
    canModerate: user?.role === "admin",
    creatorUserIds,
    isFavorite,
  };
}

export type FilmSheetData = Awaited<ReturnType<typeof getFilmSocialDataAction>> & {
  // Episodes of the series (null for a film, or when not asked).
  episodes: Film[] | null;
  watchedEpisodeIds: string[];
  // Detailed credits of the project: the series' when seriesTitle is given,
  // else the film's (an episode alone has none of its own).
  credits: ProjectCredit[];
  // Whether the member asked to be told when the project comes out (see
  // toggleReminderAction), for the sheet it was opened on.
  reminder: boolean;
  // Members waiting for the project ("Me prévenir"), the viewer included.
  waiting: number;
};

// Everything a film's sheet needs, in one call: server actions run one after
// the other, so separate calls for comments, episodes and "seen" add up.
export async function getFilmSheetAction(filmId: string, seriesTitle: string | null): Promise<FilmSheetData> {
  const user = await getCurrentUser();
  const projectKey = seriesTitle ?? filmId;
  const [filmComments, userRating, creatorUserIds, isFavorite, episodes, watchedIds, credits, reminder, waiting] = await Promise.all([
    getFilmComments(filmId, user?.id),
    user ? getUserRating(user.id, filmId) : Promise.resolve(null),
    getFilmCreatorUserIds(filmId),
    user ? isFilmFavorite(user.id, filmId) : Promise.resolve(false),
    seriesTitle ? getSeriesEpisodes(seriesTitle) : Promise.resolve(null),
    user && seriesTitle ? getWatchedFilmIds(user.id) : Promise.resolve(new Set<string>()),
    getProjectCredits([projectKey]),
    user ? hasContentReminder(user.id, projectKey) : Promise.resolve(false),
    getReminderCounts([projectKey]),
  ]);

  return {
    comments: filmComments,
    userRating,
    currentUserId: user?.id ?? null,
    canModerate: user?.role === "admin",
    creatorUserIds,
    isFavorite,
    episodes,
    watchedEpisodeIds: (episodes ?? []).filter((ep) => watchedIds.has(ep.id)).map((ep) => ep.id),
    credits: credits.get(projectKey) ?? [],
    reminder,
    waiting: waiting.get(projectKey) ?? 0,
  };
}

export async function addCommentAction(filmId: string, body: string, parentId?: string): Promise<Comment[]> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");
  if (!body.trim()) throw new Error("Le commentaire ne peut pas être vide.");
  if (isRateLimited(`comment:${user.id}`, 8, 5 * 60 * 1000)) {
    throw new Error("Trop de commentaires envoyés, réessaie dans quelques minutes.");
  }
  if (!(await isOpenForReviews(filmId))) throw new Error("Pas encore sorti : les commentaires ouvriront à la sortie.");

  await addComment(user.id, filmId, body.trim(), parentId ?? null);
  return getFilmComments(filmId, user.id);
}

export async function deleteCommentAction(commentId: string, filmId: string): Promise<Comment[]> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");

  await deleteComment(commentId, user.id, user.role === "admin");
  return getFilmComments(filmId, user.id);
}

// "Signaler un commentaire". The team gets an email for the first report of
// a comment, and again when reports pile up (3, then every 5).
export async function reportCommentAction(
  commentId: string,
  reason: string,
  details: string,
): Promise<{ ok: true; already: boolean } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Connecte-toi pour signaler un commentaire." };
  if (user.banned) return { error: "Ton compte est suspendu." };
  if (!isReportReason(reason)) return { error: "Choisis un motif." };
  if (isRateLimited(`report:${user.id}`, 10, 60 * 60 * 1000)) {
    return { error: "Tu as envoyé beaucoup de signalements. Réessaie plus tard." };
  }
  const comment = await getReportableComment(commentId);
  if (!comment) return { error: "Ce commentaire n'existe plus." };
  if (comment.userId === user.id) return { error: "Tu ne peux pas signaler ton propre commentaire." };

  const note = details.trim().slice(0, REPORT_DETAILS_MAX) || null;
  try {
    const { status, openReports } = await reportComment({ commentId, userId: user.id, reason, details: note });
    if (status === "already") return { ok: true, already: true };
    if (openReports === 1 || openReports === 3 || openReports % 5 === 0) {
      const film = await getFilm(comment.filmId);
      const where = film ? (film.seriesTitle ?? film.title) : "un contenu";
      alertStaff(
        {
          subject: openReports === 1 ? `Commentaire signalé sur « ${where} »` : `Commentaire signalé ${openReports} fois`,
          title: openReports === 1 ? "Un commentaire a été signalé" : `Signalé ${openReports} fois`,
          lead: [
            `${user.name} a signalé un commentaire de ${comment.userName} sur « ${where} ».`,
            `Motif : ${REPORT_REASONS[reason]}${note ? ` (« ${note} »)` : ""}.`,
          ],
          quote: { label: "Le commentaire", text: comment.body },
          link: "/admin/commentaires?signales=1",
          cta: "Voir les signalements",
        },
        user.id,
      );
    }
    return { ok: true, already: false };
  } catch (e) {
    console.error("[report]", e);
    return { error: "Le signalement n'a pas pu être envoyé. Réessaie plus tard." };
  }
}

export async function toggleCommentReactionAction(
  commentId: string,
  filmId: string,
  type: "up" | "down"
): Promise<Comment[]> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");
  if (isRateLimited(`reaction:${user.id}`, 40, 60 * 1000)) {
    throw new Error("Trop de réactions envoyées, réessaie dans un instant.");
  }

  await toggleCommentReaction(user.id, commentId, type);
  return getFilmComments(filmId, user.id);
}

export async function getNotificationsAction(): Promise<{ notifications: Notification[]; unreadCount: number }> {
  const user = await getCurrentUser();
  if (!user) return { notifications: [], unreadCount: 0 };

  const [list, unreadCount] = await Promise.all([getNotifications(user.id), getUnreadNotificationCount(user.id)]);
  return { notifications: list, unreadCount };
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await markAllNotificationsRead(user.id);
}

// Follows or unfollows an artist or a studio; returns the new state.
export async function followCreatorAction(
  kind: FollowKind,
  targetId: string,
  follow: boolean
): Promise<{ following: boolean; count: number } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Connecte-toi pour suivre un créateur." };
  if (kind !== "artist" && kind !== "studio") return { error: "Requête invalide." };
  if (isRateLimited(`follow:${user.id}`, 30, 60 * 1000)) return { error: "Trop d'actions, réessaie dans un instant." };
  try {
    await setFollow(user.id, kind, targetId, follow);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Une erreur est survenue." };
  }
  revalidatePath(kind === "artist" ? `/artistes/${targetId}` : `/studios/${targetId}`);
  return getFollowState(user.id, kind, targetId);
}

// "Me prévenir": one reminder per project (series title, else film id), for
// something of it still to come. Returns the new state.
export async function toggleReminderAction(projectKey: string, on: boolean): Promise<{ on: boolean } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Connecte-toi pour être prévenu." };
  if (isRateLimited(`reminder:${user.id}`, 30, 5 * 60 * 1000)) {
    return { error: "Trop de demandes, réessaie dans quelques minutes." };
  }
  if (on) {
    const series = await getSeriesEpisodes(projectKey);
    const project = series.length > 0 ? series : [await getFilm(projectKey)].filter((f): f is Film => !!f);
    const upcoming = project.some((f) => f.episodeKind === "announcement" || !isReleased(f));
    if (!upcoming) return { error: "Ce contenu est déjà disponible." };
  }
  try {
    await setContentReminder(user.id, projectKey, on);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Impossible d'enregistrer ta demande." };
  }
  return { on };
}

// Every email on or off (account emails always go).
export async function setEmailsEnabledAction(enabled: boolean): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Non authentifié." };
  try {
    await setEmailOptOut(user.id, !enabled);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Impossible d'enregistrer ce réglage." };
  }
  revalidatePath("/profil");
  return {};
}

// One kind of email on or off (see lib/email/categories).
export async function setEmailCategoryAction(category: string, enabled: boolean): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Non authentifié." };
  if (!isEmailCategory(category)) return { error: "Réglage inconnu." };
  try {
    await setEmailCategoryOptOut(user.id, category, !enabled);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Impossible d'enregistrer ce réglage." };
  }
  revalidatePath("/profil");
  return {};
}
