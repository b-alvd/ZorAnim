import { db } from "@/db";
import { sql } from "drizzle-orm";

// Views per content and per day (Paris date), for the creators' statistics:
// views over time, and how much of the video is watched (completion).
// completion_sum / completion_n = average share watched; finished = viewings
// that reached 90 %. Starts empty: earlier views have no date.
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working if the code is deployed before this migration runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS film_view_days (
      film_id text NOT NULL REFERENCES films(id) ON DELETE CASCADE,
      day text NOT NULL,
      member_views integer NOT NULL DEFAULT 0,
      guest_views integer NOT NULL DEFAULT 0,
      completion_sum real NOT NULL DEFAULT 0,
      completion_n integer NOT NULL DEFAULT 0,
      finished integer NOT NULL DEFAULT 0,
      PRIMARY KEY (film_id, day)
    )
  `);
  await db.run(sql`CREATE INDEX IF NOT EXISTS film_view_days_day ON film_view_days (day)`);
  console.log("film_view_days: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
