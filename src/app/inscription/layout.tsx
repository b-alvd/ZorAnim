import { pageSeo } from "@/lib/seo";

// The page is a client component: its metadata lives here.
export const metadata = pageSeo("inscription", "/inscription");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
