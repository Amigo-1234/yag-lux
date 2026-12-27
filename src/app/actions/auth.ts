"use server";
import { tempDb } from "@/lib/temp-db";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clearRateLimit, createSession, currentUser, destroySession, hashPassword, mergeSafe, newToken, rateLimit, sha256, verifyPassword } from "@/lib/account";
import { sql } from "@/lib/db";
import { emailOn, sendEmail } from "@/lib/email";
import { getSettings, siteUrl } from "@/lib/settings";
import type { ActionResult } from "@/lib/types";
import { addressSchema, email as emailSchema, fieldErrors, password, phone } from "@/lib/validate";

const fail = (error: string, fields?: Record<string, string>) => ({ ok: false as const, error, fields });
const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?![/\\])/.test(n) ? n : "/account");
async function issue(userId: string, purpose: "verify_email" | "reset_password", hours: number) {
  const t = newToken();
  await sql`insert into auth_tokens (token_hash, user_id, purpose, expires_at) values (${sha256(t)}, ${userId}, ${purpose}, now() + ${hours} * interval '1 hour')`;
  return t;
}
export async function register(_: unknown, f: FormData): Promise<ActionResult> {
  const p = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), email: emailSchema, password }).safeParse(Object.fromEntries(f));
  if (!p.success) return fail("Check the highlighted fields.", fieldErrors(p.error));
  if (tempDb) return fail("This is a design preview, so accounts are off. They switch on when the store's database is connected.");
  if (!(await rateLimit("register", 8, 3600))) return fail("Too many tries. Wait a while and try again.");
  const [u] = await sql<{ id: string }[]>`insert into users (email, password_hash, full_name) values (${p.data.email}, ${await hashPassword(p.data.password)}, ${p.data.full_name}) on conflict (email) do nothing returning id`;
  if (!u) return fail("There is already an account for that email. Sign in or reset your password.");
  await sendEmail("verify_email", p.data.email, { url: `${siteUrl()}/auth/verify?token=${await issue(u.id, "verify_email", 24)}` });
  await createSession(u.id); await mergeSafe(u.id);
  redirect(safeNext(f.get("next")));
}
export async function login(_: unknown, f: FormData): Promise<ActionResult> {
  const em = String(f.get("email") ?? "").trim().toLowerCase(), pw = String(f.get("password") ?? "");
  if (!(await rateLimit("login", 20, 900)) || !(await rateLimit("login-email", 8, 900, em))) return fail("Too many tries. Wait 15 minutes, or reset your password.");
  const [u] = await sql<{ id: string; password_hash: string | null; role: string }[]>`select id, password_hash, role from users where email = ${em} and disabled_at is null`;
  if (!(await verifyPassword(pw, u?.password_hash ?? null))) return fail("That email and password do not match.");
  await clearRateLimit("login-email", em); // only wrong passwords count towards the lock
  await createSession(u.id); await mergeSafe(u.id);
  redirect(f.get("admin") && u.role !== "customer" ? "/admin" : safeNext(f.get("next")));
}
export async function logout() { await destroySession(); redirect("/"); }
export async function forgotPassword(_: unknown, f: FormData): Promise<ActionResult> {
  const e = emailSchema.safeParse(f.get("email")); if (!e.success) return fail("Enter a valid email address.");
  if (!(await rateLimit("forgot", 5, 900))) return fail("Too many tries. Wait 15 minutes and try again.");
  const [u] = await sql<{ id: string }[]>`select id from users where email = ${e.data} and disabled_at is null`;
  if (u) await sendEmail("reset_password", e.data, { url: `${siteUrl()}/reset-password?token=${await issue(u.id, "reset_password", 1)}` });
  if (!emailOn()) { const { business: b } = await getSettings(); return fail(`We cannot email reset links yet. ${b.whatsapp ? `Message us on WhatsApp at ${b.whatsapp}` : "Contact us"} from the number on your account and we will help you back in.`); }
  return { ok: true, message: "If there is an account for that email, a reset link is on its way." };
}
export async function resetPassword(_: unknown, f: FormData): Promise<ActionResult> {
  const pw = password.safeParse(f.get("password")); if (!pw.success) return fail("Use at least 10 characters.");
  const [t] = await sql<{ user_id: string }[]>`update auth_tokens set used_at = now() where token_hash = ${sha256(String(f.get("token") ?? ""))} and purpose = 'reset_password' and used_at is null and expires_at > now() returning user_id`;
  if (!t) return fail("That link has expired or been used. Ask for a new one.");
  await sql`update users set password_hash = ${await hashPassword(pw.data)}, email_verified_at = coalesce(email_verified_at, now()) where id = ${t.user_id}`;
  await sql`delete from sessions where user_id = ${t.user_id}`; // sign out everywhere
  await createSession(t.user_id);
  redirect("/account");
}
/** Works without email, and signs out every other device. */
export async function changePassword(_: unknown, f: FormData): Promise<ActionResult> {
  const u = await currentUser(); if (!u) return fail("Sign in again.");
  if (!(await rateLimit("change-password", 8, 900, u.id))) return fail("Too many tries. Wait 15 minutes and try again.");
  const next = password.safeParse(f.get("password")); if (!next.success) return fail("Use at least 10 characters for the new password.");
  const [row] = await sql<{ password_hash: string | null }[]>`select password_hash from users where id = ${u.id}`;
  if (!(await verifyPassword(String(f.get("current") ?? ""), row.password_hash))) return fail("Your current password is not right.");
  await sql`update users set password_hash = ${await hashPassword(next.data)} where id = ${u.id}`;
  await sql`delete from sessions where user_id = ${u.id}`; await createSession(u.id);
  return { ok: true, message: "Password changed. Any other devices have been signed out." };
}
export async function resendVerification(): Promise<ActionResult> {
  const u = await currentUser(); if (!u || u.email_verified_at) return fail("Nothing to confirm.");
  if (!(await rateLimit("verify", 3, 900, u.id))) return fail("We just sent one. Check your inbox.");
  await sendEmail("verify_email", u.email, { url: `${siteUrl()}/auth/verify?token=${await issue(u.id, "verify_email", 24)}` });
  return { ok: true, message: "Link sent. Check your inbox." };
}
export async function updateProfile(_: unknown, f: FormData): Promise<ActionResult> {
  const u = await currentUser(); if (!u) return fail("Sign in again.");
  const p = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), phone: z.union([z.literal(""), phone]) }).safeParse({ full_name: f.get("full_name"), phone: f.get("phone") });
  if (!p.success) return fail("Check the highlighted fields.", fieldErrors(p.error));
  await sql`update users set full_name = ${p.data.full_name}, phone = ${p.data.phone || null}, notify_marketing = ${f.get("notify_marketing") === "on"} where id = ${u.id}`;
  revalidatePath("/account"); return { ok: true, message: "Saved." };
}
export async function saveAddress(_: unknown, f: FormData): Promise<ActionResult> {
  const u = await currentUser(); if (!u) return fail("Sign in again.");
  const p = addressSchema.extend({ full_name: z.string().trim().min(3, "Enter a name.").max(120), phone, label: z.string().trim().max(40).default("Home") }).safeParse(Object.fromEntries(f));
  if (!p.success) return fail("Check the highlighted fields.", fieldErrors(p.error));
  await sql`insert into addresses ${sql({ ...p.data, label: p.data.label || "Home", user_id: u.id })}`;
  revalidatePath("/account"); return { ok: true, message: "Address saved." };
}
export async function deleteAddress(addressId: string) { const u = await currentUser(); if (u && z.uuid().safeParse(addressId).success) await sql`delete from addresses where id = ${addressId} and user_id = ${u.id}`; revalidatePath("/account"); }
export async function requestDeletion(): Promise<ActionResult> {
  const u = await currentUser(); if (!u) return fail("Sign in again.");
  await sql`update users set deletion_requested_at = coalesce(deletion_requested_at, now()) where id = ${u.id}`;
  revalidatePath("/account"); return { ok: true, message: "Request received. We’ll confirm by email." };
}
