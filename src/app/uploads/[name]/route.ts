import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "@/lib/db";
/** Serves files added in the admin. Names are random and never reused, so they can be cached for good. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[0-9a-f-]{36}\.(webp|mp4)$/.test(name)) return new Response("Not found", { status: 404 });
  const [row] = await sql<{ body: Buffer }[]>`select body from uploads where name = ${name}`;
  // files added before uploads moved into the database
  const body = row?.body ?? (await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "uploads", name)).catch(() => null));
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), { headers: { "Content-Type": name.endsWith("mp4") ? "video/mp4" : "image/webp", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
