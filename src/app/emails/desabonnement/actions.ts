"use server";

import { setEmailOptOut } from "@/db/queries";
import { checkUnsubscribe } from "@/lib/email/unsubscribe";

// From the link in a reminder email: no sign-in needed, the link is signed.
export async function setRemindersByLinkAction(
  userId: string,
  sig: string,
  enabled: boolean,
): Promise<{ error?: string }> {
  if (!checkUnsubscribe(userId, sig)) return { error: "Ce lien n'est pas valide." };
  try {
    await setEmailOptOut(userId, !enabled);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Impossible d'enregistrer ce réglage." };
  }
  return {};
}
