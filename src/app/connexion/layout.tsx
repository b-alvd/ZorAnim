import { PRIVATE_PAGE, pageSeo } from "@/lib/seo";

// The page is a client component: its metadata lives here. Kept out of
// search results: pages that need an account redirect here.
export const metadata = { ...pageSeo("connexion", "/connexion"), ...PRIVATE_PAGE };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
