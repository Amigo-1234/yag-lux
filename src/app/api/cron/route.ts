import { sql } from "@/lib/db";
import { notifyDrops, notifyRestock } from "@/lib/notify";
import { releaseExpired } from "@/lib/orders";
/** Call every 5 to 10 minutes with "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const released = await releaseExpired(), restock = await notifyRestock(), drops = await notifyDrops();
  await sql`delete from sessions where expires_at < now()`; await sql`delete from rate_limits where resets_at < now()`; await sql`delete from auth_tokens where expires_at < now() - interval '7 days'`;
  return Response.json({ released, restock, drops });
}
