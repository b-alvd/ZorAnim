import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { setSessionCookie } from "@/lib/auth/cookies";
import { isValidEmail, isValidPassword, PASSWORD_REQUIREMENTS } from "@/lib/auth/validate";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { sendWelcomeEmail } from "@/lib/email/account";

export async function POST(request: Request) {
  if (isRateLimited(`register:${getClientIp(request)}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop de tentatives, réessaie dans quelques minutes." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  }
  if (!isValidPassword(password)) {
    return NextResponse.json({ error: PASSWORD_REQUIREMENTS }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: "Le nom est requis." }, { status: 400 });
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) {
    return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({ id: randomUUID(), email, passwordHash, name })
    .returning({ id: users.id, email: users.email, name: users.name });

  const session = await createSession(user.id);
  await setSessionCookie(session.id, session.expiresAt);
  sendWelcomeEmail(user.email, user.name);

  return NextResponse.json({ user }, { status: 201 });
}
