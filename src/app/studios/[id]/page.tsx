import { SITE, fullTitle, seo, shortDescription } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArtistProfile from "@/components/ArtistProfile/ArtistProfile";
import FollowButton from "@/components/FollowButton/FollowButton";
import RequestToJoinButton from "@/components/RequestToJoinButton/RequestToJoinButton";
import {
  getBanner,
  getPortfolioUrl,
  getArtistByUserId,
  getFavoriteFilmIds,
  getFilmsByStudio,
  getFollowState,
  getStudio,
  getStudioMembershipStatus,
  getStudios,
  getWatchedFilmIds,
} from "@/db/queries";
import { getCurrentUser } from "@/lib/auth/current-user";

export async function generateStaticParams() {
  const studioList = await getStudios();
  return studioList.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const studio = await getStudio(id);
  if (!studio) return { title: fullTitle("Studio introuvable"), robots: { index: false } };

  return seo({
    title: fullTitle(studio.name),
    description: shortDescription(studio.bio || `Les animations du studio ${studio.name} sur ${SITE.name}.`),
    path: `/studios/${studio.id}`,
    image: studio.avatar,
    type: "profile",
  });
}

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();

  const { id } = await params;
  const studio = await getStudio(id);
  if (!studio) notFound();
  const [banner, portfolioUrl] = await Promise.all([
    getBanner("studio", studio.id),
    getPortfolioUrl("studio", studio.id),
  ]);

  const [studioFilms, favoriteIds, watchedIds, personalArtist, membershipStatus] = await Promise.all([
    getFilmsByStudio(studio.id),
    user ? getFavoriteFilmIds(user.id) : Promise.resolve(new Set<string>()),
    user ? getWatchedFilmIds(user.id) : Promise.resolve(new Set<string>()),
    user ? getArtistByUserId(user.id) : Promise.resolve(undefined),
    user ? getStudioMembershipStatus(studio.id, user.id) : Promise.resolve(null),
  ]);
  // Its own team can follow it too, to hear about what teammates publish.
  const follow = await getFollowState(user?.id ?? null, "studio", studio.id);

  return (
    <ArtistProfile
      banner={banner}
      portfolioUrl={portfolioUrl}
      artist={studio}
      artistFilms={studioFilms}
      favoriteIds={favoriteIds}
      watchedIds={watchedIds}
      followButton={
        <FollowButton
          kind="studio"
          targetId={studio.id}
          initialFollowing={follow.following}
          initialCount={follow.count}
          isLoggedIn={!!user}
        />
      }
      joinButton={
        <RequestToJoinButton
          studioId={studio.id}
          isLoggedIn={!!user}
          hasArtistProfile={!!personalArtist}
          membershipStatus={membershipStatus}
        />
      }
    />
  );
}
