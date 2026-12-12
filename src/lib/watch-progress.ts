// Rules shared by the player, the API and the "Reprendre" lists.

// Below this, there is nothing worth resuming: the content restarts from 0.
export const MIN_RESUME_SECONDS = 10;

// A content counts as finished when it ended, when less than this remains
// (end credits), or past 97 % of its length.
const END_MARGIN_SECONDS = 20;
const END_RATIO = 0.97;

export function isFinished(position: number, duration: number, ended = false): boolean {
  if (ended) return true;
  if (!duration) return false;
  return duration - position <= END_MARGIN_SECONDS || position / duration >= END_RATIO;
}

// Value stored in watch_history.position_seconds: 0 means finished (or never
// tracked), anything else is where the user stopped, even a few seconds in, so
// "barely started" stays distinct from "finished".
export function storedPosition(position: number, duration: number, ended = false): number {
  if (isFinished(position, duration, ended)) return 0;
  return Math.max(1, Math.round(position));
}

// Exact, not rounded: "Reste 8 min 46 s", "Reste 42 s", "Reste 1 h 05 min 12 s".
export function formatRemaining(seconds: number): string {
  const total = Math.max(1, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `Reste ${h} h ${pad(m)} min${s ? ` ${pad(s)} s` : ""}`;
  if (m > 0) return `Reste ${m} min${s ? ` ${pad(s)} s` : ""}`;
  return `Reste ${s} s`;
}
