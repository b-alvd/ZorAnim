import { db } from "@/db";
import { sql } from "drizzle-orm";

// Shows which contents use a video address (or part of one).
//   npx tsx --env-file=.env.prod scripts/find-video-url.ts xycrvjkolzgzwqijxpha
async function main() {
  const needle = process.argv[2];
  if (!needle) {
    console.error("Donne l'adresse de la vidéo, ou un morceau (par exemple son nom de fichier).");
    process.exit(1);
  }
  const like = `%${needle}%`;
  const films = await db.all(sql`
    SELECT id, title, series_title AS series, season_number AS saison, episode_number AS episode, 'vidéo' AS champ FROM films WHERE video_url LIKE ${like}
    UNION ALL
    SELECT id, title, series_title, season_number, episode_number, 'teaser' FROM films WHERE teaser_video_url LIKE ${like}`);
  const trailers = await db.all(sql`
    SELECT id, title, series_title AS series, film_id FROM trailers WHERE video_url LIKE ${like}`);
  const submissions = await db.all(sql`
    SELECT id, title, status, 'vidéo' AS champ FROM film_submissions WHERE video_url LIKE ${like}
    UNION ALL
    SELECT id, title, status, 'teaser' FROM film_submissions WHERE teaser_video_url LIKE ${like}`);
  console.log("Films / épisodes :", films.length ? films : "aucun");
  console.log("Bandes-annonces :", trailers.length ? trailers : "aucune");
  console.log("Propositions :", submissions.length ? submissions : "aucune");
  process.exit(0);
}

main();
