import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createUploadSignature } from "@/lib/storage";
import { presignPut, publicUrlFor, r2Config, readableName } from "@/lib/r2";
import { UPLOADS_PREFIX } from "@/lib/r2Organize";
import { isRateLimited } from "@/lib/rateLimit";

const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

// ?kind=video: the video goes to Cloudflare R2 when it is set up (see
// lib/r2), with a signed address the browser sends the file to directly.
// Everything else (and videos without R2) goes to Cloudinary.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

  if (isRateLimited(`upload:${user.id}`, 30, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop d'envois, réessaie dans quelques minutes." }, { status: 429 });
  }

  const isVideo = new URL(request.url).searchParams.get("kind") === "video";
  const r2 = isVideo ? r2Config() : null;
  if (r2) {
    const body = (await request.json().catch(() => null)) as { type?: unknown; name?: unknown; size?: unknown } | null;
    const type = typeof body?.type === "string" ? body.type : "";
    const ext = VIDEO_TYPES[type];
    if (!ext) {
      return NextResponse.json({ error: "Format non pris en charge (MP4, WebM ou MOV)." }, { status: 400 });
    }
    // Readable in the R2 dashboard: "Nouveaux envois/<who>/<file> - abc123.mp4".
    // Filed under its creator and project once saved (lib/r2Organize).
    const original = typeof body?.name === "string" ? body.name.replace(/\.[a-z0-9]+$/i, "") : "";
    const maxMB = Number(process.env.NEXT_PUBLIC_VIDEO_UPLOAD_MAX_MB) || 100;
    if (typeof body?.size === "number" && body.size > maxMB * 1_000_000) {
      return NextResponse.json({ error: `Fichier trop lourd (${maxMB} Mo max).` }, { status: 400 });
    }
    const key = `${UPLOADS_PREFIX}${readableName(user.name, user.id)}/${readableName(original, "Vidéo")} - ${randomUUID().slice(0, 8)}.${ext}`;
    return NextResponse.json({
      provider: "r2",
      uploadUrl: await presignPut(r2, key),
      contentType: type,
      url: publicUrlFor(r2, key),
    });
  }

  // The adaptive stream is only prepared while it is turned on (it costs
  // Cloudinary credits, see lib/adaptiveVideo).
  const video = isVideo && process.env.NEXT_PUBLIC_ADAPTIVE_VIDEO === "1";
  const signed = createUploadSignature(`zoranim/${user.id}`, { video });
  return NextResponse.json({ provider: "cloudinary", ...signed });
}
