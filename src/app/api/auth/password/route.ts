import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { isValidPassword, PASSWORD_REQUIREMENTS } from "@/lib/auth/validate";
import { isRateLimited } from "@/lib/rateLimit";
import { sendPasswordChangedEmail } from "@/lib/email/account";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

  if (isRateLimited(`password:${user.id}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop de tentatives, réessaie dans quelques minutes." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!isValidPassword(newPassword)) {
    return NextResponse.json({ error: PASSWORD_REQUIREMENTS }, { status: 400 });
  }

  const [fullUser] = await db.select().from(users).where(eq(users.id, user.id));

  if (fullUser.mustChangePassword) {
    // Forced change after a staff reset: this session can only have been
    // opened with the temporary password (the reset signed everyone out),
    // so it isn't asked again -- but it can't be kept as the new one.
    if (await verifyPassword(newPassword, fullUser.passwordHash)) {
      return NextResponse.json(
        { error: "Choisis un mot de passe différent du mot de passe temporaire." },
        { status: 400 }
      );
    }
  } else {
    const validPassword = await verifyPassword(currentPassword, fullUser.passwordHash);
    if (!validPassword) {
      return NextResponse.json({ error: "Mot de passe actuel incorrect." }, { status: 401 });
    }
  }

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash, mustChangePassword: false }).where(eq(users.id, user.id));
  sendPasswordChangedEmail(fullUser.email, fullUser.name);

  return NextResponse.json({ ok: true });
}
