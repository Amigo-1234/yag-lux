import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, mergeSafe } from "@/lib/account";
import { sql } from "@/lib/db";
import { siteUrl } from "@/lib/settings";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, jar = await cookies(), state = jar.get("yl_oauth")?.value;
  jar.delete({ name: "yl_oauth", path: "/auth" });
  if (!state || state !== q.get("state") || !q.get("code")) redirect("/login?notice=google");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ code: q.get("code")!, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${siteUrl()}/auth/google/callback`, grant_type: "authorization_code" }) });
  const { access_token } = (await r.json()) as { access_token?: string };
  const g = access_token ? ((await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` } })).json()) as { sub: string; email: string; email_verified: boolean; name?: string }) : null;
  if (!g?.sub || !g.email_verified) redirect("/login?notice=google");
  // Google has proved ownership of the address. If an unverified password account squats on it, drop that password.
  await sql`delete from sessions where user_id in (select id from users where email = ${g.email.toLowerCase()} and email_verified_at is null)`;
  const [u] = await sql<{ id: string; disabled_at: Date | null }[]>`insert into users (email, google_sub, full_name, email_verified_at) values (${g.email.toLowerCase()}, ${g.sub}, ${g.name ?? ""}, now())
    on conflict (email) do update set google_sub = excluded.google_sub, password_hash = case when users.email_verified_at is null then null else users.password_hash end, email_verified_at = coalesce(users.email_verified_at, now()) returning id, disabled_at`;
  if (u.disabled_at) redirect("/login");
  await createSession(u.id); await mergeSafe(u.id);
  redirect("/account");
}
