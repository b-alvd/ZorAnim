"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import type { Film } from "@/data/types";
import type { Comment } from "@/db/queries";
import {
  addCommentAction,
  deleteCommentAction,
  rateFilmAction,
  toggleCommentReactionAction,
  toggleFavoriteAction,
} from "@/lib/actions";
import StarRating from "@/components/StarRating/StarRating";
import Dropdown from "@/components/Dropdown/Dropdown";
import { formatEpisodeLabel, formatEpisodeTag, isReleased } from "@/lib/series";
import { getPremiereUnlockAt } from "@/lib/premiere";
import CommentItem from "./CommentItem";
import ReminderButton from "@/components/ReminderButton/ReminderButton";
import { clearFilmSheets, forgetFilmSheet, loadFilmSheet } from "./sheetCache";
import { groupCredits, type ProjectCredit } from "@/lib/release-request";
import styles from "./FilmModal.module.css";

const ANIM_MS = 250;

// Short local date for an upcoming premiere or release (the modal only
// renders in the browser, so the viewer's own time zone is used).
function formatWhen(iso: string | null, dayOnly = false): string {
  if (!iso) return "bientôt";
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    ...(dayOnly ? {} : { hour: "2-digit", minute: "2-digit" }),
  });
}

function seasonOptionFor(ep: Pick<Film, "seasonNumber">): string {
  return `Saison ${ep.seasonNumber ?? 1}`;
}

export default function FilmModal({
  film,
  onClose,
  isFavorite = false,
}: {
  film: Film;
  onClose: () => void;
  isFavorite?: boolean;
}) {
  const [shown, setShown] = useState(false);
  const [activeFilm, setActiveFilm] = useState(film);
  const [favorite, setFavorite] = useState(isFavorite);
  const [isPending, startTransition] = useTransition();

  const [comments, setComments] = useState<Comment[]>([]);
  const [userRating, setUserRating] = useState<number | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [canModerate, setCanModerate] = useState(false);
  const [creatorUserIds, setCreatorUserIds] = useState<string[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [isRating, startRating] = useTransition();
  const [isCommenting, startCommenting] = useTransition();
  const [episodes, setEpisodes] = useState<Film[]>([]);
  // Until the series' episodes arrive, placeholders hold their place.
  const [episodesLoaded, setEpisodesLoaded] = useState(!film.seriesTitle);
  const [watchedEpisodeIds, setWatchedEpisodeIds] = useState<Set<string>>(new Set());
  // Detailed credits of the film or series (loaded with the sheet it was opened on).
  const [credits, setCredits] = useState<ProjectCredit[]>([]);
  // "Me prévenir" already set for the project (loaded with the root sheet).
  const [reminder, setReminder] = useState(false);
  const [waiting, setWaiting] = useState(0);
  // The viewer's reminder as it is now (the button may toggle it).
  const [reminderNow, setReminderNow] = useState(false);
  const [sheetLoaded, setSheetLoaded] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState<string>(seasonOptionFor(film));

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // One call for the sheet (comments, rating, favourite) and, for the film
  // the sheet was opened on, the series' episodes. Often already loaded by
  // hovering the card.
  useEffect(() => {
    let cancelled = false;
    const isRoot = activeFilm.id === film.id;
    loadFilmSheet(activeFilm.id, isRoot ? film.seriesTitle : null)
      .then((data) => {
        if (cancelled) return;
        setComments(data.comments);
        setUserRating(data.userRating);
        setCurrentUserId(data.currentUserId);
        setCanModerate(data.canModerate);
        setCreatorUserIds(data.creatorUserIds);
        setFavorite(data.isFavorite);
        if (isRoot) {
          setCredits(data.credits);
          setReminder(data.reminder);
          setWaiting(data.waiting);
          setReminderNow(data.reminder);
          setSheetLoaded(true);
        }
        if (data.episodes) {
          setEpisodes(data.episodes);
          setWatchedEpisodeIds(new Set(data.watchedEpisodeIds));
          setEpisodesLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setEpisodesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFilm.id, film.id, film.seriesTitle]);

  const requestClose = () => {
    setShown(false);
    setTimeout(onClose, ANIM_MS);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleFavorite = () => {
    startTransition(async () => {
      const result = await toggleFavoriteAction(activeFilm.id);
      forgetFilmSheet(activeFilm.id);
      setFavorite(result);
    });
  };

  const handleRate = (value: number) => {
    setUserRating(value);
    forgetFilmSheet(activeFilm.id);
    startRating(() => rateFilmAction(activeFilm.id, value));
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setCommentError(null);
    startCommenting(async () => {
      try {
        const updated = await addCommentAction(activeFilm.id, commentText);
        setComments(updated);
        forgetFilmSheet(activeFilm.id);
        setCommentText("");
      } catch (err) {
        setCommentError(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  const handleReplyToComment = (parentId: string, body: string) => {
    setCommentError(null);
    startCommenting(async () => {
      try {
        const updated = await addCommentAction(activeFilm.id, body, parentId);
        setComments(updated);
        forgetFilmSheet(activeFilm.id);
      } catch (err) {
        setCommentError(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  const handleDeleteComment = (commentId: string) => {
    startCommenting(async () => {
      const updated = await deleteCommentAction(commentId, activeFilm.id);
      setComments(updated);
      forgetFilmSheet(activeFilm.id);
    });
  };

  const handleReactComment = (commentId: string, type: "up" | "down") => {
    setCommentError(null);
    startCommenting(async () => {
      try {
        const updated = await toggleCommentReactionAction(commentId, activeFilm.id, type);
        setComments(updated);
        forgetFilmSheet(activeFilm.id);
      } catch (err) {
        setCommentError(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  // An announcement fiche has no video: it isn't listed as an episode, and
  // "Lecture" plays the series' first episode if there is one (otherwise only
  // the trailers are offered).
  const listedEpisodes = episodes.filter((ep) => ep.episodeKind !== "announcement");
  const playTarget = activeFilm.episodeKind === "announcement" ? (listedEpisodes[0] ?? null) : activeFilm;
  // Not out yet (announcement, upcoming premiere, scheduled release): nothing
  // to rate or comment, and no plain "Lecture".
  const released = isReleased(activeFilm);
  // An episode that can't be watched yet doesn't give away its details
  // (title, duration): the fiche presents the series instead.
  const hidesEpisode = !released && !!activeFilm.seriesTitle && activeFilm.episodeKind !== "announcement";
  const playReleased = playTarget ? isReleased(playTarget) : false;
  const playUnlockAt = playTarget && !playReleased ? getPremiereUnlockAt(playTarget) : null;
  const playIsPremiere =
    !!playTarget && !playReleased && !!playTarget.premiereAt && playUnlockAt === playTarget.premiereAt;

  // Only episodes that are out are listed; the next one to come is announced
  // under the list.
  const outEpisodes = listedEpisodes.filter((ep) => isReleased(ep));
  const nextEpisode =
    listedEpisodes
      .filter((ep) => !isReleased(ep))
      .sort((a, b) => (getPremiereUnlockAt(a) ?? "9999").localeCompare(getPremiereUnlockAt(b) ?? "9999"))[0] ?? null;

  const seasonNumbers = [...new Set(outEpisodes.map((ep) => ep.seasonNumber ?? 1))].sort((a, b) => a - b);
  const seasonOptions = seasonNumbers.map((n) => `Saison ${n}`);
  const season = seasonOptions.includes(selectedSeason) ? selectedSeason : seasonOptions[0];
  const episodesForSeason = outEpisodes.filter((ep) => seasonOptionFor(ep) === season);

  const topLevelComments = comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, Comment[]>();
  for (const c of comments) {
    if (c.parentId) {
      const arr = repliesByParent.get(c.parentId) ?? [];
      arr.push(c);
      repliesByParent.set(c.parentId, arr);
    }
  }
  for (const arr of repliesByParent.values()) {
    arr.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  // Rendered at the root of the page: inside a card, a parent's stacking
  // context would keep it under the navbar.
  return createPortal(
    <div className={`${styles.overlay} ${shown ? styles.shown : ""}`} onClick={requestClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <button className={styles.close} onClick={requestClose} aria-label="Fermer">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12" />
            <path d="M18 6L6 18" />
          </svg>
        </button>
        <div className={styles.banner}>
          <Image src={activeFilm.poster} alt={activeFilm.title} fill sizes="700px" className={styles.bannerImg} unoptimized />
          <div className={styles.bannerShade} />
        </div>
        <div className={styles.body}>
          <h2 className={styles.title}>{hidesEpisode ? activeFilm.seriesTitle : activeFilm.title}</h2>
          {activeFilm.seriesTitle && (
            <p className={styles.seriesLabel}>
              {activeFilm.seriesTitle} · {formatEpisodeLabel(activeFilm)}
              {hidesEpisode && " · à venir"}
            </p>
          )}
          <Link
            href={activeFilm.isStudioAttribution ? `/studios/${activeFilm.artistId}` : `/artistes/${activeFilm.artistId}`}
            className={styles.artist}
          >
            Par {activeFilm.artistName}
          </Link>
          <div className={styles.badges}>
            {activeFilm.isNew && <span className={`${styles.badge} ${styles.newBadge}`}>Nouveau</span>}
            <span className={styles.badge}>{activeFilm.year}</span>
            {released && <span className={styles.badge}>{activeFilm.duration}</span>}
            <span className={styles.badge}>{activeFilm.rating}</span>
          </div>

          {released && (
          <div className={styles.ratingRow}>
            <StarRating value={activeFilm.episodeAvgRating ?? 0} readOnly />
            <span className={styles.ratingMeta}>
              {activeFilm.episodeRatingCount > 0
                ? `${activeFilm.episodeAvgRating!.toFixed(1)} (${activeFilm.episodeRatingCount} avis${activeFilm.seriesTitle ? " sur cet épisode" : ""})`
                : activeFilm.seriesTitle
                  ? "Aucune note pour cet épisode"
                  : "Aucune note pour l'instant"}
            </span>
          </div>
          )}
          {released && activeFilm.seriesTitle && activeFilm.ratingCount > 0 && (
            <p className={styles.seriesRating}>
              Série : <strong>★ {activeFilm.avgRating!.toFixed(1)}</strong> en moyenne · notée par{" "}
              {activeFilm.ratingCount} personne{activeFilm.ratingCount > 1 ? "s" : ""}
            </p>
          )}

          {/* A series is presented by its own synopsis when it has one; each
              episode's synopsis then shows in the episode list. */}
          <p className={styles.synopsis}>{activeFilm.seriesSynopsis ?? activeFilm.synopsis}</p>

          <div className={styles.actions}>
            {playTarget && playReleased && (
              <Link href={`/watch/${playTarget.id}?autoplay=1`} className={styles.playBtn} onClick={clearFilmSheets}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Lecture
              </Link>
            )}
            {playTarget && !playReleased && playIsPremiere && (
              <Link href={`/watch/${playTarget.id}`} className={styles.playBtn} title="Ouvrir la salle d'attente">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                Avant-première · {formatWhen(playUnlockAt)}
              </Link>
            )}
            {playTarget && !playReleased && !playIsPremiere && playUnlockAt && (
              <span className={styles.releaseInfo}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M3 10h18M8 3v4M16 3v4" />
                </svg>
                Sortie le {formatWhen(playUnlockAt)}
              </span>
            )}
            {/* Something still to come: the content itself, or the series'
                next episode. Shown once the sheet knows who is looking. */}
            {sheetLoaded && (!playReleased || nextEpisode) && (
              <ReminderButton
                projectKey={film.seriesTitle ?? film.id}
                initialOn={reminder}
                showWaiting={false}
                onChange={setReminderNow}
                loggedIn={!!currentUserId}
                label={playReleased ? "Me prévenir du prochain épisode" : "Me prévenir"}
              />
            )}
            {activeFilm.trailers.length > 0 && (
              <Link
                href={`/watch/${activeFilm.id}?autoplay=1&variant=teaser&trailer=${activeFilm.trailers[0].id}`}
                className={styles.teaserBtn}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Bande-annonce
              </Link>
            )}
            {currentUserId ? (
              <button
                type="button"
                className={`${styles.favBtn} ${favorite ? styles.favActive : ""}`}
                onClick={handleToggleFavorite}
                disabled={isPending}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill={favorite ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                {favorite ? "Dans ma liste" : "Ajouter à ma liste"}
              </button>
            ) : (
              <Link href="/connexion" className={styles.favBtn}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                Se connecter pour l&apos;ajouter
              </Link>
            )}
          </div>
          {/* Its own line under the buttons; hidden when only the viewer waits. */}
          {sheetLoaded && (!playReleased || nextEpisode) && (() => {
            const others = waiting - (reminder ? 1 : 0);
            const count = others + (reminderNow ? 1 : 0);
            if (others <= 0) return null;
            return (
              <p className={styles.waitingNote}>
                <span className={styles.waitingDot} aria-hidden />
                {count === 1 ? "Une personne attend déjà" : `${count.toLocaleString("fr-FR")} personnes attendent déjà`}
                {playReleased ? " le prochain épisode" : ""}
              </p>
            );
          })()}

          {activeFilm.trailers.length > 1 && (
            <div className={styles.episodesSection}>
              <h3 className={styles.episodesTitle}>Bandes-annonces ({activeFilm.trailers.length})</h3>
              <div className={styles.episodesList}>
                {activeFilm.trailers.map((t) => (
                  <Link
                    key={t.id}
                    href={`/watch/${activeFilm.id}?autoplay=1&variant=teaser&trailer=${t.id}`}
                    className={styles.episodeItem}
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" className={styles.trailerIcon}>
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    <span className={styles.episodeTitle}>{t.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {film.seriesTitle && !episodesLoaded && (
            <div className={styles.episodesSection} aria-busy="true">
              <h3 className={styles.episodesTitle}>Épisodes de {film.seriesTitle}</h3>
              <div className={styles.epList}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.epSkeleton} />
                ))}
              </div>
            </div>
          )}

          {/* Credits first: for a series, above its episode list. */}
          {credits.length > 0 && (
            <section className={styles.credits} aria-label="Crédits">
              <h3 className={styles.creditsTitle}>Crédits</h3>
              <dl className={styles.creditsList}>
                {groupCredits(credits).map((g) => (
                  <div key={g.role} className={styles.creditsRow}>
                    <dt>{g.role}</dt>
                    <dd>
                      {g.people.map((p, i) => (
                        <span key={`${p.name}-${i}`}>
                          {i > 0 && ", "}
                          {p.artistId ? (
                            <Link href={`/artistes/${p.artistId}`} className={styles.creditsLink} onClick={requestClose}>
                              {p.name}
                            </Link>
                          ) : (
                            p.name
                          )}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* No episode out yet (coming soon): the list stays hidden. */}
          {outEpisodes.length > 0 && film.seriesTitle && (
            <div className={styles.episodesSection}>
              <h3 className={styles.episodesTitle}>Épisodes de {film.seriesTitle}</h3>
              <Dropdown options={seasonOptions} value={season} onChange={setSelectedSeason} />
              <div className={styles.epList}>
                {episodesForSeason.map((ep) => {
                  const watched = watchedEpisodeIds.has(ep.id);
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => setActiveFilm(ep)}
                      onPointerEnter={() => void loadFilmSheet(ep.id, null).catch(() => {})}
                      className={`${styles.epCard} ${ep.id === activeFilm.id ? styles.epCardActive : ""}`}
                      aria-current={ep.id === activeFilm.id}
                    >
                      <span className={styles.epThumb}>
                        <Image src={ep.poster} alt="" fill sizes="160px" className={styles.epThumbImg} unoptimized />
                        <span className={styles.epThumbIcon}>
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </span>
                        {watched && (
                          <span className={styles.epWatched}>
                            <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="3.5">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                            Vu
                          </span>
                        )}
                      </span>
                      <span className={styles.epBody}>
                        <span className={styles.epHead}>
                          <span className={styles.epCode}>{formatEpisodeTag(ep)}</span>
                          <span className={styles.epName}>{ep.title}</span>
                        </span>
                        <span className={styles.epMeta}>{ep.duration}</span>
                        {ep.synopsis && <span className={styles.epSynopsis}>{ep.synopsis}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              {nextEpisode && (
                <button
                  type="button"
                  onClick={() => setActiveFilm(nextEpisode)}
                  className={`${styles.nextEp} ${nextEpisode.id === activeFilm.id ? styles.nextEpActive : ""}`}
                >
                  <span className={styles.nextEpIcon} aria-hidden>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="5" width="18" height="16" rx="2" />
                      <path d="M3 10h18M8 3v4M16 3v4" />
                    </svg>
                  </span>
                  <span className={styles.nextEpBody}>
                    <span className={styles.nextEpKicker}>Prochain épisode</span>
                    <span className={styles.nextEpText}>
                      {formatEpisodeTag(nextEpisode)} ·{" "}
                      {getPremiereUnlockAt(nextEpisode)
                        ? `le ${formatWhen(getPremiereUnlockAt(nextEpisode))}`
                        : "bientôt"}
                    </span>
                  </span>
                </button>
              )}
            </div>
          )}

          {!released ? (
            <p className={`${styles.guestPrompt} ${styles.announcementNote}`}>
              Pas encore sorti : les notes et commentaires ouvriront à la sortie.
            </p>
          ) : (
          <>
          <div className={styles.myRating}>
            <div className={styles.myRatingRow}>
              <span className={styles.myRatingLabel}>{activeFilm.seriesTitle ? "Ta note pour cet épisode" : "Ta note"}</span>
              <StarRating value={currentUserId ? userRating ?? 0 : 0} onRate={currentUserId ? handleRate : undefined} readOnly={!currentUserId || isRating} />
            </div>
            {!currentUserId && (
              <p className={`${styles.guestPrompt} ${styles.guestPromptRating}`}>
                <Link href="/connexion">Connecte-toi</Link> pour noter ce contenu.
              </p>
            )}
          </div>

          <div className={styles.commentsSection}>
            <h3 className={styles.commentsTitle}>
              {activeFilm.seriesTitle ? `Commentaires de l'épisode` : "Commentaires"}{" "}
              {comments.length > 0 && `(${comments.length})`}
            </h3>

            {currentUserId ? (
              <form className={styles.commentForm} onSubmit={handleAddComment}>
                <textarea
                  className={styles.commentInput}
                  rows={2}
                  placeholder={activeFilm.seriesTitle ? "Ton avis sur cet épisode..." : "Ton avis sur ce film..."}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                <button type="submit" className={styles.commentSubmit} disabled={isCommenting || !commentText.trim()}>
                  Publier
                </button>
              </form>
            ) : (
              <p className={styles.guestPrompt}>
                <Link href="/connexion">Connecte-toi</Link> pour laisser un avis.
              </p>
            )}
            {commentError && <p className={styles.commentError}>{commentError}</p>}
            <div className={styles.commentsList}>
              {topLevelComments.map((c) => (
                <CommentItem
                  key={c.id}
                  comment={c}
                  currentUserId={currentUserId}
                  canModerate={canModerate}
                  disabled={isCommenting}
                  onReact={handleReactComment}
                  onDelete={handleDeleteComment}
                  onReply={handleReplyToComment}
                  replies={repliesByParent.get(c.id)}
                  repliesByParent={repliesByParent}
                  creatorUserIds={creatorUserIds}
                />
              ))}
            </div>
          </div>
          </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
