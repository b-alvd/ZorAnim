import { db } from "@/db";
import { sql } from "drizzle-orm";

// Detailed credits of a project (a film, or a whole series): who did what
// (réalisation, animation, musique…), shown on its sheet. A project's key is
// its series title, else the film id (series titles are unique on the site).
// credits = JSON [{ role, name, artistId }]; artistId links to a ZorAnim
// artist page when the person has one.
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working before this runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS project_credits (
      project_key text PRIMARY KEY,
      credits text NOT NULL,
      updated_at text NOT NULL DEFAULT (current_timestamp)
    )
  `);
  console.log("project_credits: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
