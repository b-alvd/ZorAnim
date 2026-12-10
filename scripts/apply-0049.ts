import { db } from "@/db";
import { sql } from "drizzle-orm";

// Following an artist or a studio: one row per follower and creator. The
// followers get a notification when the creator's new content is accepted.
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working if the code is deployed before this migration runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS follows (
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind text NOT NULL,
      target_id text NOT NULL,
      created_at text NOT NULL DEFAULT (current_timestamp),
      PRIMARY KEY (user_id, kind, target_id)
    )
  `);
  await db.run(sql`CREATE INDEX IF NOT EXISTS follows_target ON follows (kind, target_id)`);
  console.log("follows: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
