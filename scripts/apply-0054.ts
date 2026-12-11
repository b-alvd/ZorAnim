import { db } from "@/db";
import { sql } from "drizzle-orm";

// Emails for everything:
// - email_category_opt_outs: kinds of emails a member turned off (see
//   lib/email/categories). email_opt_outs (0053) still turns them all off.
// - password_resets: "Mot de passe oublié" links. Only a hash of the token
//   is kept; a link works once, for an hour.
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working before this runs.
async function main() {
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS email_category_opt_outs (
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category text NOT NULL,
      PRIMARY KEY (user_id, category)
    )
  `);
  console.log("email_category_opt_outs: ready");
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at text NOT NULL,
      used_at text,
      created_at text NOT NULL DEFAULT (current_timestamp)
    )
  `);
  await db.run(sql`CREATE INDEX IF NOT EXISTS password_resets_user ON password_resets (user_id)`);
  console.log("password_resets: ready");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
