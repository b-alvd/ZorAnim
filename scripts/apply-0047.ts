import { db } from "@/db";
import { sql } from "drizzle-orm";

// Who in a studio worked on each of its projects (a film, or a whole series).
// One row per project; no row = the whole studio is credited (as before).
// user_ids is a JSON array of account ids (owner and members).
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working if the code is deployed before this migration runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS studio_project_credits (
      studio_id text NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
      project_key text NOT NULL,
      user_ids text NOT NULL DEFAULT '[]',
      updated_at text NOT NULL DEFAULT (current_timestamp),
      PRIMARY KEY (studio_id, project_key)
    )
  `);
  console.log("studio_project_credits: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
