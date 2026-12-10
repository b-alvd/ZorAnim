import { PRIVATE_PAGE, fullTitle } from "@/lib/seo";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  getBanner,
  getPortfolioUrl,
  getCategories,
  getCreatorStats,
  getFilmEngagement,
  getFilmsByArtist,
  getFilmsByStudio,
  getPendingSubmissionsWithRelease,
  getStudioCreditMembers,
  getStudioProjectCredits,
  getStudiosOwnedBy,
  getUserIdentities,
} from "@/db/queries";
import { mergeCategories } from "@/lib/categories";
import { isAnnouncement, isReleased } from "@/lib/series";
import CreatorSpace, { type ContentStatus, type IdentityData } from "./CreatorSpace";
import styles from "./mon-espace.module.css";

// Release status computed on the server, where reading the clock is fine.
function statusOf(film: Parameters<typeof isReleased>[0]): ContentStatus {
  if (isAnnouncement(film)) return "announcement";
  return isReleased(film) ? "online" : "soon";
}

export const metadata = { ...PRIVATE_PAGE, title: fullTitle("Espace créateur") };

export default async function MonEspacePage({
  searchParams,
}: {
  searchParams: Promise<{ profil?: string; proposer?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  const { profil, proposer } = await searchParams;

  const [identities, existingCategories, pending, owned] = await Promise.all([
    getUserIdentities(user.id),
    getCategories(),
    getPendingSubmissionsWithRelease(user.id),
    getStudiosOwnedBy(user.id),
  ]);
  const ownedIds = new Set(owned.map((s) => s.id));
  const categories = mergeCategories(existingCategories);

  if (identities.length === 0) {
    return (
      <main className={styles.page}>
        <div className={styles.emptyHero}>
          <h1 className={styles.title}>Espace créateur</h1>
          <p className={styles.subtitle}>
            Publie tes animations, suis leurs vues et gère ton profil d&apos;artiste ou ton studio.
          </p>
          <Link href="/devenir-artiste" className={styles.primaryBtn}>
            Devenir artiste
          </Link>
        </div>
      </main>
    );
  }

  const data: IdentityData[] = await Promise.all(
    identities.map(async (identity) => {
      const films = identity.isStudio ? await getFilmsByStudio(identity.id) : await getFilmsByArtist(identity.id);
      const kind = identity.isStudio ? "studio" : "artist";
      // The studio's owner chooses who worked on each project.
      const canChooseTeam = identity.isStudio && ownedIds.has(identity.id);
      const [engagement, banner, portfolioUrl, members, credits, stats] = await Promise.all([
        getFilmEngagement(films.map((f) => f.id)),
        getBanner(kind, identity.id),
        getPortfolioUrl(kind, identity.id),
        canChooseTeam ? getStudioCreditMembers(identity.id) : Promise.resolve(null),
        canChooseTeam ? getStudioProjectCredits([identity.id]) : Promise.resolve(null),
        getCreatorStats(films.map((f) => f.id)),
      ]);
      // An announcement has no video of its own: what people watch is its
      // trailers, counted apart (trailers.views). Shown on its row, but kept
      // out of the content views and every total.
      const withTrailers = new Map<string, { views: number; comments: number; trailerViews?: number }>(engagement);
      for (const f of films) {
        if (f.episodeKind !== "announcement") continue;
        const e = engagement.get(f.id) ?? { views: 0, comments: 0 };
        withTrailers.set(f.id, { ...e, trailerViews: f.trailers.reduce((n, t) => n + t.views, 0) });
      }
      return {
        identity,
        films,
        engagement: Object.fromEntries(withTrailers),
        banner,
        portfolioUrl,
        stats,
        team: members
          ? { members, credits: Object.fromEntries(credits?.get(identity.id) ?? new Map<string, string[]>()) }
          : null,
        status: Object.fromEntries(films.map((f) => [f.id, statusOf(f)])),
      };
    }),
  );

  return (
    <main className={styles.page}>
      <CreatorSpace
        data={data}
        identities={identities}
        categories={categories}
        initialIdentityId={profil ?? identities[0].id}
        pending={pending}
        openProposal={proposer === "1"}
      />
    </main>
  );
}
