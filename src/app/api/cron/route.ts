import { sql } from "@/lib/db";
import { housekeeping } from "@/lib/housekeeping";
/** Runs daily on Vercel (vercel.json); visits trigger the time-sensitive part in between. Needs "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const done = await housekeeping();
  await sql`delete from sessions where expires_at < now()`; await sql`delete from rate_limits where resets_at < now()`; await sql`delete from auth_tokens where expires_at < now() - interval '7 days'`;
  return Response.json(done);
}
