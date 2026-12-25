import { redirect } from "next/navigation";
import { sha256 } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendEmail } from "@/lib/email";
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("token") ?? "";
  const [r] = await sql<{ user_id: string }[]>`update auth_tokens set used_at = now() where token_hash = ${sha256(t)} and purpose = 'verify_email' and used_at is null and expires_at > now() returning user_id`;
  if (!r) redirect("/login?notice=expired");
  const [u] = await sql<{ email: string; full_name: string }[]>`update users set email_verified_at = now() where id = ${r.user_id} returning email, full_name`;
  await sendEmail("welcome", u.email, { name: u.full_name }, `welcome:${r.user_id}`);
  redirect("/account?notice=verified");
}
