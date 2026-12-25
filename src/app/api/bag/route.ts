import { getBag } from "@/lib/cart";
import { currentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET() { const [bag, u] = await Promise.all([getBag(), currentUser()]); return Response.json({ bag, signedIn: !!u }, { headers: { "Cache-Control": "private, no-store" } }); }
