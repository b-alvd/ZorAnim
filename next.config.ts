import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The advent poster is read from disk at request time (it isn't in public/):
  // by its route and page, and by the root layout on every page the day after
  // the calendar (for the poster popup).
  outputFileTracingIncludes: {
    "/**": ["./private/calendrier/**"],
  },
  // Old navigation pages, merged into Catalogue and Créateurs. The detail
  // pages (/artistes/[id], /studios/[id]) are unchanged.
  async redirects() {
    return [
      { source: "/categories", destination: "/catalogue", permanent: true },
      { source: "/artistes", destination: "/createurs", permanent: true },
      { source: "/studios", destination: "/createurs?type=studios", permanent: true },
    ];
  },
};

export default nextConfig;
