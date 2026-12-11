import type { Metadata } from "next";

// ─────────────────────────────────────────────────────────────────────────────
// Everything search engines (Google…) and link previews (Discord, X,
// WhatsApp…) show about ZorAnim. Edit the texts here: every page reads them.
// After a deploy, Google takes a few days to a few weeks to update its
// results (faster if you ask for a reindex in Google Search Console).
// ─────────────────────────────────────────────────────────────────────────────

export const SITE = {
  // Name shown above the results by Google ("Vercel" until it reads this).
  name: "ZorAnim",
  // Other names people may search for.
  alternateNames: ["Zor Anim", "ZorAnim streaming"],
  // Short phrase shown after the name on the home page title.
  tagline: "Courts-métrages et séries d'animation indépendants",
  // Default description (home page, and pages without their own).
  description:
    "ZorAnim, la plateforme française de courts-métrages et séries d'animation 2D et 3D créés par des artistes et studios indépendants. Regarde gratuitement, sans compte.",
  // Image shown in link previews (1200×630). Replace the file to change it.
  image: "/og-image.png",
  // Square logo shown by Google for the organization.
  logo: "/logo.png",
  locale: "fr_FR",
  // Public links of ZorAnim (Instagram, YouTube, X, TikTok…), shown to
  // Google as the same organization. Leave empty if none.
  socialLinks: [] as string[],
  // Google Search Console, "Préfixe de l'URL" → "Balise HTML": paste only
  // the code found in content="…" of the tag it gives.
  googleVerification: "",
};

export type PageKey = keyof typeof PAGES;

// Title (shown as "<title> | ZorAnim") and description of each public page.
export const PAGES = {
  catalogue: {
    title: "Catalogue",
    description:
      "Tous les courts-métrages et séries d'animation de ZorAnim : action, fantastique, comédie… À regarder gratuitement, sans compte.",
  },
  nouveautes: {
    title: "Nouveautés",
    description: "Les derniers films et épisodes arrivés sur ZorAnim, et les prochaines sorties.",
  },
  createurs: {
    title: "Créateurs",
    description: "Les artistes indépendants et les studios qui publient leurs animations sur ZorAnim.",
  },
  devenirArtiste: {
    title: "Devenir artiste",
    description: "Tu crées des animations ? Publie tes courts-métrages et séries sur ZorAnim et fais-les découvrir.",
  },
  creerUnStudio: {
    title: "Créer un studio",
    description: "Crée ton studio sur ZorAnim, invite ton équipe et publiez vos animations sous un même nom.",
  },
  soumettreUnFilm: {
    title: "Proposer un film",
    description: "Comment proposer ton court-métrage ou ta série d'animation sur ZorAnim, étape par étape.",
  },
  aide: {
    title: "Aide",
    description: "Les réponses à tes questions sur ZorAnim : regarder, ton compte, publier tes animations.",
  },
  contact: {
    title: "Contact",
    description: "Une question, un souci ou une proposition ? Écris à l'équipe de ZorAnim.",
  },
  misesAJour: {
    title: "Mises à jour",
    description: "Les nouveautés et améliorations du site ZorAnim.",
  },
  conditions: {
    title: "Conditions d'utilisation",
    description: "Les conditions d'utilisation de ZorAnim.",
  },
  confidentialite: {
    title: "Confidentialité",
    description: "Comment ZorAnim protège et utilise tes données.",
  },
  connexion: {
    title: "Connexion",
    description: "Connecte-toi à ZorAnim pour retrouver ta liste, tes notes et ton historique.",
  },
  inscription: {
    title: "Créer un compte",
    description: "Crée ton compte ZorAnim gratuit pour noter, commenter et garder tes favoris.",
  },
} satisfies Record<string, { title: string; description: string }>;

// ─────────────────────────────────────────────────────────────────────────────

// NEXT_PUBLIC_SITE_URL when set; else, on Vercel, the production address
// (also what emails link to, so they never point at localhost).
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

export function fullTitle(title: string): string {
  return `${title} | ${SITE.name}`;
}

export function shortDescription(text: string | null | undefined, max = 160): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return SITE.description;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

// Metadata of a page: title, description, canonical address and link preview.
export function seo({
  title,
  description = SITE.description,
  path,
  image,
  type = "website",
}: {
  title: string;
  description?: string;
  path?: string;
  image?: string | null;
  type?: "website" | "profile" | "video.other";
}): Metadata {
  // Inline (data:) images can't be shown in previews: use the site image.
  const images = [{ url: image && !image.startsWith("data:") ? image : SITE.image }];
  return {
    title,
    description,
    ...(path !== undefined ? { alternates: { canonical: path || "/" } } : {}),
    openGraph: {
      title,
      description,
      siteName: SITE.name,
      locale: SITE.locale,
      type,
      images,
      ...(path !== undefined ? { url: path || "/" } : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

export function pageSeo(key: PageKey, path: string): Metadata {
  const page = PAGES[key];
  return seo({ title: fullTitle(page.title), description: page.description, path });
}

// Pages tied to an account: kept out of search results.
export const PRIVATE_PAGE: Metadata = { robots: { index: false, follow: false } };

// Structured data read by Google for the site name and the logo.
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE.name,
        alternateName: SITE.alternateNames,
        url: `${SITE_URL}/`,
        description: SITE.description,
        inLanguage: "fr-FR",
        publisher: { "@id": `${SITE_URL}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/catalogue?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE.name,
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}${SITE.logo}`,
        ...(SITE.socialLinks.length ? { sameAs: SITE.socialLinks } : {}),
      },
    ],
  };
}
