import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isValidEmail } from "@/lib/auth/validate";
import { createPasswordReset } from "@/lib/auth/password-reset";
import { sendPasswordResetEmail } from "@/lib/email/account";
import { mailConfigured } from "@/lib/email/mailer";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";

// "Mot de passe oublié": emails a link to choose a new password. Answers the
// same whether the address has an account or not, so it can't be used to
// find out who is registered.
export async function POST(request: Request) {
  if (isRateLimited(`forgot:${getClientIp(request)}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop de demandes, réessaie dans quelques minutes." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  if (!mailConfigured()) {
    return NextResponse.json(
      { error: "L'envoi d'e-mails n'est pas disponible pour le moment. Écris-nous depuis la page Contact." },
      { status: 503 },
    );
  }
  // One email per address every 10 minutes at most.
  if (isRateLimited(`forgot-email:${email}`, 1, 10 * 60 * 1000)) return NextResponse.json({ ok: true });

  const [user] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.email, email));
  if (user) {
    try {
      const token = await createPasswordReset(user.id);
      await sendPasswordResetEmail(email, user.name, token);
    } catch (e) {
      console.error("[forgot]", e);
      return NextResponse.json({ error: "L'e-mail n'a pas pu partir. Réessaie dans un moment." }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
