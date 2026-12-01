import { getFilms } from "@/db/queries";
import { ADVENT } from "@/lib/advent";

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

// Link to the trailer announced by the calendar: the first trailer of the
// series or film named `ADVENT.trailerFor`, once it has been posted on the
// site. Null until then.
export async function getAdventTrailerHref(): Promise<string | null> {
  const name = normalize(ADVENT.trailerFor);
  const films = await getFilms();
  const film = films.find((f) => normalize(f.seriesTitle ?? f.title) === name && f.trailers.length > 0);
  if (!film) return null;
  return `/watch/${film.id}?autoplay=1&variant=teaser&trailer=${film.trailers[0].id}`;
}
