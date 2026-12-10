import type { MetadataRoute } from "next";
import { getArtists, getFilms, getStudios } from "@/db/queries";
import { SITE_URL } from "@/lib/seo";
import { splitComingSoon } from "@/lib/series";

// Rebuilt every hour, so new films and creators reach Google quickly.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    "",
    "/catalogue",
    "/nouveautes",
    "/createurs",
    "/devenir-artiste",
    "/creer-un-studio",
    "/soumettre-un-film",
    "/aide",
    "/contact",
    "/mises-a-jour",
    "/conditions-utilisation",
    "/confidentialite",
    "/inscription",
  ];
  const now = new Date();
  const pages: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "" || path === "/nouveautes" || path === "/catalogue" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/catalogue" ? 0.9 : 0.5,
  }));

  try {
    const [films, artists, studios] = await Promise.all([getFilms(), getArtists(), getStudios()]);
    const { released } = splitComingSoon(films);
    for (const f of released) {
      pages.push({ url: `${SITE_URL}/watch/${f.id}`, changeFrequency: "weekly", priority: 0.8 });
    }
    for (const a of artists) {
      pages.push({ url: `${SITE_URL}/artistes/${a.id}`, changeFrequency: "weekly", priority: 0.6 });
    }
    for (const s of studios) {
      pages.push({ url: `${SITE_URL}/studios/${s.id}`, changeFrequency: "weekly", priority: s.pinnedLabel ? 0.7 : 0.6 });
    }
  } catch (e) {
    // The static pages are enough if the database can't be read.
    console.error("sitemap:", e);
  }
  return pages;
}
