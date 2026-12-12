import { db } from "@/db";
import { sql } from "drizzle-orm";

// "Signaler un commentaire": one report per member and comment, until the
// team deletes the comment or dismisses its reports.
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working before this runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS comment_reports (
      comment_id text NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason text NOT NULL,
      details text,
      created_at text NOT NULL,
      PRIMARY KEY (comment_id, user_id)
    )
  `);
  console.log("comment_reports: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
