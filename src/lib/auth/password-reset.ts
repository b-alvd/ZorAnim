import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

// "Mot de passe oublié": a link with a random token, sent by email. Only its
// hash is stored; it works once, for an hour, and a new request replaces the
// previous link.
export const RESET_LINK_MINUTES = 60;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const MIGRATION_MESSAGE = "La réinitialisation du mot de passe n'est pas encore activée (migration 0054 à lancer).";
const missingTable = (e: unknown) => {
  const message = e instanceof Error ? `${e.message} ${e.cause instanceof Error ? e.cause.message : ""}` : String(e);
  return /no such table/i.test(message);
};

export async function createPasswordReset(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + RESET_LINK_MINUTES * 60_000).toISOString();
  try {
    await db.run(sql`DELETE FROM password_resets WHERE user_id = ${userId}`);
    await db.run(
      sql`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${userId}, ${expiresAt})`
    );
  } catch (e) {
    if (missingTable(e)) throw new Error(MIGRATION_MESSAGE);
    throw e;
  }
  return token;
}

// Whether a link is still good (the page checks before asking a password).
export async function isPasswordResetValid(token: string): Promise<boolean> {
  if (!token) return false;
  try {
    const rows = await db.all(sql`
      SELECT 1 FROM password_resets
      WHERE token_hash = ${hashToken(token)} AND used_at IS NULL AND expires_at > ${new Date().toISOString()}`);
    return rows.length > 0;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

// Uses the link up: returns its member, or null if it is unknown, used or
// expired. Marked used in the same statement, so it can't serve twice.
export async function consumePasswordReset(token: string): Promise<string | null> {
  if (!token) return null;
  try {
    const rows = await db.all<{ user_id: string }>(sql`
      UPDATE password_resets SET used_at = ${new Date().toISOString()}
      WHERE token_hash = ${hashToken(token)} AND used_at IS NULL AND expires_at > ${new Date().toISOString()}
      RETURNING user_id`);
    return rows[0]?.user_id ?? null;
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}
