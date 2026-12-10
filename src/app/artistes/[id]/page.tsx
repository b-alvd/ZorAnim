import { SITE, fullTitle, seo, shortDescription } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArtistProfile from "@/components/ArtistProfile/ArtistProfile";
import FollowButton from "@/components/FollowButton/FollowButton";
import {
  getBanner,
  getPortfolioUrl,
  getArtist,
  getArtists,
  getArtistStudioCredit,
  getArtistStudios,
  getFavoriteFilmIds,
  getFilmsByArtist,
  getFilmsByStudio,
  getFollowState,
  getArtistByUserId,
  getWatchedFilmIds,
} from "@/db/queries";
import { getCurrentUser } from "@/lib/auth/current-user";

export async function generateStaticParams() {
  const artists = await getArtists();
  return artists.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const artist = await getArtist(id);
  if (!artist) return { title: fullTitle("Artiste introuvable"), robots: { index: false } };

  return seo({
    title: fullTitle(`${artist.name}, artiste`),
    description: shortDescription(artist.bio || `Les animations de ${artist.name} sur ${SITE.name}.`),
    path: `/artistes/${artist.id}`,
    image: artist.avatar,
    type: "profile",
  });
}

export default async function ArtistPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();

  const { id } = await params;
  const artist = await getArtist(id);
  if (!artist) notFound();
  const [banner, portfolioUrl] = await Promise.all([
    getBanner("artist", artist.id),
    getPortfolioUrl("artist", artist.id),
  ]);

  const [ownFilms, favoriteIds, watchedIds, artistStudios, isCredited] = await Promise.all([
    getFilmsByArtist(artist.id),
    user ? getFavoriteFilmIds(user.id) : Promise.resolve(new Set<string>()),
    user ? getWatchedFilmIds(user.id) : Promise.resolve(new Set<string>()),
    getArtistStudios(artist.id),
    getArtistStudioCredit(artist.id),
  ]);
  const [follow, ownArtist] = await Promise.all([
    getFollowState(user?.id ?? null, "artist", artist.id),
    user ? getArtistByUserId(user.id) : Promise.resolve(undefined),
  ]);
  const isOwnPage = ownArtist?.id === artist.id;

  // Studio projects only where the studio's owner credited this artist (or
  // hasn't chosen a team yet).
  const studioFilms = (await Promise.all(artistStudios.map((s) => getFilmsByStudio(s.id)))).flat().filter(isCredited);
  const artistFilms = [...ownFilms, ...studioFilms];

  return (
    <ArtistProfile
      banner={banner}
      portfolioUrl={portfolioUrl}
      artist={artist}
      artistFilms={artistFilms}
      favoriteIds={favoriteIds}
      watchedIds={watchedIds}
      studios={artistStudios}
      followButton={
        isOwnPage ? undefined : (
          <FollowButton
            kind="artist"
            targetId={artist.id}
            initialFollowing={follow.following}
            initialCount={follow.count}
            isLoggedIn={!!user}
          />
        )
      }
    />
  );
}
