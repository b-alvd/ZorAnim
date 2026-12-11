import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env.local and fill in your Turso credentials."
  );
}

// Turso is reached over HTTP, with fetch. Next.js can keep fetch answers in
// its cache: a query must never be answered from there, or the site reads a
// stale table (a reminder already sent seen again and again, a deletion
// "done" from a cached answer while the row stays).
const uncachedFetch = (input: RequestInfo | URL, init?: RequestInit) =>
  fetch(input, { ...init, cache: "no-store" });

const client = createClient({
  url: process.env.DATABASE_URL,
  authToken: process.env.DATABASE_AUTH_TOKEN,
  fetch: uncachedFetch,
});

export const db = drizzle(client, { schema });
