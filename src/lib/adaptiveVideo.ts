"use client";

import { useEffect, useState, type RefObject } from "react";

// Adaptive quality (HLS): for videos hosted on Cloudinary, the player reads
// a stream cut in several qualities, and switches between them with the
// connection instead of stalling. Cloudinary builds it from the uploaded
// file (sp_auto: its automatic streaming profile). Anything else, or a
// stream that can't be read (not ready yet, browser without support), plays
// the original file as before.

const CLOUDINARY_VIDEO = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.+)$/;

// https://res.cloudinary.com/<cloud>/video/upload/[transformations/]v123/folder/id.mp4
// → https://res.cloudinary.com/<cloud>/video/upload/sp_auto/v123/folder/id.m3u8
export function hlsUrlFor(url: string | null | undefined): string | null {
  if (!url) return null;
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
      const at = video.currentTime;
      const wasPlaying = !video.paused;
      video.src = url;
      if (at > 0) {
        video.addEventListener("loadedmetadata", () => (video.currentTime = at), { once: true });
      }
      if (wasPlaying) video.play().catch(() => {});
      setAttachedFor(url);
    };

    // Safari and iOS read HLS themselves.
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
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
    } else {
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) {
            fallBack();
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
          hls.attachMedia(video);
          hls.loadSource(hlsUrl);
          destroy = () => hls.destroy();
          setAttachedFor(url);
        })
        .catch(() => fallBack());
    }

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [videoRef, url, hlsUrl]);

  return {
    src: hlsUrl ? undefined : url,
    ready: !hlsUrl || attachedFor === url,
  };
}
