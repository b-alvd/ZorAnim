import { NextResponse } from "next/server";
import { isDoorUnlocked, isPosterUnlocked } from "@/lib/advent";
import { getDoorTile, getFullPoster } from "@/lib/advent-poster";

export const runtime = "nodejs";

const HEADERS = {
  "Content-Type": "image/webp",
  // The URL carries the poster's version, so a new poster gets new URLs.
  "Cache-Control": "public, max-age=86400",
};

// The piece of the advent poster behind a door, only once its day has come;
// `/api/calendrier/affiche` is the whole poster, once every door is unlocked.
export async function GET(_request: Request, { params }: { params: Promise<{ day: string }> }) {
  const key = (await params).day;

  if (key === "affiche") {
    if (!isPosterUnlocked()) return new NextResponse("Pas encore !", { status: 404 });
    const poster = await getFullPoster();
    if (!poster) return new NextResponse("Affiche introuvable.", { status: 404 });
    return new NextResponse(new Uint8Array(poster), { headers: HEADERS });
  }

  const day = Number(key);
  if (!Number.isInteger(day) || !isDoorUnlocked(day)) {
    return new NextResponse("Pas encore !", { status: 404 });
  }
  const tile = await getDoorTile(day);
  if (!tile) return new NextResponse("Affiche introuvable.", { status: 404 });
  return new NextResponse(new Uint8Array(tile), { headers: HEADERS });
}
