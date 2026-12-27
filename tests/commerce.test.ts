import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { jar } from "./stubs/headers";
import sharp from "sharp";
import { GET as serve } from "@/app/uploads/[name]/route";
import { formatMoney } from "@/lib/money";
import { saveUpload } from "@/lib/storage";
import { orderMessage, waDigits } from "@/lib/whatsapp";
import { addToBag, sandboxPay, setCoupon, updateLine } from "@/app/actions/shop";
import { POST as webhook } from "@/app/api/paystack/webhook/route";
import { mergeGuest } from "@/lib/cart";
import { listProducts } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { confirmWhatsAppPayment, createOrder, getOrder, moveOrder, recordRefund, releaseExpired, settlePayment, startPayment, type CheckoutInput } from "@/lib/orders";
import { requestRestock } from "@/app/actions/shop";
import { notifyRestock } from "@/lib/notify";

const lagos = { country: "NG", state: "Lagos", city: "Ikeja", line1: "1 Test Street", postal_code: "" };
const variant = async (sku: string) => (await sql`select id, stock, reserved from variants where sku = ${sku}`)[0] as unknown as { id: string; stock: number; reserved: number };
const CAP = "YL-NHS-BLACK-RED-OS", SET = "YL-WODS-ROYAL-M";
async function shopper(sku: string, quantity = 1) {
  const vid = crypto.randomUUID(); jar.clear(); jar.set("yl_vid", vid);
  const r = await addToBag([{ variantId: (await variant(sku)).id, quantity }]); if (!r.ok) throw new Error(r.error);
  return (await sql`select id from carts where visitor_id = ${vid}`)[0].id as string;
}
async function input(cartId: string, over: Partial<CheckoutInput> = {}): Promise<CheckoutInput> {
  const [m] = await sql`select m.id from shipping_methods m join shipping_zones z on z.id = m.zone_id where z.name = 'Lagos' and m.kind = 'standard'`;
  const [t] = await sql`select sum(p.price_minor * ci.quantity)::bigint n from cart_items ci join variants v on v.id = ci.variant_id join products p on p.id = v.product_id where ci.cart_id = ${cartId}`;
  return { checkoutKey: crypto.randomUUID(), cartId, userId: null, email: "a@example.com", phone: "08000000000", fullName: "Ada Test", address: lagos, billing: null, shippingMethodId: m.id, notes: "", giftMessage: "", giftWrap: false, giftReceipt: false, expectedTotal: t.n + 350000, ...over };
}
const pay = async (orderId: string) => { await startPayment(orderId); const [p] = await sql`select reference, amount_minor from payments where order_id = ${orderId} order by created_at desc limit 1`; return p as unknown as { reference: string; amount_minor: number }; };
const settle = (p: { reference: string; amount_minor: number }, o: object = {}) => settlePayment({ provider: "sandbox", eventKey: `success:${p.reference}`, type: "charge.success", reference: p.reference, status: "success", amount: p.amount_minor, currency: "NGN", payload: {}, ...o });
const method = (m: "card" | "whatsapp") => sql`update settings set value = value || ${sql.json({ payment_method: m })} where key = 'commerce'`;
beforeEach(async () => { await method("card"); await sql`update variants set stock = 12, reserved = 0 where sku in (${CAP}, ${SET})`; await sql`delete from rate_limits`; });
afterAll(() => sql.end());

describe("checkout", () => {
  it("holds stock, then deducts it once when paid", async () => {
    const o = await createOrder(await input(await shopper(CAP, 2)));
    expect(await variant(CAP)).toMatchObject({ stock: 12, reserved: 2 });
    const p = await pay(o.id);
    expect(await settle(p)).toBe("paid");
    expect(await variant(CAP)).toMatchObject({ stock: 10, reserved: 0 });
    expect(await settle(p)).toBe("duplicate");
    expect(await settle(p, { eventKey: "another-event" })).toBe("already_processed");
    expect(await variant(CAP)).toMatchObject({ stock: 10, reserved: 0 });
    const mails = await sql`select template, status from emails where to_email = 'a@example.com'`;
    expect(mails.map((m) => m.template).sort()).toEqual(["order_confirmation", "payment_confirmation"]); expect(mails.every((m) => m.status === "preview")).toBe(true);
  });
  it("sells the last piece to exactly one of eight simultaneous shoppers", async () => {
    await sql`update variants set stock = 1 where sku = ${CAP}`;
    const inputs = []; for (let i = 0; i < 8; i++) inputs.push(await input(await shopper(CAP)));
    const r = await Promise.allSettled(inputs.map((i) => createOrder(i)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await variant(CAP)).toMatchObject({ stock: 1, reserved: 1 });
  });
  it("returns the same order for a double submit", async () => {
    const i = await input(await shopper(CAP)); const a = await createOrder(i), b = await createOrder(i);
    expect(b.id).toBe(a.id); expect((await variant(CAP)).reserved).toBe(1);
  });
  it("rejects a tampered or stale total", async () => { await expect(createOrder(await input(await shopper(SET), { expectedTotal: 100 }))).rejects.toThrow(/changed/); });
  it("refuses unpriced products", async () => {
    const i = await input(await shopper(SET));
    await sql`update products set price_minor = null, price_status = 'unconfirmed' where slug = 'win-or-die-set'`;
    await expect(createOrder(i)).rejects.toThrow(/price not confirmed/i);
    await sql`update products set price_minor = 8000000, price_status = 'demo' where slug = 'win-or-die-set'`;
  });
  it("blocks demo prices once the store is live", async () => {
    const i = await input(await shopper(SET));
    await sql`update settings set value = value || '{"mode":"live"}' where key = 'store'`;
    await expect(createOrder(i)).rejects.toThrow(/not on sale yet/i);
    await sql`update settings set value = value || '{"mode":"preview"}' where key = 'store'`;
  });
  it("releases stock from abandoned checkouts and lets the shopper retry", async () => {
    const o = await createOrder(await input(await shopper(CAP)));
    await pay(o.id); await sql`update inventory_reservations set expires_at = now() - interval '1 minute' where order_id = ${o.id}`;
    await releaseExpired(); expect((await variant(CAP)).reserved).toBe(0);
    expect(await settle(await pay(o.id))).toBe("paid"); expect(await variant(CAP)).toMatchObject({ stock: 11, reserved: 0 });
  });
});
describe("payments", () => {
  it("never marks an order paid when amount or currency differ", async () => {
    const o = await createOrder(await input(await shopper(CAP))), p = await pay(o.id);
    expect(await settle(p, { amount: p.amount_minor - 1 })).toBe("mismatch"); expect(await settle(p, { currency: "USD", eventKey: "usd" })).toBe("mismatch");
    expect((await sql`select payment_status, needs_attention from orders where id = ${o.id}`)[0]).toMatchObject({ payment_status: "pending", needs_attention: expect.stringContaining("does not match") });
  });
  it("records a failure and allows a retry", async () => {
    const o = await createOrder(await input(await shopper(CAP))), p = await pay(o.id);
    expect(await settle(p, { status: "failed", eventKey: `failed:${p.reference}` })).toBe("failed");
    expect(await settle(await pay(o.id))).toBe("paid");
  });
  it("accepts only correctly signed webhooks, once", async () => {
    process.env.PAYSTACK_SECRET_KEY = "sk_unit_dummy";
    const o = await createOrder(await input(await shopper(CAP))); const ref = `T-${crypto.randomUUID()}`;
    await sql`insert into payments (order_id, provider, reference, amount_minor, currency) values (${o.id}, 'paystack', ${ref}, ${o.total_minor}, 'NGN')`;
    const raw = JSON.stringify({ event: "charge.success", data: { status: "success", reference: ref, amount: o.total_minor, currency: "NGN" } });
    const send = (sig: string) => webhook(new Request("http://x/api/paystack/webhook", { method: "POST", body: raw, headers: { "x-paystack-signature": sig } }));
    expect((await send("bad")).status).toBe(401);
    const sig = createHmac("sha512", "sk_unit_dummy").update(raw).digest("hex");
    const many = await Promise.all([send(sig), send(sig), send(sig)].map(async (r) => ((await (await r).json()) as { outcome: string }).outcome));
    expect(many.filter((x) => x === "paid")).toHaveLength(1); expect((await variant(CAP)).stock).toBe(11);
    process.env.PAYSTACK_SECRET_KEY = "";
  });
});
describe("WhatsApp ordering", () => {
  const staff = async () => (await sql`insert into users (email, role) values (${`${crypto.randomUUID()}@x.co`}, 'owner') returning *`)[0] as never;
  const place = async (email = "a@example.com") => { await method("whatsapp"); const o = await createOrder(await input(await shopper(CAP, 2), { email })); await startPayment(o.id); return o; };
  it("saves the order unpaid, holds stock for a day and tells the shop", async () => {
    const o = await place("wa@example.com"), full = (await getOrder({ id: o.id }))!;
    expect(full).toMatchObject({ payment_status: "pending", fulfilment_status: "awaiting_payment", paid_at: null });
    const h = (+new Date(full.held_until!) - Date.now()) / 36e5; expect(h).toBeGreaterThan(23.9); expect(h).toBeLessThan(24.1);
    await startPayment(o.id); expect((await getOrder({ id: o.id }))!.payments).toHaveLength(1); // pressing twice changes nothing
    expect((await sql`select template from emails where dedupe_key like ${`%${o.id}`}`).map((e) => e.template).sort()).toEqual(["admin_new_order", "order_received"]);
    const msg = orderMessage(full, "YAG LUX"); expect(msg).toContain("TEST ORDER"); expect(msg).toContain(o.number); expect(msg).toContain(`Total: ${formatMoney(o.total_minor)}`); expect(msg).toContain("1 Test Street, Ikeja, Lagos"); expect(msg).not.toContain(o.access_token);
  });
  it("is paid only when staff confirm, and only once", async () => {
    const o = await place(), me = await staff(); await expect(confirmWhatsAppPayment(o.number, "guess", "", me)).rejects.toThrow(/how the customer paid/);
    const r = await Promise.allSettled([1, 2, 3].map(() => confirmWhatsAppPayment(o.number, "bank_transfer", "GTB 1", me))); expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await variant(CAP)).toMatchObject({ stock: 10, reserved: 0 }); expect(await getOrder({ id: o.id })).toMatchObject({ payment_status: "paid", fulfilment_status: "confirmed" });
    expect(await sql`select 1 from audit_logs where action = 'order.payment_confirmed' and entity_id = ${o.number}`).toHaveLength(1);
    await recordRefund(o.number, 100000, "partial", me, async () => { throw new Error("must not call Paystack"); }); expect((await getOrder({ id: o.id }))!.refunds[0].method).toBe("recorded");
  });
  it("cannot be paid by the simulator or confirmed after cancelling", async () => {
    const o = await place(), me = await staff(), [p] = await sql`select reference from payments where order_id = ${o.id}`; expect((await sandboxPay(p.reference, "success")).ok).toBe(false);
    await moveOrder(o.number, "cancelled", me); expect((await variant(CAP)).reserved).toBe(0); await expect(confirmWhatsAppPayment(o.number, "cash", "", me)).rejects.toThrow(/not waiting/);
  });
  it("lets go of stock after the hold, and flags a late payment when it has sold out", async () => {
    const o = await place(), me = await staff(); await sql`update inventory_reservations set expires_at = now() - interval '1 minute' where order_id = ${o.id}`; await releaseExpired();
    expect((await variant(CAP)).reserved).toBe(0); expect((await getOrder({ id: o.id }))!.held_until).toBeNull();
    await sql`update variants set stock = 0 where sku = ${CAP}`; await confirmWhatsAppPayment(o.number, "bank_transfer", "", me); expect(await getOrder({ id: o.id })).toMatchObject({ payment_status: "paid", needs_attention: expect.stringContaining("sold out") });
  });
  it("card orders cannot be confirmed by hand", async () => { const o = await createOrder(await input(await shopper(CAP))); await pay(o.id); await expect(confirmWhatsAppPayment(o.number, "cash", "", await staff())).rejects.toThrow(/Only orders placed through WhatsApp/); });
  it("writes numbers the way WhatsApp needs them", () => { expect(waDigits("+234 902 571 8146")).toBe("2349025718146"); expect(waDigits("0803 000 0000", "NG")).toBe("2348030000000"); expect(waDigits("0803 000 0000", "GH")).toBe(""); expect(waDigits("")).toBe(""); });
});
describe("uploads", () => {
  it("stores a re-encoded photo in the database and serves it", async () => {
    const png = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: "#d3131b" } }).png().toBuffer(), u = await saveUpload(new File([new Uint8Array(png)], "a.png", { type: "image/png" })); expect(u).toMatchObject({ width: 2000, type: "image" });
    const get = (name: string) => serve(new Request("http://x"), { params: Promise.resolve({ name }) }), r = await get(u.url.split("/").pop()!); expect(r.headers.get("content-type")).toBe("image/webp"); expect((await sharp(Buffer.from(await r.arrayBuffer())).metadata()).width).toBe(2000);
    expect((await get("../../.env")).status).toBe(404); expect((await get(`${crypto.randomUUID()}.webp`)).status).toBe(404); await expect(saveUpload(new File(["<script>"], "a.png", { type: "image/png" }))).rejects.toThrow(/JPG, PNG/);
  });
});
describe("after the sale", () => {
  it("follows the status flow, restocks on cancel, caps refunds", async () => {
    const [u] = await sql`insert into users (email, role) values (${`${crypto.randomUUID()}@x.co`}, 'owner') returning *`; const actor = u as never;
    const o = await createOrder(await input(await shopper(CAP, 3))); await settle(await pay(o.id));
    await expect(moveOrder(o.number, "delivered", actor)).rejects.toThrow(/cannot go/);
    await moveOrder(o.number, "processing", actor); await moveOrder(o.number, "cancelled", actor); expect((await variant(CAP)).stock).toBe(12);
    await recordRefund(o.number, 100000, "partial", actor, async () => null);
    await expect(recordRefund(o.number, o.total_minor, "too much", actor, async () => null)).rejects.toThrow(/more than/);
    await recordRefund(o.number, o.total_minor - 100000, "rest", actor, async () => null);
    expect((await sql`select payment_status from orders where id = ${o.id}`)[0].payment_status).toBe("refunded");
  });
  it("keeps restock alerts until email works, then sends each once", async () => {
    await sql`update variants set stock = 0 where sku = ${CAP}`; const v = await variant(CAP);
    await requestRestock(v.id, "Wait@Example.com"); await requestRestock(v.id, "wait@example.com");
    expect(await notifyRestock([v.id])).toBe(0); await sql`update variants set stock = 5 where id = ${v.id}`;
    expect(await notifyRestock([v.id])).toBe(0); expect(await sql`select 1 from restock_requests where variant_id = ${v.id} and notified_at is null`).toHaveLength(1); // email is off: nothing used up
    const mail = vi.fn(async () => Response.json({ id: "m1" })); vi.stubGlobal("fetch", mail); vi.stubEnv("RESEND_API_KEY", "re_test"); vi.stubEnv("EMAIL_FROM", "shop@example.com");
    try { expect(await notifyRestock([v.id])).toBe(1); expect(await notifyRestock([v.id])).toBe(0); expect(mail).toHaveBeenCalledTimes(1); expect((await sql`select status from emails where to_email = 'wait@example.com'`)[0].status).toBe("sent"); } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });
});
describe("bag", () => {
  it("checks stock, coupons and merges into an account", async () => {
    await sql`update variants set stock = 3 where sku = ${CAP}`; await shopper(CAP, 2);
    const vid = jar.get("yl_vid")!; expect((await addToBag([{ variantId: (await variant(CAP)).id, quantity: 5 }])).ok).toBe(false);
    expect(await setCoupon("nope")).toMatchObject({ ok: false }); const c = await setCoupon("preview10"); expect(c.ok && c.data!.discountMinor).toBe(1000000);
    const line = c.ok ? c.data!.lines[0].id : ""; expect((await updateLine(line, { quantity: 9 })).ok).toBe(false);
    const [u] = await sql`insert into users (email) values (${`${vid}@x.co`}) returning id`; await sql`insert into carts (user_id) values (${u.id})`; await mergeGuest(u.id);
    expect(await sql`select ci.quantity from cart_items ci join carts c on c.id = ci.cart_id where c.user_id = ${u.id}`).toMatchObject([{ quantity: 2 }]); expect(await sql`select 1 from carts where visitor_id = ${vid}`).toHaveLength(0);
  });
});
describe("catalogue", () => {
  it("filters, sorts and forgives typos", async () => {
    expect((await listProducts({ category: "caps" })).total).toBe(1); expect((await listProducts({ colours: ["Checker"] })).total).toBe(2);
    expect((await listProducts({ q: "tracksut" })).items[0].slug).toBe("contour-tracksuit"); expect((await listProducts({ q: "zzzzqq" })).total).toBe(0);
    const p = (await listProducts({ sort: "price-asc" })).items.map((i) => i.price_minor ?? Infinity); expect(p).toEqual([...p].sort((a, b) => (a === b ? 0 : a - b))); // pieces without a price come last
  });
});
