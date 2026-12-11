import { R2_ENV_VARS, r2Config } from "@/lib/r2";
import { moveR2Video, planR2Videos } from "@/lib/r2Organize";

// Files every video of the R2 bucket by creator and project (see
// lib/r2Organize). The site already does it after each save; this is for
// everything at once, or after renaming a studio or an artist.
// Dry run by default; --apply moves.
//
//   npx tsx --env-file=.env.local --env-file=.env.prod scripts/organize-r2-videos.ts
//   npx tsx --env-file=.env.local --env-file=.env.prod scripts/organize-r2-videos.ts --apply

async function main() {
  const apply = process.argv.includes("--apply");
  const cfg = r2Config();
  if (!cfg) {
    console.error(`Variables manquantes : ${R2_ENV_VARS.filter((n) => !process.env[n]).join(", ")}.`);
    process.exit(1);
  }
  const { total, moves } = await planR2Videos(cfg);
  console.log(`${total} vidéo(s) sur R2, ${moves.length} à ranger.`);
  let failed = 0;
  for (const m of moves) {
    if (!apply) {
      console.log(`  ${m.from}\n    → ${m.to}`);
      continue;
    }
    try {
      await moveR2Video(cfg, m);
      console.log(`  OK     ${m.to}`);
    } catch (err) {
      failed++;
      console.log(`  ÉCHEC  ${m.from} : ${err instanceof Error ? err.message : err}`);
    }
  }
  if (!apply) console.log("\nRien n'a été déplacé. Relance avec --apply pour ranger.");
  else console.log(`\n${moves.length - failed} vidéo(s) rangée(s), ${failed} échec(s).`);
  process.exit(failed ? 1 : 0);
}

main();
