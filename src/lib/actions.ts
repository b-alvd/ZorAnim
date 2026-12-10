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
} from "@/db/queries";
import type { ProjectCredit } from "@/lib/release-request";
import type { Film } from "@/data/types";

export async function submitBanAppealAction(message: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié.");
  if (!user.banned) throw new Error("Ce compte n'est pas banni.");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Merci d'expliquer ta demande.");
  await createBanAppeal(user.id, trimmed);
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
};

// Everything a film's sheet needs, in one call: server actions run one after
// the other, so separate calls for comments, episodes and "seen" add up.
export async function getFilmSheetAction(filmId: string, seriesTitle: string | null): Promise<FilmSheetData> {
  const user = await getCurrentUser();
  const projectKey = seriesTitle ?? filmId;
  const [filmComments, userRating, creatorUserIds, isFavorite, episodes, watchedIds, credits] = await Promise.all([
    getFilmComments(filmId, user?.id),
    user ? getUserRating(user.id, filmId) : Promise.resolve(null),
    getFilmCreatorUserIds(filmId),
    user ? isFilmFavorite(user.id, filmId) : Promise.resolve(false),
    seriesTitle ? getSeriesEpisodes(seriesTitle) : Promise.resolve(null),
    user && seriesTitle ? getWatchedFilmIds(user.id) : Promise.resolve(new Set<string>()),
    getProjectCredits([projectKey]),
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
