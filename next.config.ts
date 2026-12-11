import type { NextConfig } from "next";

// Videos go to Cloudflare R2 when it is set up (lib/r2), which takes much
// bigger files than Cloudinary's free plan (100 MB).
const R2_READY = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"].every(
  (name) => !!process.env[name],
);

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_VIDEO_UPLOAD_MAX_MB: R2_READY ? "500" : "100",
  },
  // Also the logo embedded in emails (lib/email/mailer).
  // The advent poster is read from disk at request time (it isn't in public/):
  // by its route and page, and by the root layout on every page the day after
  // the calendar (for the poster popup).
  outputFileTracingIncludes: {
    "/**": ["./private/calendrier/**", "./public/logo-text.png"],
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
