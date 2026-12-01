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
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "ZorAnim",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [user, settings] = await Promise.all([getCurrentUser(), getSiteSettings()]);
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
