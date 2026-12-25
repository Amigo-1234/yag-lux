import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { newToken } from "@/lib/auth";
import { siteUrl } from "@/lib/settings";
export async function GET() {
  const id = process.env.GOOGLE_CLIENT_ID; if (!id || !process.env.GOOGLE_CLIENT_SECRET) redirect("/login");
  const state = newToken();
  (await cookies()).set("yl_oauth", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/auth" });
  redirect(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: id, redirect_uri: `${siteUrl()}/auth/google/callback`, response_type: "code", scope: "openid email profile", state })}`);
}
