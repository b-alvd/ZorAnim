import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { recordCompletion } from "@/db/queries";
import { isRateLimited } from "@/lib/rateLimit";

// Share of the video played during a counted viewing (0 to 1), sent by the
// player once (useViewCounter). The body arrives as text (sendBeacon).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  // As many as views at most (see the view route).
  if (isRateLimited(`completion:${user?.id ?? ip}:${id}`, 3, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: true, counted: false });
  }

  let fraction: number;
  try {
    fraction = Number((JSON.parse(await request.text()) as { fraction?: unknown }).fraction);
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
    return NextResponse.json({ error: "Valeur invalide." }, { status: 400 });
  }

  try {
    await recordCompletion(id, fraction);
  } catch {
    // Unknown content (foreign key): nothing to record.
    return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, counted: true });
}
