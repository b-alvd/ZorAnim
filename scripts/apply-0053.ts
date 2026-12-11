import { db } from "@/db";
import { sql } from "drizzle-orm";

// "Me prévenir" on upcoming contents. A reminder is for a project (series
// title, else film id) and fires once, the first time something of it
// becomes watchable after the reminder was set (premiere going live,
// release, new episode); it is then deleted.
// email_opt_outs: members who don't want reminder emails (the site
// notification still comes).
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working before this runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS content_reminders (
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_key text NOT NULL,
      created_at text NOT NULL,
      PRIMARY KEY (user_id, project_key)
    )
  `);
  await db.run(sql`CREATE INDEX IF NOT EXISTS content_reminders_project ON content_reminders (project_key)`);
  console.log("content_reminders: ready");
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS email_opt_outs (
      user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      created_at text NOT NULL DEFAULT (current_timestamp)
    )
  `);
  console.log("email_opt_outs: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
