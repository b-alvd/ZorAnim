import { db } from "@/db";
import { sql } from "drizzle-orm";

// Members' views counted like guests' ones: every playback of 10 s or more,
// at most once per viewer and content every 12 hours. Until now a member
// counted once ever (watch_history), so the counter starts from that.
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working if the code is deployed before this migration runs.
async function main() {
  try {
    await db.run(sql.raw("ALTER TABLE films ADD COLUMN member_view_count integer NOT NULL DEFAULT 0"));
    const result = await db.run(sql`
      UPDATE films SET member_view_count = (SELECT count(*) FROM watch_history w WHERE w.film_id = films.id)
    `);
    console.log(`films.member_view_count: column added, ${result.rowsAffected} film(s) initialised from watch history`);
  } catch (e) {
    const message = e instanceof Error ? `${e.message} ${e.cause instanceof Error ? e.cause.message : ""}` : String(e);
    if (!/duplicate column name/i.test(message)) throw e;
    console.log("films.member_view_count: column already exists, skipping");
  }
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
