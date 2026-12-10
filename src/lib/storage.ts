import { createHash } from "node:crypto";

// Cloudinary signs every parameter sent with the upload, sorted by name.
function sign(params: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

// Adaptive stream (HLS, several qualities) prepared right after a video is
// uploaded, in the background, so the first viewer doesn't wait for it.
export const HLS_EAGER = "sp_auto/m3u8";

export function createUploadSignature(folder: string, options: { video?: boolean } = {}) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;

  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string> = { folder, timestamp: String(timestamp) };
  if (options.video) {
    params.eager = HLS_EAGER;
    params.eager_async = "true";
  }

  return {
    timestamp,
    signature: sign(params, apiSecret),
    apiKey,
    folder,
    // Extra signed fields, to send as they are.
    extra: options.video ? { eager: params.eager, eager_async: params.eager_async } : {},
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
  };
}

// Asks Cloudinary to build the adaptive stream of a video already uploaded
// (scripts/prepare-hls.ts).
export async function requestHlsStream(publicId: string): Promise<{ ok: boolean; error?: string }> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;
  const params: Record<string, string> = {
    eager: HLS_EAGER,
    eager_async: "true",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
    type: "upload",
  };
  const body = new URLSearchParams({ ...params, api_key: apiKey, signature: sign(params, apiSecret) });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/video/explicit`, { method: "POST", body });
  if (res.ok) return { ok: true };
  const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return { ok: false, error: data?.error?.message ?? `HTTP ${res.status}` };
}
