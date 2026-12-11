import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import Navbar from "@/components/Navbar/Navbar";
import Footer from "@/components/Footer/Footer";
import CookieConsent from "@/components/CookieConsent/CookieConsent";
import MaintenanceOverlay from "@/components/RevealGate/MaintenanceOverlay";
import BanGate from "@/components/BanGate/BanGate";
import BanWatcher from "@/components/BanWatcher/BanWatcher";
import PasswordChangeGate from "@/components/PasswordChangeGate/PasswordChangeGate";
import AdventPopup from "@/components/Advent/AdventPopup";
import AdventRevealPopup from "@/components/Advent/AdventRevealPopup";
import { getPosterInfo } from "@/lib/advent-poster";
import { getAdventTrailerHref } from "@/lib/advent-trailer";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ADVENT, adventState } from "@/lib/advent";
import {
  getLatestBanAppeal,
  getNotifications,
  getSiteSettings,
  getUnreadNotificationCount,
} from "@/db/queries";
import { SITE, SITE_URL, seo, siteJsonLd } from "@/lib/seo";
import "./globals.css";
import { processRemindersSoon } from "@/lib/reminders";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE.name,
  ...(SITE.googleVerification ? { verification: { google: SITE.googleVerification } } : {}),
  ...seo({ title: `${SITE.name} | ${SITE.tagline}`, description: SITE.description }),
};

const jsonLd = JSON.stringify(siteJsonLd()).replace(/</g, "\\u003c");

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [user, settings] = await Promise.all([getCurrentUser(), getSiteSettings()]);
  // "Me prévenir": sends what became due, once the page is out (throttled).
  processRemindersSoon();
  const [notifications, unreadCount] = user
    ? await Promise.all([getNotifications(user.id, 10), getUnreadNotificationCount(user.id)])
    : [[], 0];
  const latestAppeal = user?.banned ? await getLatestBanAppeal(user.id) : null;
  const advent = adventState();
  // Last day (poster once the last door is opened) and the day after.
  const posterDay = advent.reveal || advent.today === ADVENT.lastDay;
  const [revealPoster, revealTrailer] = posterDay
    ? await Promise.all([getPosterInfo(), getAdventTrailerHref()])
    : [null, null];
  const reveal = revealPoster ? { posterVersion: revealPoster.version, trailerHref: revealTrailer } : null;

  if (user?.banned) {
    return (
      <html lang="fr" className={montserrat.variable}>
        <body>
          <BanGate
            banReason={user.banReason}
            appealStatus={latestAppeal?.status ?? null}
            appealMessage={latestAppeal?.message ?? null}
          />
        </body>
      </html>
    );
  }

  if (user?.mustChangePassword) {
    return (
      <html lang="fr" className={montserrat.variable}>
        <body>
          <PasswordChangeGate userName={user.name} />
        </body>
      </html>
    );
  }

  return (
    <html lang="fr" className={montserrat.variable}>
      <body>
        {/* Site name and logo for Google (see src/lib/seo.ts). */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        {user && <BanWatcher />}
        <Navbar user={user} notifications={notifications} unreadCount={unreadCount} />
        {children}
        <Footer />
        <CookieConsent />
        {advent.running && advent.today !== null && <AdventPopup today={advent.today} reveal={reveal} />}
        {advent.reveal && revealPoster && <AdventRevealPopup posterVersion={revealPoster.version} trailerHref={revealTrailer} />}
        <MaintenanceOverlay enabled={settings.maintenanceEnabled} isAdmin={user?.role === "admin"} />
      </body>
    </html>
  );
}
