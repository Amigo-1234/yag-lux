import { after } from "next/server";
import { getBag } from "@/lib/cart";
import { currentUser } from "@/lib/auth";
import { housekeepingIfDue } from "@/lib/housekeeping";
export const dynamic = "force-dynamic";
export async function GET() { after(housekeepingIfDue); const [bag, u] = await Promise.all([getBag(), currentUser()]); return Response.json({ bag, signedIn: !!u }, { headers: { "Cache-Control": "private, no-store" } }); }
