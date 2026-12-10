import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { artists, studioMembers, studios, users } from "@/db/schema";
import { and, eq, or } from "drizzle-orm";

// Adds an artist to a studio as an active member (no invitation to accept).
// The studio can be given by id or by exact name; the artist by artist id
// (or by user id).
//
// Usage (dry run by default, --apply to write):
//   npx tsx --env-file=.env.prod scripts/add-studio-member.ts "Studio ZorAnim" <artist-id>
//   npx tsx --env-file=.env.prod scripts/add-studio-member.ts "Studio ZorAnim" <artist-id> --apply

async function main() {
  const [studioRef, artistRef] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const apply = process.argv.includes("--apply");
  if (!studioRef || !artistRef) {
    console.error('Usage: scripts/add-studio-member.ts "<nom ou id du studio>" <id de l\'artiste> [--apply]');
    process.exit(1);
  }

  const studioRows = await db
    .select({ id: studios.id, name: studios.name })
    .from(studios)
    .where(or(eq(studios.id, studioRef), eq(studios.name, studioRef)));
  if (studioRows.length !== 1) {
    console.error(studioRows.length ? `Plusieurs studios s'appellent "${studioRef}" : donne son id.` : `Aucun studio "${studioRef}".`);
    if (!studioRows.length) {
      const all = await db.select({ id: studios.id, name: studios.name }).from(studios);
      console.error("Studios existants :\n" + all.map((s) => `  ${s.name}  (${s.id})`).join("\n"));
    }
    process.exit(1);
  }
  const studio = studioRows[0];

  const [artist] = await db
    .select({ id: artists.id, name: artists.name, userId: artists.userId })
    .from(artists)
    .where(or(eq(artists.id, artistRef), eq(artists.userId, artistRef)));
  let userId = artist?.userId ?? null;
  let label = artist ? `${artist.name} (artiste ${artist.id})` : "";
  if (!artist) {
    const [user] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, artistRef));
    if (user) {
      userId = user.id;
      label = `${user.name ?? "?"} (compte ${user.id})`;
    }
  }
  if (!userId) {
    console.error(artist ? `L'artiste ${artist.name} n'est lié à aucun compte : impossible de l'ajouter.` : `Aucun artiste ni compte avec l'id ${artistRef}.`);
    process.exit(1);
  }

  const [existing] = await db
    .select({ id: studioMembers.id, status: studioMembers.status })
    .from(studioMembers)
    .where(and(eq(studioMembers.studioId, studio.id), eq(studioMembers.userId, userId)));

  console.log(`Studio  : ${studio.name} (${studio.id})`);
  console.log(`Artiste : ${label}`);
  if (existing?.status === "active") {
    console.log("Déjà membre actif du studio : rien à faire.");
    return;
  }
  console.log(existing ? `Statut actuel : ${existing.status} → passera à "active".` : "Pas encore membre → sera ajouté comme membre actif.");

  if (!apply) {
    console.log("\nSimulation : rien n'a été modifié. Relance avec --apply pour appliquer.");
    return;
  }

  if (existing) {
    await db.update(studioMembers).set({ status: "active" }).where(eq(studioMembers.id, existing.id));
  } else {
    await db.insert(studioMembers).values({ id: randomUUID(), studioId: studio.id, userId, status: "active" });
  }
  console.log(`\nFait : ${label} est membre de ${studio.name}.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
