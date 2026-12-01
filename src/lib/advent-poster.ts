import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { DOORS, GRID_COLS, ROWS } from "@/lib/advent";

// The poster stays out of `public/`: only the pieces of the doors already
// unlocked are ever sent, so it can't be seen ahead of time.
const POSTER_DIR = path.join(process.cwd(), "private", "calendrier");
const POSTER_NAMES = ["affiche.jpg", "affiche.jpeg", "affiche.png", "affiche.webp"];

// The tiles are cached by the browser, keyed by this version: it changes with
// the poster file and with the door layout, so neither change shows stale
// pieces.
const LAYOUT_HASH = createHash("sha1")
  .update(JSON.stringify({ DOORS, GRID_COLS, ROWS }))
  .digest("hex")
  .slice(0, 8);

async function findPoster(): Promise<{ file: string; version: string } | null> {
  for (const name of POSTER_NAMES) {
    const file = path.join(POSTER_DIR, name);
    try {
      const info = await stat(file);
      return { file, version: `${Math.round(info.mtimeMs)}-${LAYOUT_HASH}` };
    } catch {
      // Try the next extension.
    }
  }
  return null;
}

export type PosterInfo = { width: number; height: number; version: string };

export async function getPosterInfo(): Promise<PosterInfo | null> {
  const poster = await findPoster();
  if (!poster) return null;
  const meta = await sharp(poster.file).metadata();
  if (!meta.width || !meta.height) return null;
  return { width: meta.width, height: meta.height, version: poster.version };
}

// The whole poster, as WebP (only served once every door is unlocked).
export async function getFullPoster(): Promise<Buffer | null> {
  const poster = await findPoster();
  if (!poster) return null;
  return sharp(await readFile(poster.file)).webp({ quality: 88 }).toBuffer();
}

// The piece of the poster under a door, as WebP.
export async function getDoorTile(day: number): Promise<Buffer | null> {
  const door = DOORS.find((d) => d.day === day);
  const poster = await findPoster();
  if (!door || !poster) return null;
  const image = sharp(await readFile(poster.file));
  const { width, height } = await image.metadata();
  if (!width || !height) return null;

  const x0 = Math.round((door.col / GRID_COLS) * width);
  const x1 = Math.round(((door.col + door.colSpan) / GRID_COLS) * width);
  const y0 = Math.round((door.row / ROWS) * height);
  const y1 = Math.round(((door.row + door.rowSpan) / ROWS) * height);
  return image
    .extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
    .webp({ quality: 88 })
    .toBuffer();
}
