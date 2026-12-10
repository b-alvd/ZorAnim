import { db } from "@/db";
import { sql } from "drizzle-orm";

// Pinned studios: shown first in creator lists, with a badge (pinned_label).
// Kept out of the Drizzle schema and read with raw SQL, so the site keeps
// working if the code is deployed before this migration runs.
//
// Also pins the founding studio, "Studio ZorAnim", if it exists.
// To pin/unpin another studio later:
//   UPDATE studios SET pinned_label = 'Studio fondateur' WHERE id = '...';
//   UPDATE studios SET pinned_label = NULL WHERE id = '...';
const FOUNDER_NAME = "Studio ZorAnim";
const FOUNDER_LABEL = "Studio fondateur";

async function main() {
  try {
    await db.run(sql.raw("ALTER TABLE studios ADD COLUMN pinned_label text"));
    console.log("studios.pinned_label: column added");
  } catch (e) {
    const message = e instanceof Error ? `${e.message} ${e.cause instanceof Error ? e.cause.message : ""}` : String(e);
    if (!/duplicate column name/i.test(message)) throw e;
    console.log("studios.pinned_label: column already exists, skipping");
  }

  const result = await db.run(sql`UPDATE studios SET pinned_label = ${FOUNDER_LABEL} WHERE name = ${FOUNDER_NAME}`);
  console.log(
    result.rowsAffected
      ? `"${FOUNDER_NAME}" pinned as "${FOUNDER_LABEL}"`
      : `No studio named "${FOUNDER_NAME}" found: nothing pinned`
  );
  console.log("done");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
