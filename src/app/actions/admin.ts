"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resource, type FieldDef } from "@/lib/admin-resources";
import { assertStaff, audit, hashPassword, newToken, type Role, type User } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { json, sql, type Tx } from "@/lib/db";
import { emailOn, sendEmail } from "@/lib/email";
import { launchChecks } from "@/lib/launch";
import { parseMoney } from "@/lib/money";
import { notifyRestock } from "@/lib/notify";
import { confirmWhatsAppPayment, moveOrder, recordRefund } from "@/lib/orders";
import { createRefund, paystackMode } from "@/lib/paystack";
import { getSettings, siteUrl } from "@/lib/settings";
import { waDigits } from "@/lib/whatsapp";
import type { ActionResult } from "@/lib/types";
import { email as emailSchema, fieldErrors } from "@/lib/validate";

const uuid = z.uuid(), fail = (error: string, fields?: Record<string, string>) => ({ ok: false as const, error, fields });
/** Runs a staff action, turning thrown messages into something the form can show. */
async function guard<T>(p: Parameters<typeof assertStaff>[0], f: (u: User) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { const r = await f(await assertStaff(p)); revalidatePath("/", "layout"); return r; }
  catch (e) {
    const x = e as Error & { code?: string; constraint_name?: string };
    if (x.code === "23505") return fail("That name, code, SKU or web address is already in use."); if (x.code === "23503") return fail("Something else still uses this, so it cannot be removed."); if (x.code === "23514") return fail("One of the values is not allowed. Check the form.");
    if (x.code) { console.error(x); return fail("The database refused that change."); } return fail(x.message);
  }
}
// ───────────── generic lists ─────────────
function read(f: FormData, d: FieldDef): unknown {
  const raw = String(f.get(d.name) ?? "").trim(); if (d.type === "bool") return f.get(d.name) === "on";
  if (d.required && !raw) throw new Error(`${d.label} is required.`);
  switch (d.type) {
    case "number": { if (!raw) return d.initial ?? null; const n = Number(raw); if (!Number.isFinite(n) || (d.min != null && n < d.min) || (d.max != null && n > d.max)) throw new Error(`${d.label} is not a valid number.`); return n; }
    case "money": return parseMoney(raw) ?? d.initial ?? null;
    case "tags": return raw.split(",").map((s) => (d.upper ? s.trim().toUpperCase() : s.trim())).filter(Boolean);
    case "date": return raw ? new Date(`${raw}:00+01:00`) : null; // Lagos time, no daylight saving
    case "select": if (raw && !d.options!.includes(raw)) throw new Error(`Choose a valid ${d.label.toLowerCase()}.`); return raw;
    case "ref": if (raw && !uuid.safeParse(raw).success) throw new Error(`Choose a valid ${d.label.toLowerCase()}.`); return raw || null;
    case "image": if (raw && !/^(\/(products|brand|uploads)\/|https:\/\/)/.test(raw)) throw new Error("Upload the image instead of pasting that address."); return raw || null;
    case "colour": if (!/^#[0-9a-f]{6}$/i.test(raw)) throw new Error("Pick a colour."); return raw;
    case "sizes": return json(raw.split("\n").filter((l) => l.trim()).map((l) => { const [size, vals = ""] = l.split(":"); return { size: size.trim(), values: vals.split(",").map((v) => { const n = Number(v.trim()); if (v.trim() && !Number.isFinite(n)) throw new Error(`“${v.trim()}” is not a number.`); return v.trim() ? n : null; }) }; }));
    default: return d.upper ? raw.toUpperCase() : raw;
  }
}
export async function saveResource(key: string, id: string | null, _: unknown, f: FormData): Promise<ActionResult<{ url: string }>> {
  const r = resource(key); if (!r) return fail("Unknown list.");
  return guard(r.permission, async (u) => {
    const row = Object.fromEntries(r.fields.filter((d) => !d.readOnly).map((d) => [d.name, read(f, d)])) as Record<string, never>;
    if (id) await sql`update ${sql(r.table)} set ${sql(row)} where id = ${uuid.parse(id)}`; else if (r.create) [{ id }] = await sql<{ id: string }[]>`insert into ${sql(r.table)} ${sql(row)} returning id`; else return fail("You cannot add these by hand.");
    await audit(u, `${r.key}.save`, r.key, id); return { ok: true, message: "Saved.", data: { url: `/admin/${key}` } };
  });
}
export async function deleteResource(key: string, id: string): Promise<ActionResult<{ url: string }>> {
  const r = resource(key); if (!r?.remove) return fail("These cannot be deleted.");
  return guard(r.permission, async (u) => { await sql`delete from ${sql(r.table)} where id = ${uuid.parse(id)}`; await audit(u, `${r.key}.delete`, r.key, id); return { ok: true, data: { url: `/admin/${key}` } }; });
}
// ───────────── products ─────────────
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a colour"), slug = z.string().regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes").max(80);
const productSchema = z.object({
  id: uuid.nullable(), name: z.string().trim().min(2, "Add a name").max(120), slug, description: z.string().max(4000), category_id: uuid.nullable(), size_chart_id: uuid.nullable(), status: z.enum(["draft", "active", "archived"]), price: z.string(), compare_at: z.string(), price_confirmed: z.boolean(),
  set_mode: z.enum(["single", "together", "split_sizes"]), featured: z.boolean(), materials: z.string().max(2000), fit: z.string().max(2000), care: z.string().max(2000), tags: z.string().max(500), video_url: z.string().max(500), release_at: z.string(), collections: z.array(uuid), look: z.array(uuid),
  colours: z.array(z.object({ id: uuid.nullable(), name: z.string().trim().min(1, "Name every colour").max(60), hex, hex2: z.union([hex, z.literal("")]), stage: hex, images: z.array(z.object({ url: z.string().max(600), alt: z.string().max(300), w: z.number().int().nonnegative(), h: z.number().int().nonnegative(), kind: z.enum(["cutout", "set", "top", "bottom", "cap", "photo"]) })).max(20),
    variants: z.array(z.object({ id: uuid.nullable(), part: z.enum(["whole", "top", "bottom"]), size: z.string().trim().min(1, "Name every size").max(30), sku: z.string().trim().min(1, "Every size needs a SKU").max(60), price: z.string(), stock: z.number().int().min(0).max(100000), threshold: z.number().int().min(0), weight: z.number().int().min(0).nullable(), active: z.boolean() })).max(60) })).max(30),
});
export type ProductPayload = z.input<typeof productSchema>;
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "colour";
export async function saveProduct(payload: ProductPayload): Promise<ActionResult<{ id: string }>> {
  const p = productSchema.safeParse(payload); if (!p.success) return fail(p.error.issues[0].message, fieldErrors(p.error));
  return guard("products", async (u) => {
    const d = p.data, price = parseMoney(d.price), was = parseMoney(d.compare_at);
    if (d.price_confirmed && price == null) return fail("Add a price before confirming it."); if (was != null && price != null && was <= price) return fail("The “was” price must be higher than the price.");
    if (d.video_url && !/^(\/uploads\/|https:\/\/)/.test(d.video_url)) return fail("Upload the video or use an https address.");
    if (d.status === "active") { if (!d.colours.length || d.colours.some((c) => !c.images.length)) return fail("Add at least one colour, with a photo for each, before publishing."); if (d.colours.some((c) => !c.variants.some((v) => v.active))) return fail("Each colour needs at least one size before publishing."); if (d.set_mode === "split_sizes" ? d.colours.some((c) => !c.variants.some((v) => v.part === "top") || !c.variants.some((v) => v.part === "bottom")) : d.colours.some((c) => c.variants.some((v) => v.active && v.part !== "whole"))) return fail(d.set_mode === "split_sizes" ? "Add top sizes and bottom sizes to each colour." : "Top and bottom sizes only work when the set is sold with separate sizes."); }
    const id = await sql.begin(async (tx) => {
      const [cat] = d.category_id ? await tx`select name from categories where id = ${d.category_id}` : [], tags = d.tags.split(",").map((t) => t.trim()).filter(Boolean);
      const [old] = d.id ? await tx`select price_minor from products where id = ${d.id} for update` : [];
      const row = { name: d.name, slug: d.slug, description: d.description, category_id: d.category_id, size_chart_id: d.size_chart_id, status: d.status, price_minor: price, compare_at_minor: was, price_status: price == null ? "unconfirmed" : d.price_confirmed ? "confirmed" : "demo", set_mode: d.set_mode, featured: d.featured, materials: d.materials, fit: d.fit, care: d.care, tags, video_url: d.video_url || null, release_at: d.release_at ? new Date(`${d.release_at}:00+01:00`) : null, search_text: [d.name, d.description, cat?.name, ...tags, ...d.colours.map((c) => c.name)].join(" ").toLowerCase() };
      const [{ id }] = d.id ? await tx<{ id: string }[]>`update products set ${tx(row)} where id = ${d.id} returning id` : await tx<{ id: string }[]>`insert into products ${tx(row)} returning id`;
      await tx`delete from product_collections where product_id = ${id}`; for (const c of d.collections) await tx`insert into product_collections values (${id}, ${c})`;
      await tx`delete from product_relations where product_id = ${id} and kind = 'complete_look'`; for (const r of d.look) if (r !== id) await tx`insert into product_relations (product_id, related_id) values (${id}, ${r})`;
      const keepC: string[] = [];
      for (const [i, c] of d.colours.entries()) {
        const cr = { name: c.name, slug: slugify(c.name), hex: c.hex, hex2: c.hex2 || null, stage_hex: c.stage, sort: i };
        const [ex] = c.id ? await tx`select slug from product_colours where id = ${c.id} and product_id = ${id}` : [];
        const [{ id: cid }] = ex ? await tx<{ id: string }[]>`update product_colours set ${tx({ ...cr, slug: ex.slug })} where id = ${c.id} returning id` : await tx<{ id: string }[]>`insert into product_colours ${tx({ ...cr, product_id: id })} returning id`;
        keepC.push(cid); await tx`delete from product_images where colour_id = ${cid}`;
        for (const [k, im] of c.images.entries()) await tx`insert into product_images ${tx({ product_id: id, colour_id: cid, url: im.url, alt: im.alt || `${d.name} in ${c.name}`, width: im.w || 1000, height: im.h || 1250, kind: im.kind, sort: k })}`;
        const keepV: string[] = [];
        for (const [k, v] of c.variants.entries()) {
          const vr = { part: v.part, size: v.size, sku: v.sku.toUpperCase(), price_override_minor: parseMoney(v.price), low_stock_threshold: v.threshold, weight_grams: v.weight, sort: k, active: v.active };
          const [ev] = v.id ? await tx`select id from variants where id = ${v.id} and colour_id = ${cid}` : [];
          if (ev) { await tx`update variants set ${tx(vr)} where id = ${v.id}`; keepV.push(v.id!); }
          else { const [n] = await tx`insert into variants ${tx({ ...vr, product_id: id, colour_id: cid, stock: v.stock, stock_status: "confirmed" })} returning id`; keepV.push(n.id); if (v.stock) await tx`insert into inventory_movements (variant_id, delta, stock_after, reason, actor_id, note) values (${n.id}, ${v.stock}, ${v.stock}, 'restock', ${u.id}, 'Opening stock')`; }
        }
        await retire(tx, tx`colour_id = ${cid} ${keepV.length ? tx`and id not in ${tx(keepV)}` : tx``}` as never);
      }
      const gone = await tx<{ id: string }[]>`select id from product_colours where product_id = ${id} ${keepC.length ? tx`and id not in ${tx(keepC)}` : tx``}`;
      for (const g of gone) { const [sold] = await tx`select 1 from order_items oi join variants v on v.id = oi.variant_id where v.colour_id = ${g.id} limit 1`; if (sold) throw new Error("A colour you removed has been ordered before. Hide its sizes instead of deleting it."); await tx`delete from product_colours where id = ${g.id}`; }
      await audit(u, d.id ? "product.update" : "product.create", "product", id, { name: d.name, price, previous_price: old?.price_minor ?? null, status: d.status }, tx);
      return id;
    });
    return { ok: true, message: "Saved.", data: { id } };
  });
}
/** Sizes that have been sold are hidden so order history and stock records survive. Unsold ones are deleted. */
async function retire(tx: Tx, where: never) {
  const rows = await tx<{ id: string; used: boolean }[]>`select id, exists (select 1 from order_items where variant_id = variants.id or bottom_variant_id = variants.id) used from variants where ${where}`;
  for (const r of rows) if (r.used) await tx`update variants set active = false where id = ${r.id}`; else await tx`delete from variants where id = ${r.id}`;
}
export async function productAction(id: string, what: "duplicate" | "archive" | "delete"): Promise<ActionResult<{ url: string }>> {
  return guard("products", async (u) => {
    uuid.parse(id);
    if (what === "archive") await sql`update products set status = 'archived' where id = ${id}`;
    if (what === "delete") { const [s] = await sql`select 1 from order_items where product_id = ${id} limit 1`; if (s) return fail("This product has orders. Archive it instead."); await sql`delete from products where id = ${id}`; }
    let to = id;
    if (what === "duplicate") to = await sql.begin(async (tx) => {
      const tag = crypto.randomUUID().slice(0, 4);
      const [n] = await tx`insert into products (slug, name, description, category_id, size_chart_id, status, price_minor, compare_at_minor, price_status, set_mode, materials, fit, care, tags, search_text) select slug || '-copy-' || ${tag}, name || ' copy', description, category_id, size_chart_id, 'draft', price_minor, compare_at_minor, case when price_minor is null then 'unconfirmed' else 'demo' end, set_mode, materials, fit, care, tags, search_text from products where id = ${id} returning id`;
      for (const c of await tx`select * from product_colours where product_id = ${id}`) {
        const [nc] = await tx`insert into product_colours ${tx({ product_id: n.id, name: c.name, slug: c.slug, hex: c.hex, hex2: c.hex2, stage_hex: c.stage_hex, sort: c.sort })} returning id`;
        await tx`insert into product_images (product_id, colour_id, url, alt, width, height, kind, sort) select ${n.id}, ${nc.id}, url, alt, width, height, kind, sort from product_images where colour_id = ${c.id}`;
        await tx`insert into variants (product_id, colour_id, part, size, sku, low_stock_threshold, weight_grams, sort) select ${n.id}, ${nc.id}, part, size, sku || '-' || upper(${tag}), low_stock_threshold, weight_grams, sort from variants where colour_id = ${c.id} and active`;
      } return n.id as string; });
    await audit(u, `product.${what}`, "product", id); return { ok: true, data: { url: what === "duplicate" ? `/admin/products/${to}` : "/admin/products" } };
  });
}
export async function savePrices(rows: { id: string; price: string; compare_at: string; confirmed: boolean }[]): Promise<ActionResult> {
  return guard("products", async (u) => {
    await sql.begin(async (tx) => { for (const r of rows.slice(0, 500)) {
      const price = parseMoney(r.price), was = parseMoney(r.compare_at); if (r.confirmed && price == null) throw new Error("A confirmed price cannot be blank."); if (was != null && price != null && was <= price) throw new Error("Each “was” price must be higher than the price.");
      const [o] = await tx`select name, price_minor from products where id = ${uuid.parse(r.id)} for update`; if (!o) continue;
      await tx`update products set price_minor = ${price}, compare_at_minor = ${was}, price_status = ${price == null ? "unconfirmed" : r.confirmed ? "confirmed" : "demo"} where id = ${r.id}`;
      await audit(u, "product.price", "product", r.id, { name: o.name, from: o.price_minor, to: price, confirmed: r.confirmed }, tx);
    } }); return { ok: true, message: `Saved ${rows.length} ${rows.length === 1 ? "price" : "prices"}.` };
  });
}
/** Updates prices and stock by SKU. Never creates products, so a bad file cannot fill the shop. */
export async function importCsv(_: unknown, f: FormData): Promise<ActionResult> {
  return guard("products", async (u) => {
    const file = f.get("file"); if (!(file instanceof File) || !file.size) return fail("Choose a CSV file."); if (file.size > 1_000_000) return fail("Files can be up to 1 MB.");
    const rows = parseCsv(await file.text()); if (!rows.length || !("sku" in rows[0])) return fail("The file needs a “sku” column. Export first to get the right layout.");
    let n = 0; await sql.begin(async (tx) => { for (const [i, r] of rows.entries()) {
      const [v] = await tx`select id, product_id, stock, reserved from variants where sku = ${r.sku.trim().toUpperCase()} for update`; if (!v) throw new Error(`Row ${i + 2}: no size with SKU “${r.sku}”. Nothing was changed.`);
      if (r.price?.trim()) await tx`update products set price_minor = ${parseMoney(r.price)}, price_status = ${/^(yes|true|confirmed)$/i.test(r.price_confirmed ?? "") ? "confirmed" : "demo"} where id = ${v.product_id}`;
      if (r.stock?.trim()) { const s = Number(r.stock); if (!Number.isInteger(s) || s < v.reserved) throw new Error(`Row ${i + 2}: stock must be a whole number of at least ${v.reserved}. Nothing was changed.`); if (s !== v.stock) await tx`insert into inventory_movements (variant_id, delta, stock_after, reason, actor_id) values (${v.id}, ${s - v.stock}, ${s}, 'import', ${u.id})`; await tx`update variants set stock = ${s}, stock_status = 'confirmed' where id = ${v.id}`; }
      n++;
    } await audit(u, "product.import", "product", null, { rows: n }, tx); }); await notifyRestock(); return { ok: true, message: `Updated ${n} sizes.` };
  });
}
// ───────────── inventory ─────────────
export async function setStock(variantId: string, mode: "set" | "add", amount: number, note: string): Promise<ActionResult> {
  return guard("inventory", async (u) => {
    if (!Number.isInteger(amount) || Math.abs(amount) > 100000) return fail("Enter a whole number.");
    await sql.begin(async (tx) => {
      const [v] = await tx`select stock, reserved, stock_status, sku from variants where id = ${uuid.parse(variantId)} for update`; if (!v) throw new Error("That size no longer exists.");
      const next = mode === "set" ? amount : v.stock + amount; if (next < v.reserved) throw new Error(`${v.reserved} are held for orders being paid. Stock cannot go below that.`);
      await tx`update variants set stock = ${next}, stock_status = ${mode === "set" ? "confirmed" : v.stock_status} where id = ${variantId}`;
      if (next !== v.stock) await tx`insert into inventory_movements (variant_id, delta, stock_after, reason, actor_id, note) values (${variantId}, ${next - v.stock}, ${next}, ${mode === "add" && amount > 0 ? "restock" : "adjustment"}, ${u.id}, ${note.slice(0, 200)})`;
      await audit(u, "inventory.change", "variant", variantId, { sku: v.sku, from: v.stock, to: next }, tx);
    });
    const n = await notifyRestock([variantId]); return { ok: true, message: n ? `Saved. ${n} restock ${n === 1 ? "alert" : "alerts"} created.` : "Saved." };
  });
}
// ───────────── orders ─────────────
export async function updateOrder(number: string, _: unknown, f: FormData): Promise<ActionResult> {
  return guard("orders", async (u) => {
    const what = f.get("what"), text = (k: string) => String(f.get(k) ?? "").trim().slice(0, 1000);
    const [o] = await sql<{ id: string }[]>`select id from orders where number = ${number}`; if (!o) return fail("Order not found.");
    if (what === "status") { await moveOrder(number, text("to"), u, text("note"), f.get("restock") === "on"); return { ok: true, message: "Status updated." }; }
    if (what === "paid") { if (f.get("seen") !== "on") return fail("Tick the box once you have seen the money arrive."); await confirmWhatsAppPayment(number, text("channel"), text("reference").slice(0, 120), u); return { ok: true, message: "Payment confirmed." }; }
    if (what === "tracking") { const url = text("tracking_url"); if (url && !/^https?:\/\//.test(url)) return fail("The tracking link must start with https://"); await sql`insert into shipments ${sql({ order_id: o.id, courier: text("courier"), tracking_number: text("tracking_number"), tracking_url: url })} on conflict (order_id) do update set courier = excluded.courier, tracking_number = excluded.tracking_number, tracking_url = excluded.tracking_url, updated_at = now()`; await audit(u, "order.tracking", "order", number); return { ok: true, message: "Tracking saved." }; }
    if (what === "note") { if (!text("note")) return fail("Write a note first."); await sql`insert into order_events (order_id, type, message, customer_visible, actor_id) values (${o.id}, 'note', ${text("note")}, false, ${u.id})`; return { ok: true, message: "Note added." }; }
    if (what === "resolve") { await sql`update orders set needs_attention = null where id = ${o.id}`; await audit(u, "order.resolve", "order", number); return { ok: true, message: "Marked as resolved." }; }
    if (what === "refund") { const amount = parseMoney(text("amount")); if (!amount) return fail("Enter an amount."); await recordRefund(number, amount, text("reason"), u, async (ref) => String((await createRefund({ transaction: ref, amount, merchant_note: text("reason") })).id)); return { ok: true, message: "Refund recorded." }; }
    return fail("Unknown change.");
  });
}
// ───────────── content, settings, staff ─────────────
const CONTENT_KEYS = { announcement: ["text", "href"], hero: ["headline", "sub", "cta_label", "cta_href", "image_url", "video_url"], about: ["title", "body"], policies: ["shipping", "returns", "terms", "privacy"], community: ["title", "body"] } as const;
const SETTING_KEYS = { business: ["name", "email", "phone", "whatsapp", "address", "hours"], social: ["tiktok", "instagram"], notifications: ["order_email", "low_stock_email"], analytics: ["ga_id", "meta_pixel_id", "tiktok_pixel_id", "search_console"] } as const;
const isLink = (k: string, v: string) => !/(href|_url|tiktok$|instagram)$/.test(k) || !v || /^(\/(?!\/)|https:\/\/)/.test(v);
export async function saveContent(key: keyof typeof CONTENT_KEYS, _: unknown, f: FormData): Promise<ActionResult> {
  return guard("content", async (u) => {
    const v: Record<string, unknown> = Object.fromEntries(CONTENT_KEYS[key].map((k) => [k, String(f.get(k) ?? "").trim().slice(0, 20000)])); for (const [k, x] of Object.entries(v)) if (!isLink(k, x as string)) return fail("Links must start with / or https://"); if (key === "announcement") v.enabled = f.get("enabled") === "on";
    await sql`insert into content (key, value) values (${key}, ${json(v)}) on conflict (key) do update set value = excluded.value, updated_at = now()`; await audit(u, "content.save", "content", key); return { ok: true, message: "Saved and live on the site." };
  });
}
export async function saveSettings(key: keyof typeof SETTING_KEYS | "commerce", _: unknown, f: FormData): Promise<ActionResult> {
  return guard("settings", async (u) => {
    let v: Record<string, unknown>;
    if (key === "commerce") { const tax = Number(f.get("tax_percent") || 0), mins = Number(f.get("reservation_minutes") || 30); if (!(tax >= 0 && tax <= 50)) return fail("Tax must be between 0 and 50."); if (!(mins >= 10 && mins <= 240)) return fail("Hold stock for between 10 and 240 minutes."); const method = f.get("payment_method") === "card" ? "card" : "whatsapp"; if (method === "card" && (await getSettings()).store.mode === "live" && paystackMode() !== "live") return fail("Add a live Paystack key on the server before switching to card."); const hours = Number(f.get("whatsapp_hold_hours") || 24); if (!(hours >= 1 && hours <= 72)) return fail("Hold WhatsApp orders for between 1 and 72 hours."); v = { payment_method: method, whatsapp_hold_hours: hours, tax_percent: tax, reservation_minutes: mins, gift_message_enabled: f.get("gift_message_enabled") === "on", gift_wrap_enabled: f.get("gift_wrap_enabled") === "on", gift_wrap_minor: parseMoney(String(f.get("gift_wrap") ?? "")) ?? 0 }; }
    else { v = Object.fromEntries(SETTING_KEYS[key].map((k) => [k, String(f.get(k) ?? "").trim().slice(0, 1000)])); for (const [k, x] of Object.entries(v)) { if (key === "social" && !isLink(k, x as string)) return fail("Links must start with https://"); if (/email$/.test(k) && x && !emailSchema.safeParse(x).success) return fail("Enter a valid email address."); if (k === "whatsapp" && x && !waDigits(x as string)) return fail("Write the WhatsApp number with its country code, like +234 902 571 8146."); } }
    await sql`insert into settings (key, value) values (${key}, ${json(v)}) on conflict (key) do update set value = excluded.value, updated_at = now()`; await audit(u, "settings.save", "settings", key, key === "commerce" ? v : undefined); return { ok: true, message: "Saved." };
  });
}
export async function setMaintenance(on: boolean): Promise<ActionResult> { return guard("settings", async (u) => { await sql`update settings set value = value || ${json({ maintenance: on })} where key = 'store'`; await audit(u, on ? "store.closed" : "store.opened", "settings", "store"); return { ok: true, message: on ? "The shop is closed to visitors." : "The shop is open." }; }); }
export async function setLaunch(what: "approve" | "unapprove" | "live" | "preview"): Promise<ActionResult> {
  return guard("launch", async (u) => {
    if (what === "live") { const bad = (await launchChecks()).filter((c) => !c.ok); if (bad.length) return fail(`Not ready: ${bad.map((b) => b.label.toLowerCase()).join(", ")}.`); }
    if (what === "live" || what === "preview") await sql`update settings set value = value || ${json({ mode: what })} where key = 'store'`; else await sql`insert into settings (key, value) values ('launch', ${json({ owner_approved: what === "approve" })}) on conflict (key) do update set value = excluded.value`;
    await audit(u, `store.${what}`, "settings", "store"); return { ok: true, message: what === "live" ? "The store is live and takes real payments." : "Saved." };
  });
}
const ROLES: Role[] = ["owner", "administrator", "order_manager", "inventory_manager"];
/** Staff are only ever created here, by the owner. There is no public route to a staff role. */
export async function saveStaff(_: unknown, f: FormData): Promise<ActionResult> {
  return guard("staff", async (u) => {
    const em = emailSchema.safeParse(f.get("email")), role = String(f.get("role")) as Role; if (!em.success) return fail("Enter a valid email address."); if (!ROLES.includes(role)) return fail("Choose a role."); if (em.data === u.email && role !== "owner") return fail("You cannot remove your own owner access.");
    const pw = newToken().slice(0, 16), [ex] = await sql`select id, email_verified_at from users where email = ${em.data}`;
    if (ex && !ex.email_verified_at) return fail("That person has an account but has not confirmed their email yet. Ask them to confirm it first."); // otherwise anyone could register a colleague's address and wait
    if (ex) { await sql`update users set role = ${role}, disabled_at = null where id = ${ex.id}`; await sql`delete from sessions where user_id = ${ex.id} and user_id <> ${u.id}`; } else await sql`insert into users (email, full_name, password_hash, role, email_verified_at) values (${em.data}, ${String(f.get("full_name") ?? "").trim().slice(0, 120)}, ${await hashPassword(pw)}, ${role}, now())`;
    await audit(u, "staff.save", "user", ex?.id ?? em.data, { role }); return { ok: true, message: ex ? "Role updated." : `Added. Temporary password, shown once: ${pw}` };
  });
}
export async function removeStaff(id: string): Promise<ActionResult> { return guard("staff", async (u) => { if (id === u.id) return fail("You cannot remove yourself."); await sql`update users set role = 'customer' where id = ${uuid.parse(id)}`; await sql`delete from sessions where user_id = ${id}`; await audit(u, "staff.remove", "user", id); return { ok: true, message: "Access removed." }; }); }

/** Removes personal details after a deletion request. Order records stay, because they are needed for accounts and tax. */
export async function eraseCustomer(id: string): Promise<ActionResult> {
  return guard("customers", async (u) => {
    await sql.begin(async (tx) => {
      const [c] = await tx`select email, role, deletion_requested_at from users where id = ${uuid.parse(id)} for update`;
      if (!c || c.role !== "customer") throw new Error("Only customer accounts can be erased."); if (!c.deletion_requested_at) throw new Error("This customer has not asked for deletion.");
      for (const t of ["sessions", "auth_tokens", "addresses", "wishlist_items", "carts"]) await tx`delete from ${tx(t)} where user_id = ${id}`;
      await tx`delete from newsletter_subscribers where email = ${c.email}`; await tx`delete from restock_requests where email = ${c.email}`; await tx`delete from drop_signups where email = ${c.email}`;
      await tx`update users set email = ${`erased-${id}@invalid`}, full_name = '', phone = null, password_hash = null, google_sub = null, notify_marketing = false, disabled_at = now() where id = ${id}`;
      await audit(u, "customer.erase", "user", id, undefined, tx);
    }); return { ok: true, message: "Personal details removed." };
  });
}
/** Tells newsletter subscribers that a collection is out. Safe to press twice: nobody gets the same announcement again. */
export async function announceCollection(id: string): Promise<ActionResult> {
  return guard("content", async (u) => {
    const [c] = await sql`select id, name, tagline, slug, published, release_at from collections where id = ${uuid.parse(id)}`;
    if (!c?.published || (c.release_at && c.release_at > new Date())) return fail("Publish the collection, and wait for its release time, before announcing it."); if (!emailOn()) return fail("Email sending is not set up yet, so nobody would get this. Set it up first.");
    const subs = await sql<{ email: string; unsubscribe_token: string }[]>`select email, unsubscribe_token from newsletter_subscribers where unsubscribed_at is null`, n: Record<string, number> = {};
    for (let i = 0; i < subs.length; i += 10) for (const r of await Promise.all(subs.slice(i, i + 10).map((s) => sendEmail("new_collection", s.email, { name: c.name, tagline: c.tagline, url: `${siteUrl()}/collections/${c.slug}`, unsubscribe: `${siteUrl()}/unsubscribe/${s.unsubscribe_token}` }, `drop:${c.id}:${s.email}`)))) n[r] = (n[r] ?? 0) + 1;
    await audit(u, "collection.announce", "collection", id, n);
    return { ok: true, message: [n.sent && `${n.sent} sent`, n.preview && `${n.preview} saved as previews because email is not set up`, n.failed && `${n.failed} failed`, n.duplicate && `${n.duplicate} already told`].filter(Boolean).join(", ") + (subs.length ? "." : "No subscribers yet.") };
  });
}
