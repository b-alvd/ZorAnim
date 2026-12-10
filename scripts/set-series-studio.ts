import { db } from "@/db";
import { films, studios } from "@/db/schema";
import { eq, like } from "drizzle-orm";

// Gives every episode (and announcement fiche) of a series to a studio.
// A studio's content has `studio_id` set and `artist_id` empty, like content
// published from the studio's own space.
//
// Usage (dry run by default, --apply to write):
//   npx tsx --env-file=.env.prod scripts/set-series-studio.ts "Project Ø" <studio-id>
//   npx tsx --env-file=.env.prod scripts/set-series-studio.ts "Project Ø" <studio-id> --apply

async function main() {
  const [seriesTitle, studioId] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const apply = process.argv.includes("--apply");
  if (!seriesTitle || !studioId) {
    console.error('Usage: scripts/set-series-studio.ts "<titre de la série>" <id du studio> [--apply]');
    process.exit(1);
  }

  const [studio] = await db.select({ id: studios.id, name: studios.name }).from(studios).where(eq(studios.id, studioId));
  if (!studio) {
    console.error(`Aucun studio avec l'id ${studioId}.`);
    process.exit(1);
  }

  const episodes = await db
    .select({
      id: films.id,
      title: films.title,
      season: films.seasonNumber,
      episode: films.episodeNumber,
      artistId: films.artistId,
      studioId: films.studioId,
    })
    .from(films)
    .where(eq(films.seriesTitle, seriesTitle));

  if (episodes.length === 0) {
    const close = await db
      .selectDistinct({ seriesTitle: films.seriesTitle })
      .from(films)
      .where(like(films.seriesTitle, `%${seriesTitle.slice(0, 5)}%`));
    console.error(`Aucun épisode pour la série "${seriesTitle}".`);
    if (close.length) console.error("Séries proches :", close.map((c) => `"${c.seriesTitle}"`).join(", "));
    process.exit(1);
  }

  console.log(`Studio : ${studio.name} (${studio.id})`);
  console.log(`Série "${seriesTitle}" : ${episodes.length} fiche(s)`);
  for (const e of episodes) {
    const now = e.studioId ? `studio ${e.studioId}` : `artiste ${e.artistId}`;
    const tag = e.season || e.episode ? `S${e.season ?? 1}E${e.episode ?? "?"}` : "fiche";
    console.log(`  ${tag.padEnd(6)} ${e.title}  (actuellement : ${now})${e.studioId === studio.id && !e.artistId ? "  déjà OK" : ""}`);
  }

  if (!apply) {
    console.log("\nSimulation : rien n'a été modifié. Relance avec --apply pour appliquer.");
    return;
  }

  await db.update(films).set({ studioId: studio.id, artistId: null }).where(eq(films.seriesTitle, seriesTitle));
  console.log(`\nFait : ${episodes.length} fiche(s) attribuée(s) à ${studio.name}.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
