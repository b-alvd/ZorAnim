import { db } from "@/db";
import { sql } from "drizzle-orm";
import { objectExists, publicUrlFor, putObject, R2_ENV_VARS, r2Config } from "@/lib/r2";

// Copies every video hosted on Cloudinary to Cloudflare R2, then points the
// site at the copies. Images stay on Cloudinary. The Cloudinary files are
// left untouched (delete them by hand once everything plays from R2).
// Dry run by default (lists the videos); --apply copies and updates.
// Can be run again: videos already copied are not sent twice.
//
//   npx tsx --env-file=.env.prod scripts/migrate-videos-r2.ts
//   npx tsx --env-file=.env.prod scripts/migrate-videos-r2.ts --apply
//
// Needs the R2_* variables (see lib/r2). If they're only in .env.local, load
// it first: the last file wins, so the database stays the one of .env.prod.
//   npx tsx --env-file=.env.local --env-file=.env.prod scripts/migrate-videos-r2.ts --apply

// Every column holding a video address.
const COLUMNS = [
  ["films", "video_url"],
  ["films", "teaser_video_url"],
  ["film_submissions", "video_url"],
  ["film_submissions", "teaser_video_url"],
  ["trailers", "video_url"],
] as const;

const CLOUDINARY_VIDEO = /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/(.+)$/;

// .../video/upload/[transformations/]v123/folder/id.mp4 → videos/cloudinary/folder/id.mp4
function keyFor(url: string): string | null {
  const match = CLOUDINARY_VIDEO.exec(url.split("?")[0]);
  if (!match) return null;
  const rest = match[1];
  const version = rest.search(/(^|\/)v\d+\//);
  const path = version >= 0 ? rest.slice(version).replace(/^\/?v\d+\//, "") : rest;
  if (!path) return null;
  return `videos/cloudinary/${/\.[a-z0-9]+$/i.test(path) ? path : `${path}.mp4`}`;
}

const TYPES: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };

async function main() {
  const apply = process.argv.includes("--apply");
  const cfg = r2Config();
  if (!cfg) {
    const missing = R2_ENV_VARS.filter((name) => !process.env[name]);
    console.error(`Variables manquantes : ${missing.join(", ")}.`);
    console.error("Ajoute-les dans .env.local ou .env.prod (voir le message de mise en place).");
    process.exit(1);
  }

  const urls = new Set<string>();
  for (const [table, column] of COLUMNS) {
    const rows = (await db.all(sql.raw(`SELECT ${column} AS u FROM ${table} WHERE ${column} IS NOT NULL`))) as {
      u: string;
    }[];
    rows.forEach((r) => CLOUDINARY_VIDEO.test(r.u) && urls.add(r.u));
  }
  console.log(`${urls.size} vidéo(s) sur Cloudinary.`);

  let done = 0;
  let failed = 0;
  let totalBytes = 0;
  for (const url of urls) {
    const key = keyFor(url);
    if (!key) {
      console.log(`  IGNORÉE (adresse non reconnue) ${url}`);
      continue;
    }
    const target = publicUrlFor(cfg, key);
    if (!apply) {
      console.log(`  ${url}\n    → ${target}`);
      continue;
    }
    try {
      if (!(await objectExists(cfg, key))) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`téléchargement Cloudinary : HTTP ${res.status}`);
        const body = await res.arrayBuffer();
        const ext = key.split(".").pop()!.toLowerCase();
        await putObject(cfg, key, body, res.headers.get("content-type") ?? TYPES[ext] ?? "video/mp4");
        totalBytes += body.byteLength;
      }
      for (const [table, column] of COLUMNS) {
        await db.run(sql.raw(`UPDATE ${table} SET ${column} = '${target.replace(/'/g, "''")}' WHERE ${column} = '${url.replace(/'/g, "''")}'`));
      }
      done++;
      console.log(`  OK     ${key}`);
    } catch (err) {
      failed++;
      console.log(`  ÉCHEC  ${url} : ${err instanceof Error ? err.message : err}`);
    }
  }

  if (!apply) {
    console.log("\nRien n'a été modifié. Relance avec --apply pour copier les vidéos.");
  } else {
    console.log(`\n${done} vidéo(s) migrée(s), ${failed} échec(s), ${(totalBytes / 1e9).toFixed(2)} Go envoyés.`);
  }
  process.exit(failed ? 1 : 0);
}

main();
