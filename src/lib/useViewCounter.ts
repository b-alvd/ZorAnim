"use client";

import { useEffect, type RefObject } from "react";

// A view = at least 10 seconds actually played (or the whole video if it is
// shorter), counted at most once per content every 12 hours in a browser.
// The last count dates are kept in this browser only (localStorage), never
// sent anywhere: the server just adds one.
// For a counted viewing, the share of the video actually played is sent once
// when the viewer leaves or the video ends (creators' completion rate).
const MIN_PLAYED_SECONDS = 10;
const WINDOW_MS = 12 * 60 * 60 * 1000;
const STORAGE_KEY = "zoranim-views";

function readCounted(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function countedRecently(filmId: string): boolean {
  const at = readCounted()[filmId];
  return typeof at === "number" && Date.now() - at < WINDOW_MS;
}

function rememberCounted(filmId: string) {
  const now = Date.now();
  const next: Record<string, number> = {};
  // Only recent entries are kept, so the list stays small.
  for (const [id, at] of Object.entries(readCounted())) if (now - at < WINDOW_MS) next[id] = at;
  next[filmId] = now;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the view is still counted this time.
  }
}

export function useViewCounter(videoRef: RefObject<HTMLVideoElement | null>, filmId: string, enabled: boolean) {
  useEffect(() => {
    const video = videoRef.current;
    if (!enabled || !video) return;
    let played = 0;
    let last = video.currentTime;
    let done = false;
    // This viewing was counted here, and its completion not sent yet.
    let counted = false;
    let completionSent = false;

    const send = () => {
      if (done) return;
      done = true;
      if (countedRecently(filmId)) return;
      rememberCounted(filmId);
      counted = true;
      fetch(`/api/watch/${filmId}/view`, { method: "POST", keepalive: true }).catch(() => {});
    };
    const sendCompletion = () => {
      if (!counted || completionSent) return;
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      completionSent = true;
      const body = JSON.stringify({ fraction: Math.min(1, played / duration) });
      const url = `/api/watch/${filmId}/completion`;
      if (typeof navigator.sendBeacon === "function") navigator.sendBeacon(url, new Blob([body], { type: "text/plain" }));
      else fetch(url, { method: "POST", body, keepalive: true }).catch(() => {});
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") sendCompletion();
    };
    const onTime = () => {
      const delta = video.currentTime - last;
      last = video.currentTime;
      // Only time actually played: seeks (jumps) don't count.
      if (!video.paused && delta > 0 && delta < 2) played += delta;
      const needed = Number.isFinite(video.duration) && video.duration > 0 ? Math.min(MIN_PLAYED_SECONDS, video.duration * 0.9) : MIN_PLAYED_SECONDS;
      if (played >= needed) send();
    };
    const onSeek = () => {
      last = video.currentTime;
    };
    const onEnded = () => {
      if (played > 0) send();
      sendCompletion();
    };
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("seeking", onSeek);
    video.addEventListener("ended", onEnded);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", sendCompletion);
    return () => {
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("seeking", onSeek);
      video.removeEventListener("ended", onEnded);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", sendCompletion);
      // Leaving the player within the site (next episode, back…).
      sendCompletion();
    };
  }, [videoRef, filmId, enabled]);
}
