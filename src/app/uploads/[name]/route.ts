import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/storage";
/** Serves local uploads in development. In production files live in Supabase Storage. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[0-9a-f-]{36}\.(webp|mp4)$/.test(name)) return new Response("Not found", { status: 404 });
  try { return new Response(new Uint8Array(await readFile(path.join(UPLOAD_DIR, name))), { headers: { "Content-Type": name.endsWith("mp4") ? "video/mp4" : "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } }); }
  catch { return new Response("Not found", { status: 404 }); }
}
