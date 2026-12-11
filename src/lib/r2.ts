import { AwsClient } from "aws4fetch";

// Videos are stored on Cloudflare R2 (no fee per view, unlike Cloudinary).
// Images stay on Cloudinary. R2 is used only when all five variables are set;
// otherwise videos keep going to Cloudinary as before.
export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  // Public address of the bucket (its custom domain), without a trailing slash.
  publicUrl: string;
};

export const R2_ENV_VARS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_URL",
] as const;

export function r2Config(): R2Config | null {
  const env = process.env;
  if (R2_ENV_VARS.some((name) => !env[name])) return null;
  return {
    accountId: env.R2_ACCOUNT_ID!,
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
    bucket: env.R2_BUCKET!,
    publicUrl: env.R2_PUBLIC_URL!.replace(/\/+$/, ""),
  };
}

function client(cfg: R2Config) {
  return new AwsClient({
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    service: "s3",
    region: "auto",
  });
}

const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");

// S3 address of an object (for signed requests; not public).
function apiUrl(cfg: R2Config, key: string): string {
  return `https://${cfg.accountId}.r2.cloudflarestorage.com/${cfg.bucket}/${encodeKey(key)}`;
}

// Address viewers load the object from.
export function publicUrlFor(cfg: R2Config, key: string): string {
  return `${cfg.publicUrl}/${encodeKey(key)}`;
}

// A URL the browser can PUT the file to directly, valid for an hour.
export async function presignPut(cfg: R2Config, key: string, expiresSeconds = 3600): Promise<string> {
  const url = new URL(apiUrl(cfg, key));
  url.searchParams.set("X-Amz-Expires", String(expiresSeconds));
  const signed = await client(cfg).sign(new Request(url, { method: "PUT" }), { aws: { signQuery: true } });
  return signed.url;
}

// Server-side upload (used by the migration script).
export async function putObject(cfg: R2Config, key: string, body: ArrayBuffer, contentType: string): Promise<void> {
  const res = await client(cfg).fetch(apiUrl(cfg, key), {
    method: "PUT",
    body,
    headers: { "Content-Type": contentType },
  });
  if (!res.ok) throw new Error(`R2 ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export async function objectExists(cfg: R2Config, key: string): Promise<boolean> {
  const res = await client(cfg).fetch(apiUrl(cfg, key), { method: "HEAD" });
  return res.ok;
}
