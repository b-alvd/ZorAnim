import { db } from "@/db";
import { sql } from "drizzle-orm";

// The team's answer to a content proposal: an optional message to the
// creator when accepting or refusing it, and when the decision was made
// (the creator space lists recent answers). Kept out of the Drizzle schema
// and read with raw SQL, so the site keeps working before this runs.
async function addColumn(statement: ReturnType<typeof sql>, name: string) {
  try {
    await db.run(statement);
    console.log(`${name}: added`);
  } catch (e) {
    const message = e instanceof Error ? `${e.message} ${e.cause instanceof Error ? e.cause.message : ""}` : String(e);
    if (!/duplicate column/i.test(message)) throw e;
    console.log(`${name}: already there`);
  }
}

async function main() {
  await addColumn(sql`ALTER TABLE film_submissions ADD COLUMN review_message text`, "film_submissions.review_message");
  await addColumn(sql`ALTER TABLE film_submissions ADD COLUMN reviewed_at text`, "film_submissions.reviewed_at");
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
