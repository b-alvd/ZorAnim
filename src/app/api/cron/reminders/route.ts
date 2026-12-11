import { NextResponse } from "next/server";
import { processDueReminders } from "@/lib/reminders";

// Sends the "Me prévenir" reminders that are due. Called by Vercel Cron
// (vercel.json), which signs with CRON_SECRET; any other scheduler (e.g.
// cron-job.org, every few minutes) can call it with the same header:
//   Authorization: Bearer <CRON_SECRET>
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const result = await processDueReminders();
  return NextResponse.json(result);
}
