"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

// Adaptive quality (HLS): for videos hosted on Cloudinary, the player reads
// a stream cut in several qualities, and switches between them with the
// connection instead of stalling. Cloudinary builds it from the uploaded
// file (sp_auto: its automatic streaming profile). Anything else, or a
// stream that can't be read (not ready yet, browser without support), plays
// the original file as before.

// Off unless NEXT_PUBLIC_ADAPTIVE_VIDEO=1: building the streams costs
// Cloudinary transformation credits (December 2026: plan limit exceeded).
// Off, every video plays its original file, as before.
export const ADAPTIVE_VIDEO_ENABLED = process.env.NEXT_PUBLIC_ADAPTIVE_VIDEO === "1";

const CLOUDINARY_VIDEO = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.+)$/;

// https://res.cloudinary.com/<cloud>/video/upload/[transformations/]v123/folder/id.mp4
// → https://res.cloudinary.com/<cloud>/video/upload/sp_auto/v123/folder/id.m3u8
export function hlsUrlFor(url: string | null | undefined): string | null {
  if (!url || !ADAPTIVE_VIDEO_ENABLED) return null;
  const match = CLOUDINARY_VIDEO.exec(url.split("?")[0]);
  if (!match) return null;
  const [, base, rest] = match;
  // Keep from the version on (drops any transformation before it).
  const version = rest.search(/(^|\/)v\d+\//);
  const path = version >= 0 ? rest.slice(version).replace(/^\//, "") : rest;
  const withoutExt = path.replace(/\.[a-z0-9]+$/i, "");
  if (!withoutExt || withoutExt.endsWith(".m3u8")) return null;
  return `${base}sp_auto/${withoutExt}.m3u8`;
}

// The stream's manifest must arrive quickly, or the original file plays.
const MANIFEST_TIMEOUT_MS = 8000;

// A quality the viewer can pick (-1: automatic).
export type VideoQuality = { index: number; height: number };

/**
 * Gives the <video> its source: the adaptive stream when there is one, else
 * the file itself. `src` goes on the element's src attribute (set only for
 * plain files, so the server-rendered element starts loading at once);
 * `ready` turns true once a source is attached, so play() isn't called on
 * an element that has none yet.
 */
export function useAdaptiveVideo(videoRef: RefObject<HTMLVideoElement | null>, url: string) {
  const hlsUrl = hlsUrlFor(url);
  const [attachedFor, setAttachedFor] = useState<string | null>(null);
  // Qualities of the stream (only with hls.js: Safari picks on its own).
  const [qualities, setQualities] = useState<VideoQuality[]>([]);
  // Chosen quality (-1: automatic), and the one playing right now.
  const [quality, setQualityState] = useState(-1);
  const [playingHeight, setPlayingHeight] = useState<number | null>(null);
  const hlsRef = useRef<{ currentLevel: number } | null>(null);
  const setQuality = useCallback((index: number) => {
    setQualityState(index);
    // currentLevel switches at once (flushing what was buffered); -1 = auto.
    if (hlsRef.current) hlsRef.current.currentLevel = index;
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !hlsUrl) return;
    let cancelled = false;
    let destroy: (() => void) | null = null;

    // Back to the original file, where the viewer was.
    let fellBack = false;
    const fallBack = () => {
      if (cancelled || fellBack) return;
      fellBack = true;
      destroy?.();
      destroy = null;
      hlsRef.current = null;
      setQualities([]);
      const at = video.currentTime;
      const wasPlaying = !video.paused;
      video.src = url;
      if (at > 0) {
        video.addEventListener("loadedmetadata", () => (video.currentTime = at), { once: true });
      }
      if (wasPlaying) video.play().catch(() => {});
      setAttachedFor(url);
    };

    // Without MediaSource (older iPhones), the browser's own HLS player.
    const playNatively = () => {
      const timer = window.setTimeout(() => {
        if (video.readyState < 1) fallBack();
      }, MANIFEST_TIMEOUT_MS);
      const onError = () => fallBack();
      video.addEventListener("error", onError, { once: true });
      video.addEventListener("loadedmetadata", () => window.clearTimeout(timer), { once: true });
      video.src = hlsUrl;
      destroy = () => {
        window.clearTimeout(timer);
        video.removeEventListener("error", onError);
      };
      setAttachedFor(url);
    };

    // hls.js first, wherever it works: some browsers claim to read HLS
    // themselves but fail on it, and hls.js also gives the quality choice.
    import("hls.js")
      .then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          if (video.canPlayType("application/vnd.apple.mpegurl")) playNatively();
          else fallBack();
          return;
        }
        const hls = new Hls({
          // Never fetch more pixels than the player shows.
          capLevelToPlayerSize: true,
          manifestLoadingTimeOut: MANIFEST_TIMEOUT_MS,
          manifestLoadingMaxRetry: 1,
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) fallBack();
        });
        // Ready to play once the stream is known: playing earlier is
        // cancelled by the stream taking over the element.
        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (cancelled) return;
          const byHeight = new Map<number, number>();
          data.levels.forEach((level, index) => {
            if (level.height && !byHeight.has(level.height)) byHeight.set(level.height, index);
          });
          setQualities(
            [...byHeight.entries()].map(([height, index]) => ({ index, height })).sort((a, b) => b.height - a.height),
          );
          setAttachedFor(url);
        });
        hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
          setPlayingHeight(hls.levels[data.level]?.height ?? null);
        });
        hls.attachMedia(video);
        hls.loadSource(hlsUrl);
        hlsRef.current = hls;
        destroy = () => {
          hls.destroy();
          hlsRef.current = null;
        };
      })
      .catch(() => fallBack());

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [videoRef, url, hlsUrl]);

  return {
    src: hlsUrl ? undefined : url,
    ready: !hlsUrl || attachedFor === url,
    qualities,
    quality,
    playingHeight,
    setQuality,
  };
}
