import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as admin from "@/app/actions/admin";
import { GET as exportCsv } from "@/app/api/admin/export/[kind]/route";
import { changePassword, login } from "@/app/actions/auth";
import { createSession, hashPassword, newToken } from "@/lib/auth";
import { parseCsv, toCsv } from "@/lib/csv";
import { sql } from "@/lib/db";
import { jar } from "./stubs/headers";

/** Signs in as a fresh user with this role. */
async function as(role: string, over: object = {}) { jar.clear(); const [u] = await sql`insert into users ${sql({ email: `${newToken().slice(0, 12).toLowerCase()}@example.com`, full_name: role, role, email_verified_at: new Date(), ...over })} returning id, email`; await createSession(u.id); return u as unknown as { id: string; email: string }; }
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const V = async () => (await sql`select id, stock, reserved from variants where sku = 'YL-NHS-BLACK-RED-OS'`)[0];
beforeEach(() => jar.clear()); afterAll(() => sql.end());

describe("every admin action checks permission itself", () => {
  const id = crypto.randomUUID(), calls: Record<string, () => Promise<{ ok: boolean; error?: string }>> = {
    saveResource: () => admin.saveResource("coupons", null, null, form({ code: "HACK", kind: "percent", value: "100" })) as never, deleteResource: () => admin.deleteResource("coupons", id) as never,
    saveProduct: () => admin.saveProduct({ id: null, name: "Hack", slug: "hack", description: "", category_id: null, size_chart_id: null, status: "draft", price: "1", compare_at: "", price_confirmed: false, set_mode: "single", featured: false, materials: "", fit: "", care: "", tags: "", video_url: "", release_at: "", collections: [], look: [], colours: [] }) as never,
    productAction: () => admin.productAction(id, "delete") as never, savePrices: () => admin.savePrices([]) as never, importCsv: () => admin.importCsv(null, form({})) as never, setStock: () => admin.setStock(id, "set", 1, "") as never, updateOrder: () => admin.updateOrder("YL-1001", null, form({ what: "refund", amount: "1" })) as never,
    saveContent: () => admin.saveContent("hero", null, form({})) as never, saveSettings: () => admin.saveSettings("business", null, form({})) as never, setMaintenance: () => admin.setMaintenance(true) as never, setLaunch: () => admin.setLaunch("approve") as never, saveStaff: () => admin.saveStaff(null, form({ email: "x@example.com", role: "owner" })) as never, removeStaff: () => admin.removeStaff(id) as never, eraseCustomer: () => admin.eraseCustomer(id) as never, announceCollection: () => admin.announceCollection(id) as never,
  };
  const denied = async (n: string) => expect(await calls[n](), n).toMatchObject({ ok: false, error: "You do not have permission to do that." });
  it("covers every exported action", () => expect(Object.keys(calls).sort()).toEqual(Object.keys(admin).sort()));
  it("refuses signed-out callers", async () => { for (const n of Object.keys(calls)) await denied(n); });
  it("refuses customers", async () => { await as("customer"); for (const n of Object.keys(calls)) await denied(n); });
  it("keeps order managers out of products, money settings and staff", async () => { await as("order_manager"); for (const n of ["saveResource", "saveProduct", "savePrices", "setStock", "saveSettings", "setLaunch", "saveStaff", "removeStaff"]) await denied(n); });
  it("keeps administrators out of staff and launch", async () => { await as("administrator"); for (const n of ["setLaunch", "saveStaff", "removeStaff"]) await denied(n); });
  it("refuses disabled staff", async () => { await as("owner", { disabled_at: new Date() }); await denied("setMaintenance"); });
  it("guards exports", async () => { const get = (kind: string) => exportCsv(new Request("http://x"), { params: Promise.resolve({ kind }) }).then((r) => r.status); expect(await get("orders")).toBe(403); await as("inventory_manager"); expect(await get("orders")).toBe(403); expect(await get("products")).toBe(200); expect(await get("users")).toBe(403); });
});
describe("staff and launch", () => {
  it("will not promote an account whose email was never confirmed", async () => { const squat = await as("customer", { email_verified_at: null }); await as("owner"); expect(await admin.saveStaff(null, form({ email: squat.email, role: "administrator" }))).toMatchObject({ ok: false }); expect((await sql`select role from users where id = ${squat.id}`)[0].role).toBe("customer"); });
  it("ends a person's sessions when their role changes, and protects the owner from locking themselves out", async () => { const u = await as("administrator"); const me = await as("owner"); expect((await admin.saveStaff(null, form({ email: u.email, role: "order_manager" }))).ok).toBe(true); expect((await sql`select 1 from sessions where user_id = ${u.id}`).length).toBe(0); expect((await admin.saveStaff(null, form({ email: me.email, role: "order_manager" }))).ok).toBe(false); expect((await admin.removeStaff(me.id)).ok).toBe(false); });
  it("refuses to go live while anything is unfinished", async () => { await as("owner"); const r = await admin.setLaunch("live"); expect(r.ok).toBe(false); if (!r.ok) expect(r.error).toMatch(/real prices confirmed.*live payment key/); expect((await sql`select value->>'mode' m from settings where key = 'store'`)[0].m).toBe("preview"); });
});
describe("lists, stock and imports", () => {
  it("only writes configured columns and logs the change", async () => { await as("owner"); expect((await admin.saveResource("coupons", null, null, form({ code: "abc20", kind: "percent", value: "20", active: "on", created_at: "2001-01-01", id: crypto.randomUUID() }))).ok).toBe(true); const [c] = await sql`select * from coupons where code = 'ABC20'`; expect(c.created_at.getFullYear()).toBeGreaterThan(2020); expect((await sql`select 1 from audit_logs where action = 'coupons.save' and entity_id = ${c.id}`).length).toBe(1); expect((await admin.saveResource("users", null, null, form({}))).ok).toBe(false); expect(await admin.saveResource("coupons", null, null, form({ code: "BIG", kind: "percent", value: "150" }))).toMatchObject({ ok: false }); });
  it("reads release times as Lagos time", async () => { await as("owner"); await admin.saveResource("collections", null, null, form({ name: "Drop", slug: "drop-t", stage_hex: "#112233", release_at: "2030-01-01T12:00" })); expect((await sql`select release_at from collections where slug = 'drop-t'`)[0].release_at.toISOString()).toBe("2030-01-01T11:00:00.000Z"); });
  it("never lets stock fall below what is held for shoppers", async () => { await as("inventory_manager"); const v = await V(); await sql`update variants set stock = 10, reserved = 4 where id = ${v.id}`; expect((await admin.setStock(v.id, "set", 3, "")).ok).toBe(false); expect((await admin.setStock(v.id, "add", -6, "")).ok).toBe(true); expect((await V()).stock).toBe(4); await sql`update variants set stock = 12, reserved = 0 where id = ${v.id}`; });
  it("imports all rows or none", async () => { await as("owner"); const up = (t: string) => { const f = new FormData(); f.set("file", new File([t], "a.csv")); return admin.importCsv(null, f); }; expect((await up("sku,stock\nYL-NHS-BLACK-RED-OS,99\nNOPE,1")).ok).toBe(false); expect((await V()).stock).toBe(12); expect((await up("sku,price,stock\nYL-NHS-BLACK-RED-OS,\"27,500\",20")).ok).toBe(true); expect((await V()).stock).toBe(20); expect((await sql`select price_minor from products where slug = 'no-hustle-snapback'`)[0].price_minor).toBe(2750000); });
  it("erases a customer only after they ask, and keeps orders", async () => { const c = await as("customer"); await as("owner"); expect((await admin.eraseCustomer(c.id)).ok).toBe(false); await sql`update users set deletion_requested_at = now() where id = ${c.id}`; expect((await admin.eraseCustomer(c.id)).ok).toBe(true); expect((await sql`select 1 from users where email = ${c.email}`).length).toBe(0); });
});
describe("csv", () => {
  it("round-trips quotes, commas and new lines", () => { const r = [{ a: 'He said "hi", ok', b: "two\nlines" }]; expect(parseCsv(toCsv(r, ["a", "b"]))).toEqual(r); });
  it("defuses spreadsheet formulas", () => expect(toCsv([{ a: "=HYPERLINK(1)", b: "-5" }], ["a", "b"])).toBe("a,b\r\n'=HYPERLINK(1),-5"));
});
describe("passwords and announcements", () => {
  it("locks an account after wrong passwords, but never for signing in correctly", async () => {
    const u = await as("owner", { password_hash: await hashPassword("right-password-1") }), go = (pw: string) => login(null, form({ email: u.email, password: pw })).catch(() => "in"); await sql`delete from rate_limits`;
    for (let i = 0; i < 10; i++) expect(await go("right-password-1"), `sign-in ${i + 1}`).toBe("in");
    await sql`delete from rate_limits`; for (let i = 0; i < 8; i++) expect(await go("wrong")).toMatchObject({ error: expect.stringContaining("do not match") }); expect(await go("right-password-1")).toMatchObject({ error: expect.stringContaining("Too many") }); await sql`delete from rate_limits`;
  });
  it("changes a password only with the current one, and signs out other devices", async () => {
    const u = await as("owner", { password_hash: await hashPassword("old-password-1") }), mine = jar.get("yl_session"); await createSession(u.id); jar.set("yl_session", mine!);
    expect(await changePassword(null, form({ current: "wrong", password: "new-password-1" }))).toMatchObject({ ok: false }); expect(await changePassword(null, form({ current: "old-password-1", password: "short" }))).toMatchObject({ ok: false });
    expect(await changePassword(null, form({ current: "old-password-1", password: "new-password-1" }))).toMatchObject({ ok: true }); expect(await sql`select 1 from sessions where user_id = ${u.id}`).toHaveLength(1); expect(jar.get("yl_session")).not.toBe(mine);
    expect(await changePassword(null, form({ current: "new-password-1", password: "newer-password-1" }))).toMatchObject({ ok: true }); jar.clear(); expect(await changePassword(null, form({ current: "x", password: "newer-password-2" }))).toMatchObject({ ok: false });
  });
  it("announces a collection to current subscribers only, once, and not before email works", async () => {
    await as("owner"); const [c] = await sql`select id from collections where published and (release_at is null or release_at <= now()) limit 1`; await sql`delete from newsletter_subscribers`;
    await sql`insert into newsletter_subscribers (email, consent_text, unsubscribe_token, unsubscribed_at) values ('in@example.com', 'x', 'tok-in', null), ('out@example.com', 'x', 'tok-out', now())`;
    expect(await admin.announceCollection(c.id)).toMatchObject({ ok: false }); expect(await sql`select 1 from emails where template = 'new_collection'`).toHaveLength(0);
    const mail = vi.fn(async (...a: unknown[]) => { void a; return Response.json({ id: "m" }); }); vi.stubGlobal("fetch", mail); vi.stubEnv("RESEND_API_KEY", "re_test"); vi.stubEnv("EMAIL_FROM", "shop@example.com");
    try { expect(await admin.announceCollection(c.id)).toMatchObject({ ok: true, message: "1 sent." }); expect(await admin.announceCollection(c.id)).toMatchObject({ message: "1 already told." }); expect(mail).toHaveBeenCalledTimes(1); expect(JSON.stringify(mail.mock.calls[0])).toContain("unsubscribe/tok-in"); } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });
});
