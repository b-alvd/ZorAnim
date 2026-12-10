import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getFilm, recordView } from "@/db/queries";
import { isRateLimited } from "@/lib/rateLimit";
import { isReleased } from "@/lib/series";

// Counts a view: sent by the player once the content has played 10 seconds
// (see useViewCounter, which also keeps one view per 12 hours per browser).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();

  // Light guard against scripted counting: a few views per hour per address
  // and content.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (isRateLimited(`view:${user?.id ?? ip}:${id}`, 3, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: true, counted: false });
  }

  const film = await getFilm(id);
  if (!film || film.episodeKind === "announcement") {
    return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
  }
  // Locked content (only admins can play it) is not counted; a live premiere is.
  if (!isReleased(film)) {
    return NextResponse.json({ ok: true, counted: false });
  }

  await recordView(id, !!user);
  return NextResponse.json({ ok: true, counted: true });
}
