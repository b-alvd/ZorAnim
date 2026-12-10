import { db } from "@/db";
import { sql } from "drizzle-orm";
import { requestHlsStream } from "@/lib/storage";

// Asks Cloudinary to build the adaptive stream (HLS) of every video already
// on the site. New uploads get theirs automatically; this is for the older
// ones. Runs in the background on Cloudinary's side: a long video can take a
// few minutes, and until then the player reads the original file.
// Dry run by default (lists the videos); --apply sends the requests.
//
//   npx tsx --env-file=.env.prod scripts/prepare-hls.ts           (list)
//   npx tsx --env-file=.env.prod scripts/prepare-hls.ts --apply   (prepare)
//
// Needs CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET
// of the account hosting the videos. If they're only in .env.local, load it
// first: the last file wins, so the database stays the one of .env.prod.
//   npx tsx --env-file=.env.local --env-file=.env.prod scripts/prepare-hls.ts --apply

const CLOUDINARY_VIDEO = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/video\/upload\/(.+)$/;

function cloudOf(url: string): string | null {
  return CLOUDINARY_VIDEO.exec(url.split("?")[0])?.[1] ?? null;
}

// .../video/upload/[transformations/]v123/folder/id.mp4 → folder/id
function publicIdOf(url: string): string | null {
  const match = CLOUDINARY_VIDEO.exec(url.split("?")[0]);
  if (!match) return null;
  const rest = match[2];
  const version = rest.search(/(^|\/)v\d+\//);
  const path = version >= 0 ? rest.slice(version).replace(/^\/?v\d+\//, "") : rest;
  return path.replace(/\.[a-z0-9]+$/i, "") || null;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const urls = new Set<string>();
  const add = (rows: { u: string | null }[]) => rows.forEach((r) => r.u && urls.add(r.u));
  add(await db.all(sql`SELECT video_url AS u FROM films`));
  add(await db.all(sql`SELECT teaser_video_url AS u FROM films`));
  try {
    add(await db.all(sql`SELECT video_url AS u FROM trailers`));
  } catch {
    // No trailers table yet.
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const missing = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].filter((k) => !process.env[k]);
  const clouds = new Set([...urls].map(cloudOf).filter((c): c is string => !!c));
  // Only the videos of the account whose keys are given can be prepared.
  const ids = [
    ...new Set(
      [...urls]
        .filter((u) => !cloudName || cloudOf(u) === cloudName)
        .map(publicIdOf)
        .filter((id): id is string => !!id)
    ),
  ];
  console.log(`${ids.length} vidéo(s) Cloudinary trouvée(s) sur ${urls.size} lien(s).`);
  if (cloudName && [...clouds].some((c) => c !== cloudName)) {
    console.log(
      `Attention : des vidéos sont sur un autre compte Cloudinary que celui des clés (${[...clouds].filter((c) => c !== cloudName).length} compte(s)), elles sont ignorées.`
    );
  }
  if (!apply) {
    for (const id of ids) console.log(`  ${id}`);
    console.log("Ajoute --apply pour lancer la préparation.");
    return;
  }

  if (missing.length) {
    console.error(
      `Il manque ${missing.join(", ")}. Ajoute-les à ce fichier d'environnement, ou charge d'abord celui qui les a :\n  npx tsx --env-file=.env.local --env-file=.env.prod scripts/prepare-hls.ts --apply`
    );
    process.exitCode = 1;
    return;
  }

  let ok = 0;
  for (const id of ids) {
    const result = await requestHlsStream(id);
    if (result.ok) ok++;
    console.log(`${result.ok ? "ok    " : "ÉCHEC "} ${id}${result.error ? ` (${result.error})` : ""}`);
  }
  console.log(`${ok}/${ids.length} demande(s) envoyée(s). Cloudinary prépare les flux en arrière-plan.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
