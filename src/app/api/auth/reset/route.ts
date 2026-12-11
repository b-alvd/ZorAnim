import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { consumePasswordReset } from "@/lib/auth/password-reset";
import { createSession, deleteAllSessionsForUser } from "@/lib/auth/session";
import { setSessionCookie } from "@/lib/auth/cookies";
import { isValidPassword, PASSWORD_REQUIREMENTS } from "@/lib/auth/validate";
import { sendPasswordChangedEmail } from "@/lib/email/account";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";

// Sets the new password from a "Mot de passe oublié" link, signs out every
// other device, and signs the member in here.
export async function POST(request: Request) {
  if (isRateLimited(`reset:${getClientIp(request)}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop de tentatives, réessaie dans quelques minutes." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!isValidPassword(password)) return NextResponse.json({ error: PASSWORD_REQUIREMENTS }, { status: 400 });

  const userId = await consumePasswordReset(token);
  if (!userId) {
    return NextResponse.json(
      { error: "Ce lien n'est plus valable : il a déjà servi ou il a expiré. Demande-en un nouveau." },
      { status: 400 },
    );
  }

  const [user] = await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), mustChangePassword: false })
    .where(eq(users.id, userId))
    .returning({ email: users.email, name: users.name });
  await deleteAllSessionsForUser(userId);
  const session = await createSession(userId);
  await setSessionCookie(session.id, session.expiresAt);
  if (user) sendPasswordChangedEmail(user.email, user.name);
  return NextResponse.json({ ok: true });
}
