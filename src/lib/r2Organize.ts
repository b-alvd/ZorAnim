import { after } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { copyObject, deleteObject, keyFromPublicUrl, r2Config, readableName, type R2Config } from "@/lib/r2";

// Files every video of the R2 bucket by creator and project, so the R2
// dashboard reads like the site:
//
//   <Studio or artist>/<Series>/S1E4 - <Episode title>.mp4
//   <Studio or artist>/<Series>/Bande-annonce - <Title>.mp4
//   <Studio or artist>/<Film>/<Film>.mp4  (+ "Teaser.mp4")
//   Propositions/<Title> - <id>.mp4      (proposals not on the site)
//
// Moves the files (copy, then delete) and updates the addresses in the
// database. Files already in place stay, so it can run after every save.

const COLUMNS = [
  ["films", "video_url"],
  ["films", "teaser_video_url"],
  ["film_submissions", "video_url"],
  ["film_submissions", "teaser_video_url"],
  ["trailers", "video_url"],
] as const;

type FilmRow = {
  id: string;
  title: string;
  series: string | null;
  season: number | null;
  episode: number | null;
  kind: string;
  artist_id: string | null;
  studio_id: string | null;
  video_url: string;
  teaser_video_url: string | null;
};

const q = (value: string) => `'${value.replace(/'/g, "''")}'`;


export type VideoMove = { url: string; from: string; to: string };

// Where uploads land before being filed (see api/upload). Files there are
// copied, not moved: a form still open with the old address keeps working,
// and an R2 lifecycle rule deletes this folder's files after 30 days (along
// with uploads never saved).
export const UPLOADS_PREFIX = "Nouveaux envois/";

// What would move where, without touching anything.
export async function planR2Videos(cfg: R2Config): Promise<{ total: number; moves: VideoMove[] }> {
  const names = new Map<string, string>();
  for (const r of (await db.all(sql`SELECT id, name FROM artists UNION ALL SELECT id, name FROM studios`)) as {
    id: string;
    name: string;
  }[]) {
    names.set(r.id, r.name);
  }
  const films = (await db.all(sql`
    SELECT id, title, series_title AS series, season_number AS season, episode_number AS episode,
           episode_kind AS kind, artist_id, studio_id, video_url, teaser_video_url
    FROM films ORDER BY series_title, season_number, episode_number`)) as FilmRow[];
  const trailers = (await db.all(sql`SELECT id, title, series_title AS series, film_id, video_url FROM trailers`)) as {
    id: string;
    title: string;
    series: string | null;
    film_id: string | null;
    video_url: string;
  }[];
  const submissions = (await db.all(sql`SELECT id, title, video_url, teaser_video_url FROM film_submissions`)) as {
    id: string;
    title: string;
    video_url: string;
    teaser_video_url: string | null;
  }[];

  const ownerOf = (f: FilmRow) =>
    readableName((f.studio_id && names.get(f.studio_id)) || (f.artist_id && names.get(f.artist_id)) || "", "Sans créateur");
  const seriesOwner = new Map<string, string>();
  for (const f of films) if (f.series && !seriesOwner.has(f.series)) seriesOwner.set(f.series, ownerOf(f));
  const filmsById = new Map(films.map((f) => [f.id, f]));

  // Where each video should be (first come wins: an accepted proposal shares
  // its address with the film it became).
  const wanted = new Map<string, string>();
  const want = (url: string | null, folder: string, file: string) => {
    if (!url || wanted.has(url)) return;
    const key = keyFromPublicUrl(cfg, url);
    if (!key) return;
    const ext = key.match(/\.[a-z0-9]+$/i)?.[0].toLowerCase() ?? ".mp4";
    wanted.set(url, `${folder}/${readableName(file)}${ext}`);
  };

  for (const f of films) {
    if (f.series) {
      const folder = `${seriesOwner.get(f.series)}/${readableName(f.series)}`;
      const tag = f.kind === "announcement" ? "Annonce" : `S${f.season ?? 1}E${f.episode ?? 1}`;
      want(f.video_url, folder, `${tag} - ${f.title}`);
      want(f.teaser_video_url, folder, `${tag} - ${f.title} (teaser)`);
    } else {
      const folder = `${ownerOf(f)}/${readableName(f.title)}`;
      want(f.video_url, folder, f.title);
      want(f.teaser_video_url, folder, "Teaser");
    }
  }
  for (const t of trailers) {
    const film = t.film_id ? filmsById.get(t.film_id) : undefined;
    const folder = t.series
      ? `${seriesOwner.get(t.series) ?? "Sans créateur"}/${readableName(t.series)}`
      : film
        ? `${ownerOf(film)}/${readableName(film.title)}`
        : "Sans créateur";
    want(t.video_url, folder, `Bande-annonce - ${t.title}`);
  }
  for (const s of submissions) {
    want(s.video_url, "Propositions", `${s.title} - ${s.id.slice(0, 8)}`);
    want(s.teaser_video_url, "Propositions", `${s.title} (teaser) - ${s.id.slice(0, 8)}`);
  }

  // Two videos can't share a name: the second gets " (2)", and so on.
  const taken = new Set<string>();
  const moves: { url: string; from: string; to: string }[] = [];
  for (const [url, target] of wanted) {
    const from = keyFromPublicUrl(cfg, url)!;
    let to = target;
    for (let n = 2; taken.has(to); n++) to = target.replace(/(\.[a-z0-9]+)$/i, ` (${n})$1`);
    taken.add(to);
    if (from !== to) moves.push({ url, from, to });
  }

  return { total: wanted.size, moves };
}

export async function moveR2Video(cfg: R2Config, m: VideoMove): Promise<void> {
  await copyObject(cfg, m.from, m.to);
  const target = `${cfg.publicUrl}/${m.to.split("/").map(encodeURIComponent).join("/")}`;
  for (const [table, column] of COLUMNS) {
    await db.run(sql.raw(`UPDATE ${table} SET ${column} = ${q(target)} WHERE ${column} = ${q(m.url)}`));
  }
  if (!m.from.startsWith(UPLOADS_PREFIX)) await deleteObject(cfg, m.from);
}

let running: Promise<void> | null = null;

// Called after a save that may bring or rename a video: files them once the
// response is sent (nothing happens without R2). Never fails the save.
export function tidyR2VideosLater() {
  const cfg = r2Config();
  if (!cfg) return;
  after(async () => {
    // One pass at a time; a save during a pass waits for it, then runs its own.
    while (running) await running;
    running = (async () => {
      try {
        const { moves } = await planR2Videos(cfg);
        for (const m of moves) {
          await moveR2Video(cfg, m).catch((err) => console.error("[r2] rangement", m.from, err));
        }
      } catch (err) {
        console.error("[r2] rangement", err);
      }
    })();
    await running;
    running = null;
  });
}
