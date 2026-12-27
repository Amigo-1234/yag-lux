import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { json, sql, type Db } from "./db";

const scryptAsync = promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export async function hashPassword(p: string) { const salt = randomBytes(16).toString("hex"); return `${salt}:${(await scryptAsync(p, salt, 64)).toString("hex")}`; }
export async function verifyPassword(p: string, stored: string | null) {
  // hash something even when the account does not exist, so timing does not reveal it
  const [salt, hash] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  return timingSafeEqual(await scryptAsync(p, salt, 64), Buffer.from(hash, "hex")) && !!stored;
}

export type Role = "customer" | "owner" | "administrator" | "order_manager" | "inventory_manager";
export type User = { id: string; email: string; full_name: string; phone: string | null; role: Role; email_verified_at: Date | null; notify_orders: boolean; notify_marketing: boolean; deletion_requested_at: Date | null };
export type Permission = "dashboard" | "products" | "inventory" | "orders" | "customers" | "content" | "discounts" | "shipping" | "reviews" | "settings" | "staff" | "launch" | "audit" | "emails";
const ALL: Permission[] = ["dashboard", "products", "inventory", "orders", "customers", "content", "discounts", "shipping", "reviews", "settings", "staff", "launch", "audit", "emails"];
export const PERMISSIONS: Record<Role, Permission[]> = {
  customer: [], owner: ALL,
  administrator: ALL.filter((p) => p !== "staff" && p !== "launch"),
  order_manager: ["dashboard", "orders", "customers", "emails"],
  inventory_manager: ["products", "inventory"],
};
export const can = (role: Role, p: Permission) => PERMISSIONS[role].includes(p);

const COOKIE = "yl_session", DAYS = 30;
const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_LOCAL_DB, path: "/" };
export async function createSession(userId: string) {
  const token = newToken(), expires = new Date(Date.now() + DAYS * 864e5);
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${sha256(token)}, ${userId}, ${expires})`;
  (await cookies()).set(COOKIE, token, { ...cookieOpts, expires });
}
export async function destroySession() {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  if (t) await sql`delete from sessions where token_hash = ${sha256(t)}`;
  jar.delete(COOKIE);
}
export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [u] = await sql<User[]>`select u.id, u.email, u.full_name, u.phone, u.role, u.email_verified_at, u.notify_orders, u.notify_marketing, u.deletion_requested_at
    from sessions s join users u on u.id = s.user_id where s.token_hash = ${sha256(t)} and s.expires_at > now() and u.disabled_at is null`;
  return u ?? null;
});
export async function requireUser(next = "/account") { const u = await currentUser(); if (!u) redirect(`/login?next=${encodeURIComponent(next)}`); return u; }
/** Page guard. */
export async function requireStaff(p: Permission) {
  const u = await currentUser();
  if (!u) redirect("/admin/login");
  if (!can(u.role, p)) redirect(u.role === "customer" ? "/account" : `/admin/no-access`);
  return u;
}
/** Action and API guard: throws instead of redirecting. */
export async function assertStaff(p: Permission) {
  const u = await currentUser();
  if (!u || !can(u.role, p)) throw new Error("You do not have permission to do that.");
  return u;
}
export async function audit(actor: Pick<User, "id" | "email"> | null, action: string, entity: string, entityId?: string | null, details?: unknown, db: Db = sql) {
  await db`insert into audit_logs (actor_id, actor_email, action, entity, entity_id, details) values (${actor?.id ?? null}, ${actor?.email ?? "system"}, ${action}, ${entity}, ${entityId ?? null}, ${details === undefined ? null : json(details)})`;
}

const VISITOR = "yl_vid";
export async function visitorId() { const v = (await cookies()).get(VISITOR)?.value; return v && /^[0-9a-f-]{36}$/.test(v) ? v : null; }
export async function ensureVisitor() {
  const v = await visitorId(); if (v) return v;
  const id = crypto.randomUUID();
  (await cookies()).set(VISITOR, id, { ...cookieOpts, maxAge: 365 * 86400 });
  return id;
}
export async function clientIp() { const h = await headers(); return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local"; }
const limitKey = (name: string, id: string) => `${name}:${sha256(id).slice(0, 32)}`;
/** Forgets earlier attempts, for when someone has just proved who they are. */
export async function clearRateLimit(name: string, id: string) { await sql`delete from rate_limits where key = ${limitKey(name, id)}`; }
/** Fixed-window limiter in Postgres, shared by every server instance. */
export async function rateLimit(name: string, max: number, seconds: number, id?: string) {
  if (process.env.DISABLE_RATE_LIMIT === "1" && process.env.NODE_ENV !== "production") return true;
  const key = limitKey(name, id ?? (await clientIp()));
  const [r] = await sql<{ count: number }[]>`insert into rate_limits (key, count, resets_at) values (${key}, 1, now() + ${seconds} * interval '1 second')
    on conflict (key) do update set count = case when rate_limits.resets_at < now() then 1 else rate_limits.count + 1 end,
      resets_at = case when rate_limits.resets_at < now() then excluded.resets_at else rate_limits.resets_at end returning count`;
  return r.count <= max;
}
