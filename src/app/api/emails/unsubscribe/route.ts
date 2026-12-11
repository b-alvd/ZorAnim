import { NextResponse } from "next/server";
import { setEmailOptOut } from "@/db/queries";
import { checkUnsubscribe } from "@/lib/email/unsubscribe";

// One-click unsubscribe (RFC 8058): mail apps POST here from their own
// "Se désabonner" button. The link in the email body opens a page instead.
export async function POST(request: Request) {
  const url = new URL(request.url);
  const userId = url.searchParams.get("u") ?? "";
  const sig = url.searchParams.get("s") ?? "";
  if (!checkUnsubscribe(userId, sig)) return NextResponse.json({ error: "Lien invalide." }, { status: 400 });
  await setEmailOptOut(userId, true);
  return NextResponse.json({ ok: true });
}
