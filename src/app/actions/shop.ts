"use server";
import { z } from "zod";
import { clientIp, currentUser, ensureVisitor, newToken, rateLimit, visitorId } from "@/lib/auth";
import { ensureCart, findCart, getBag, loadLines, checkCoupon } from "@/lib/cart";
import { sql } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { CheckoutError, createOrder, getOrder, settlePayment, shippingOptions, startPayment, type ShipOption } from "@/lib/orders";
import { siteUrl } from "@/lib/settings";
import { OFFLINE, rememberTempBag, restoreTempBag } from "@/lib/temp-bag";
import { tempDb } from "@/lib/temp-db";
import type { ActionResult, Bag } from "@/lib/types";
import { checkoutSchema, email as emailSchema, fieldErrors, type CheckoutValues } from "@/lib/validate";

const id = z.uuid();
const fail = (error: string, fields?: Record<string, string>) => ({ ok: false as const, error, fields });
const bagOk = async (message?: string): Promise<ActionResult<Bag>> => { await rememberTempBag(await visitorId()); return { ok: true, message, data: await getBag() }; };
const BUSY = "Too many tries. Wait a minute and try again.";

export async function addToBag(items: { variantId: string; bottomVariantId?: string | null; quantity: number }[]): Promise<ActionResult<Bag>> {
  const p = z.array(z.object({ variantId: id, bottomVariantId: id.nullish(), quantity: z.number().int().min(1).max(20) })).min(1).max(10).safeParse(items);
  if (!p.success) return fail("Choose a size first.");
  if (!(await rateLimit("bag", 120, 60))) return fail(BUSY);
  const ids = p.data.flatMap((i) => [i.variantId, i.bottomVariantId]).filter(Boolean) as string[];
  const vs = await sql<{ id: string; product_id: string; part: string; set_mode: string; avail: number; ok: boolean }[]>`select v.id, v.product_id, v.part, p.set_mode, v.stock - v.reserved avail,
    (v.active and p.status = 'active' and (p.release_at is null or p.release_at <= now()) and coalesce(v.price_override_minor, p.price_minor) is not null) ok from variants v join products p on p.id = v.product_id where v.id in ${sql(ids)}`;
  const by = new Map(vs.map((v) => [v.id, v]));
  for (const i of p.data) {
    const v = by.get(i.variantId), b = i.bottomVariantId ? by.get(i.bottomVariantId) : null;
    if (!v?.ok || (i.bottomVariantId && !b?.ok)) return fail("That piece is not available right now.");
    if (v.set_mode === "split_sizes" ? !(v.part === "top" && b?.part === "bottom" && b.product_id === v.product_id) : v.part !== "whole" || b) return fail("Choose a size for the top and the bottom.");
    if (Math.min(v.avail, b?.avail ?? Infinity) < i.quantity) return fail(v.avail > 0 ? `Only ${Math.min(v.avail, b?.avail ?? Infinity)} left in that size.` : "That size is sold out.");
  }
  const cart = await ensureCart();
  for (const i of p.data) {
    const v = by.get(i.variantId)!, b = i.bottomVariantId ? by.get(i.bottomVariantId) : null, max = Math.min(20, v.avail, b?.avail ?? 20);
    await sql`insert into cart_items (cart_id, variant_id, bottom_variant_id, quantity) values (${cart}, ${i.variantId}, ${i.bottomVariantId ?? null}, ${i.quantity})
      on conflict (cart_id, variant_id, bottom_variant_id) do update set quantity = least(${max}, case when cart_items.saved_for_later then 0 else cart_items.quantity end + excluded.quantity), saved_for_later = false`;
  }
  return bagOk("Added to your bag");
}
export async function updateLine(lineId: string, change: { quantity?: number; saved?: boolean; remove?: boolean; variantId?: string }): Promise<ActionResult<Bag>> {
  const p = z.object({ quantity: z.number().int().min(1).max(20).optional(), saved: z.boolean().optional(), remove: z.boolean().optional(), variantId: id.optional() }).safeParse(change);
  if (!p.success || !id.safeParse(lineId).success) return fail("That did not work. Refresh and try again.");
  const cart = await findCart(); if (!cart) return fail("Your bag is empty.");
  const c = p.data;
  if (c.remove) await sql`delete from cart_items where id = ${lineId} and cart_id = ${cart.id}`;
  else if (c.variantId) {
    // only to another variant of the same product
    const [ok] = await sql<{ quantity: number }[]>`select ci.quantity from cart_items ci join variants a on a.id = ci.variant_id join variants b on b.product_id = a.product_id and b.part = a.part
      where ci.id = ${lineId} and ci.cart_id = ${cart.id} and b.id = ${c.variantId} and b.active and b.stock - b.reserved > 0`;
    if (!ok) return fail("That option is sold out.");
    await sql.begin(async (tx) => {
      const [old] = await tx`delete from cart_items where id = ${lineId} returning bottom_variant_id, quantity, created_at`;
      if (old) await tx`insert into cart_items (cart_id, variant_id, bottom_variant_id, quantity, created_at) values (${cart.id}, ${c.variantId!}, ${old.bottom_variant_id}, ${old.quantity}, ${old.created_at})
        on conflict (cart_id, variant_id, bottom_variant_id) do update set quantity = least(20, cart_items.quantity + excluded.quantity), saved_for_later = false`;
    });
  } else {
    if (c.quantity) {
      const line = (await loadLines(cart.id)).find((l) => l.id === lineId);
      if (line && c.quantity > line.max) return fail(line.max > 0 ? `Only ${line.max} left in that size.` : "That size is sold out.");
    }
    await sql`update cart_items set quantity = coalesce(${c.quantity ?? null}, quantity), saved_for_later = coalesce(${c.saved ?? null}, saved_for_later) where id = ${lineId} and cart_id = ${cart.id}`;
  }
  return bagOk();
}
export async function setCoupon(code: string | null): Promise<ActionResult<Bag>> {
  const cart = await findCart(); if (!cart) return fail("Your bag is empty.");
  if (code === null) { await sql`update carts set coupon_code = null where id = ${cart.id}`; return bagOk(); }
  if (!(await rateLimit("coupon", 15, 300))) return fail(BUSY);
  const clean = code.trim().toUpperCase().slice(0, 40); if (!clean) return fail("Enter a code.");
  const user = await currentUser(), r = await checkCoupon(clean, (await loadLines(cart.id)).filter((l) => !l.saved && l.unitMinor != null), user?.email ?? null);
  if (!r.ok) return fail(r.reason);
  await sql`update carts set coupon_code = ${clean} where id = ${cart.id}`;
  return bagOk("Code applied");
}
export async function toggleWishlist(productId: string, colourId?: string | null): Promise<ActionResult<string[]>> {
  if (!id.safeParse(productId).success) return fail("That did not work.");
  const user = await currentUser(), vid = user ? null : await ensureVisitor();
  await restoreTempBag(vid);
  const mine = user ? sql`user_id = ${user.id}` : sql`visitor_id = ${vid} and user_id is null`;
  const del = await sql`delete from wishlist_items where ${mine} and product_id = ${productId}`;
  if (!del.count) await sql`insert into wishlist_items (user_id, visitor_id, product_id, colour_id) values (${user?.id ?? null}, ${vid}, ${productId}, ${colourId ?? null}) on conflict do nothing`;
  await rememberTempBag(vid);
  return { ok: true, message: del.count ? "Removed from wishlist" : "Saved to wishlist", data: (await sql<{ product_id: string }[]>`select product_id from wishlist_items where ${mine} order by created_at desc`).map((r) => r.product_id) };
}

export async function getShipping(country: string, state: string): Promise<ShipOption[]> {
  const cart = await findCart(); if (!cart || country.length !== 2) return [];
  const bag = await getBag();
  return shippingOptions(country, state.slice(0, 80), bag.lines, bag.subtotalMinor - bag.discountMinor, bag.freeShipping);
}
export async function placeOrder(values: CheckoutValues): Promise<ActionResult<{ url: string }>> {
  const p = checkoutSchema.safeParse(values);
  if (!p.success) return fail("Check the highlighted fields.", fieldErrors(p.error));
  if (tempDb) return fail("This is a design preview, so orders are off. They switch on when the store's database is connected.");
  if (!(await rateLimit("checkout", 12, 600))) return fail("Too many checkout attempts. Wait a few minutes and try again.");
  const [user, cart] = await Promise.all([currentUser(), findCart()]);
  if (!cart) return fail("Your bag is empty.");
  try {
    const order = await createOrder({ ...p.data, cartId: cart.id, userId: user?.id ?? null });
    if (user && p.data.saveAddress) {
      const a = p.data.address;
      await sql`insert into addresses (user_id, full_name, phone, country, state, city, line1, postal_code) select ${user.id}, ${p.data.fullName}, ${p.data.phone}, ${a.country}, ${a.state}, ${a.city}, ${a.line1}, ${a.postal_code}
        where not exists (select 1 from addresses where user_id = ${user.id} and line1 = ${a.line1} and city = ${a.city})`;
    }
    const url = await startPayment(order.id);
    return { ok: true, data: { url } };
  } catch (e) {
    if (e instanceof CheckoutError) return fail(e.message);
    console.error("checkout failed", e);
    return fail("We could not start your payment. Nothing has been charged. Try again.");
  }
}
export async function retryPayment(token: string): Promise<ActionResult<{ url: string }>> {
  const o = await getOrder({ token }); if (!o) return fail("We could not find that order.");
  try { return { ok: true, data: { url: await startPayment(o.id) } }; } catch (e) { if (!(e instanceof CheckoutError)) console.error(e); return fail(e instanceof CheckoutError ? e.message : "We could not start your payment. Try again."); }
}
/** Built-in payment simulator. Only ever settles sandbox payments on sandbox orders. */
export async function sandboxPay(reference: string, status: "success" | "failed" | "abandoned"): Promise<ActionResult<{ url: string }>> {
  const [p] = await sql<{ amount_minor: number; currency: string; access_token: string }[]>`select p.amount_minor, p.currency, o.access_token from payments p join orders o on o.id = p.order_id where p.reference = ${reference} and p.provider = 'sandbox' and o.mode = 'sandbox'`;
  if (!p || !["success", "failed", "abandoned"].includes(status)) return fail("That test payment does not exist.");
  await settlePayment({ provider: "sandbox", eventKey: `${status}:${reference}`, type: `charge.${status}`, reference, status, amount: p.amount_minor, currency: p.currency, channel: "test", reason: status === "failed" ? "Declined by the test bank." : status === "abandoned" ? "Payment was not completed." : undefined, payload: { simulated: true, status } });
  return { ok: true, data: { url: `/order/${p.access_token}` } };
}
/** Clears the bag once the shopper lands on a paid order, or one placed through WhatsApp. */
export async function clearPaidBag(token: string) {
  const [cart, o] = await Promise.all([findCart(), getOrder({ token })]);
  // a WhatsApp order is complete for the shopper once it is placed
  const at = o?.paid_at ?? (o?.payments.at(-1)?.provider === "whatsapp" ? o.created_at : null);
  if (!cart || !o || !at || Date.now() - new Date(at).getTime() > 36e5) return;
  const ids = o.items.map((i) => i.variant_id).filter(Boolean) as string[];
  if (ids.length) await sql`delete from cart_items where cart_id = ${cart.id} and not saved_for_later and created_at < ${at} and variant_id in ${sql(ids)}`;
  await sql`update carts set coupon_code = null where id = ${cart.id}`;
}

export async function trackOrder(_: unknown, f: FormData): Promise<ActionResult<{ url: string }>> {
  if (!(await rateLimit("track", 10, 600))) return fail(BUSY);
  const number = String(f.get("number") ?? "").trim().toUpperCase(), em = String(f.get("email") ?? "").trim().toLowerCase();
  const [o] = await sql<{ access_token: string }[]>`select access_token from orders where number = ${number} and email = ${em}`;
  return o ? { ok: true, data: { url: `/track-order/${o.access_token}` } } : fail("No order matches that number and email. The number is on your order page and in the WhatsApp message you sent us.");
}
export async function subscribe(_: unknown, f: FormData): Promise<ActionResult> {
  if (f.get("website")) return { ok: true, message: "You’re on the list." }; // honeypot
  const e = emailSchema.safeParse(f.get("email")); if (!e.success) return fail("Enter a valid email address.");
  if (f.get("consent") !== "on") return fail("Tick the box so we can email you.");
  if (tempDb) return fail(OFFLINE);
  if (!(await rateLimit("subscribe", 6, 600))) return fail(BUSY);
  const token = newToken();
  const [r] = await sql<{ unsubscribe_token: string; fresh: boolean }[]>`insert into newsletter_subscribers (email, consent_text, unsubscribe_token) values (${e.data}, ${"Email me about drops, restocks, releases and offers. I can unsubscribe any time."}, ${token})
    on conflict (email) do update set unsubscribed_at = null, consented_at = case when newsletter_subscribers.unsubscribed_at is null then newsletter_subscribers.consented_at else now() end returning unsubscribe_token, unsubscribe_token = ${token} as fresh`;
  if (r.fresh) await sendEmail("newsletter_welcome", e.data, { unsubscribe: `${siteUrl()}/unsubscribe/${r.unsubscribe_token}` });
  return { ok: true, message: "You’re on the list." };
}
export async function unsubscribe(token: string) { await sql`update newsletter_subscribers set unsubscribed_at = coalesce(unsubscribed_at, now()) where unsubscribe_token = ${token}`; }
export async function requestRestock(variantId: string, em: string): Promise<ActionResult> {
  const e = emailSchema.safeParse(em); if (!e.success || !id.safeParse(variantId).success) return fail("Enter a valid email address.");
  if (tempDb) return fail(OFFLINE);
  if (!(await rateLimit("restock", 12, 600))) return fail(BUSY);
  await sql`insert into restock_requests (variant_id, email) select id, ${e.data} from variants where id = ${variantId} on conflict do nothing`;
  return { ok: true, message: "We’ll email you once when it’s back." };
}
export async function dropSignup(collectionId: string, em: string): Promise<ActionResult> {
  const e = emailSchema.safeParse(em); if (!e.success || !id.safeParse(collectionId).success) return fail("Enter a valid email address.");
  if (tempDb) return fail(OFFLINE);
  if (!(await rateLimit("drop", 12, 600))) return fail(BUSY);
  await sql`insert into drop_signups (collection_id, email) select id, ${e.data} from collections where id = ${collectionId} and release_at > now() on conflict do nothing`;
  return { ok: true, message: "Done. We’ll email you when it opens." };
}
export async function sendEnquiry(_: unknown, f: FormData): Promise<ActionResult> {
  if (f.get("website")) return { ok: true, message: "Message sent." };
  const p = z.object({ topic: z.enum(["Order support", "Delivery enquiry", "Returns and exchanges", "Product question", "Something else"]), name: z.string().trim().min(2, "Enter your name.").max(120), email: emailSchema, phone: z.string().trim().max(30), order_number: z.string().trim().max(20), message: z.string().trim().min(10, "Tell us a little more.").max(3000) })
    .safeParse({ topic: f.get("topic"), name: f.get("name"), email: f.get("email"), phone: f.get("phone") ?? "", order_number: f.get("order_number") ?? "", message: f.get("message") });
  if (!p.success) return fail("Check the highlighted fields.", fieldErrors(p.error));
  if (tempDb) return fail("This is a design preview, so messages are off. Use WhatsApp or email instead.");
  if (!(await rateLimit("enquiry", 5, 900, await clientIp()))) return fail(BUSY);
  await sql`insert into enquiries ${sql(p.data)}`;
  return { ok: true, message: "Message sent. We’ll reply by email." };
}
export async function submitReview(_: unknown, f: FormData): Promise<ActionResult> {
  const p = z.object({ token: z.string().max(100), item: id, rating: z.coerce.number().int().min(1).max(5), author_name: z.string().trim().min(2).max(60), body: z.string().trim().max(2000) }).safeParse(Object.fromEntries(f));
  if (!p.success) return fail("Pick a rating and add your name.");
  const o = await getOrder({ token: p.data.token }), it = o?.items.find((i) => i.id === p.data.item);
  if (!o || o.fulfilment_status !== "delivered" || !it?.product_id) return fail("You can review a piece once it has been delivered.");
  const r = await sql`insert into reviews (product_id, order_item_id, author_name, rating, body) values (${it.product_id}, ${it.id}, ${p.data.author_name}, ${p.data.rating}, ${p.data.body}) on conflict do nothing`;
  return r.count ? { ok: true, message: "Thanks. Your review will appear once we have checked it." } : fail("You have already reviewed this piece.");
}
export async function requestReturn(_: unknown, f: FormData): Promise<ActionResult> {
  const p = z.object({ token: z.string().max(100), kind: z.enum(["return", "exchange"]), reason: z.string().trim().min(5, "Tell us what is wrong.").max(1500) }).safeParse(Object.fromEntries(f));
  if (!p.success) return fail("Tell us what is wrong.");
  const o = await getOrder({ token: p.data.token });
  if (o?.fulfilment_status !== "delivered") return fail("You can ask for a return once the order has been delivered.");
  const [open] = await sql`select 1 from return_requests where order_id = ${o.id} and status = 'open'`;
  if (open) return fail("We already have an open request for this order.");
  await sql`insert into return_requests (order_id, kind, reason) values (${o.id}, ${p.data.kind}, ${p.data.reason})`;
  return { ok: true, message: "Request sent. We’ll email you with the next step." };
}
