import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const MAX_IMAGE = 12 * 1024 * 1024, MAX_VIDEO = 40 * 1024 * 1024;
export const UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");
async function put(name: string, body: Buffer, type: string) {
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key, SUPABASE_BUCKET: bucket = "media" } = process.env;
  if (base && key) {
    const r = await fetch(`${base}/storage/v1/object/${bucket}/${name}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": type, "Cache-Control": "max-age=31536000" }, body: new Uint8Array(body) });
    if (!r.ok) throw new Error(`Storage upload failed (${r.status})`);
    return `${base}/storage/v1/object/public/${bucket}/${name}`;
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), body);
  return `/uploads/${name}`;
}
/** Images are decoded and re-encoded, which rejects disguised files and strips metadata. */
export async function saveUpload(file: File) {
  const buf = Buffer.from(await file.arrayBuffer()), id = crypto.randomUUID();
  if (file.type === "video/mp4") {
    if (buf.length > MAX_VIDEO) throw new Error("Videos can be up to 40 MB.");
    if (buf.subarray(4, 8).toString() !== "ftyp") throw new Error("That is not a valid MP4 video.");
    return { url: await put(`${id}.mp4`, buf, "video/mp4"), width: 0, height: 0, type: "video" as const };
  }
  if (buf.length > MAX_IMAGE) throw new Error("Images can be up to 12 MB.");
  try {
    const { data, info } = await sharp(buf, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 2000, height: 2500, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
    return { url: await put(`${id}.webp`, data, "image/webp"), width: info.width, height: info.height, type: "image" as const };
  } catch (e) { if ((e as Error).message.startsWith("Storage")) throw e; throw new Error("Upload a JPG, PNG, WebP or AVIF image, or an MP4 video."); }
}
