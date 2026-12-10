"use client";

import { getFilmSheetAction, type FilmSheetData } from "@/lib/actions";

// Data of film sheets, loaded once and kept a short while: hovering a card
// starts loading it, so the sheet is often ready when it opens, and reopening
// it is instant.
const TTL_MS = 60_000;

type Entry = { at: number; promise: Promise<FilmSheetData> };
const cache = new Map<string, Entry>();

function keyOf(filmId: string, seriesTitle: string | null) {
  return `${filmId}|${seriesTitle ?? ""}`;
}

export function loadFilmSheet(filmId: string, seriesTitle: string | null): Promise<FilmSheetData> {
  const key = keyOf(filmId, seriesTitle);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const promise = getFilmSheetAction(filmId, seriesTitle);
  cache.set(key, { at: Date.now(), promise });
  // A failed load is not kept: the next try asks again.
  promise.catch(() => cache.delete(key));
  return promise;
}

// Hovering or focusing a card: start loading, at most once per card.
export function prefetchFilmSheet(film: { id: string; seriesTitle: string | null }) {
  void loadFilmSheet(film.id, film.seriesTitle).catch(() => {});
}

// After a change (favourite, rating, comment): the next opening reads fresh
// data.
export function forgetFilmSheet(filmId: string) {
  for (const key of cache.keys()) if (key.startsWith(`${filmId}|`)) cache.delete(key);
}

// Leaving for the player: what is "seen" will change.
export function clearFilmSheets() {
  cache.clear();
}
