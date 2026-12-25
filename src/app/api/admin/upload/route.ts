import { can, currentUser } from "@/lib/auth";
import { saveUpload } from "@/lib/storage";
export async function POST(req: Request) {
  const origin = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || new URL(origin).host !== host) return Response.json({ error: "Cross-site upload blocked." }, { status: 403 });
  const u = await currentUser();
  if (!u || !(can(u.role, "products") || can(u.role, "content"))) return Response.json({ error: "You do not have permission to upload." }, { status: 403 });
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose a file." }, { status: 400 });
  try { return Response.json(await saveUpload(file)); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
