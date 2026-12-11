import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "@/lib/seo";

// Signed link to stop reminder emails without signing in. Signed with
// CRON_SECRET; without it, the link opens the profile's settings instead.
function signature(userId: string): string | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;
  return createHmac("sha256", secret).update(`email-opt-out:${userId}`).digest("base64url").slice(0, 32);
}

export function unsubscribeUrl(userId: string): string {
  const sig = signature(userId);
  if (!sig) return `${SITE_URL}/profil?onglet=compte`;
  return `${SITE_URL}/emails/desabonnement?u=${encodeURIComponent(userId)}&s=${sig}`;
}

// For the List-Unsubscribe header: mail apps POST to it ("one click").
export function oneClickUnsubscribeUrl(userId: string): string | null {
  const sig = signature(userId);
  if (!sig) return null;
  return `${SITE_URL}/api/emails/unsubscribe?u=${encodeURIComponent(userId)}&s=${sig}`;
}

export function checkUnsubscribe(userId: string, sig: string): boolean {
  const expected = signature(userId);
  if (!expected || sig.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}
