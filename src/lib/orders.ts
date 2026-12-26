import "server-only";
import { audit, newToken, type User } from "./auth";
import { checkCoupon, loadLines, priceLines } from "./cart";
import { json, sql, type Db, type Tx } from "./db";
import { sendEmail } from "./email";
import { initTransaction, paystackMode } from "./paystack";
import { shippingCost, subtotalOf, totals } from "./pricing";
import { getSettings, holdMinutes, paysByWhatsApp, siteUrl } from "./settings";
import type { BagLine } from "./types";

export class CheckoutError extends Error {}
export type Address = { country: string; state: string; city: string; line1: string; postal_code: string };
export type CheckoutInput = {
  checkoutKey: string; cartId: string; userId: string | null; email: string; phone: string; fullName: string; address: Address; billing: Address | null;
  shippingMethodId: string; notes: string; giftMessage: string; giftWrap: boolean; giftReceipt: boolean; expectedTotal: number;
};
export type Order = {
  id: string; number: string; access_token: string; user_id: string | null; mode: "sandbox" | "live"; email: string; phone: string; full_name: string; shipping_address: Address; billing_address: Address | null;
  shipping_label: string; delivery_notes: string; gift_message: string; gift_wrap: boolean; gift_receipt: boolean; currency: string; subtotal_minor: number; discount_minor: number; shipping_minor: number; gift_minor: number; tax_minor: number; total_minor: number;
  coupon_code: string | null; payment_status: string; fulfilment_status: string; needs_attention: string | null; paid_at: Date | null; created_at: Date;
};
export type OrderItem = { id: string; product_id: string | null; variant_id: string | null; bottom_variant_id: string | null; product_name: string; product_slug: string; colour_name: string; size_label: string; sku: string; image_url: string | null; unit_price_minor: number; quantity: number; price_status: string };
export type OrderEvent = { id: string; type: string; message: string; customer_visible: boolean; created_at: Date; actor: string | null };
export type FullOrder = Order & { held_until: string | null; items: OrderItem[]; events: OrderEvent[]; shipment: { courier: string; tracking_number: string; tracking_url: string } | null; payments: { id: string; provider: string; reference: string; amount_minor: number; status: string; channel: string | null; failure_reason: string | null; created_at: Date }[]; refunds: { id: string; amount_minor: number; reason: string; method: string; created_at: Date }[] };

// ───────────── shipping options ─────────────
export type ShipOption = { id: string; name: string; kind: string; cost: number; min_days: number | null; max_days: number | null; rate_status: string };
export async function shippingOptions(country: string, state: string, lines: BagLine[], discounted: number, freeShipping: boolean, db: Db = sql, storeMode?: "preview" | "live"): Promise<ShipOption[]> {
  const mode = storeMode ?? (await getSettings()).store.mode;
  // most specific zone wins: matching state, then whole country, then "everywhere else"
  const [zone] = await db<{ id: string }[]>`select id from shipping_zones where active and (${country} = any(countries) or '*' = any(countries))
    and (states = '{}' or lower(${state}) = any(select lower(s) from unnest(states) s)) order by (states <> '{}') desc, (${country} = any(countries)) desc, sort limit 1`;
  if (!zone) return [];
  const ms = await db<(ShipOption & { rate_minor: number | null; per_kg_minor: number; free_over_minor: number | null })[]>`select id, name, kind, rate_minor, per_kg_minor, free_over_minor, min_days, max_days, rate_status from shipping_methods where zone_id = ${zone.id} and active order by sort`;
  return ms.flatMap((m) => { const cost = shippingCost(m, priceLines(lines), discounted, freeShipping); return cost == null || (mode === "live" && m.rate_status !== "confirmed") ? [] : [{ id: m.id, name: m.name, kind: m.kind, cost, min_days: m.min_days, max_days: m.max_days, rate_status: m.rate_status }]; });
}

// ───────────── stock holds ─────────────
const need = (items: { variant_id: string | null; bottom_variant_id: string | null; quantity: number }[]) => {
  const m = new Map<string, number>();
  for (const i of items) for (const v of [i.variant_id, i.bottom_variant_id]) if (v) m.set(v, (m.get(v) ?? 0) + i.quantity);
  return [...m].sort(([a], [b]) => (a < b ? -1 : 1)); // fixed lock order prevents deadlocks
};
async function hold(tx: Tx, orderId: string, items: Parameters<typeof need>[0], minutes: number) {
  for (const [vid, q] of need(items)) {
    // single conditional update: two shoppers cannot both take the last piece
    const r = await tx`update variants set reserved = reserved + ${q} where id = ${vid} and stock - reserved >= ${q}`;
    if (!r.count) throw new CheckoutError("Something in your bag has just sold out. Review your bag and try again.");
    await tx`insert into inventory_reservations (order_id, variant_id, quantity, expires_at) values (${orderId}, ${vid}, ${q}, now() + ${minutes} * interval '1 minute')`;
  }
}
async function release(tx: Tx, orderId: string) {
  const held = await tx<{ variant_id: string; quantity: number }[]>`update inventory_reservations set status = 'released' where order_id = ${orderId} and status = 'held' returning variant_id, quantity`;
  for (const h of [...held].sort((a, b) => (a.variant_id < b.variant_id ? -1 : 1))) await tx`update variants set reserved = reserved - ${h.quantity} where id = ${h.variant_id}`;
}
/** Frees stock held by checkouts that were never paid. Runs before each checkout and from /api/cron. */
export async function releaseExpired() {
  const due = await sql<{ order_id: string }[]>`select distinct order_id from inventory_reservations where status = 'held' and expires_at < now() limit 100`;
  for (const d of due) await sql.begin(async (tx) => {
    const [o] = await tx`select id, payment_status from orders where id = ${d.order_id} for update`;
    if (o && o.payment_status !== "paid") { await release(tx, d.order_id); await tx`update payments set status = 'abandoned' where order_id = ${d.order_id} and status = 'pending'`; }
  });
  return due.length;
}

// ───────────── checkout ─────────────
export async function createOrder(input: CheckoutInput): Promise<Order> {
  await releaseExpired();
  const settings = await getSettings(), { store, commerce } = settings;
  return sql.begin(async (tx) => {
    const [dupe] = await tx<Order[]>`select * from orders where checkout_key = ${input.checkoutKey}`;
    if (dupe) return dupe;
    await tx`select id from carts where id = ${input.cartId} for update`;
    const lines = (await loadLines(input.cartId, tx, store.mode)).filter((l) => !l.saved);
    if (!lines.length) throw new CheckoutError("Your bag is empty.");
    const bad = lines.find((l) => l.issue);
    if (bad) throw new CheckoutError(`${bad.name} in ${bad.colour}, ${bad.size}: ${bad.issue!.toLowerCase()}. Update your bag to continue.`);
    const [cart] = await tx<{ coupon_code: string | null }[]>`select coupon_code from carts where id = ${input.cartId}`;
    let discount = 0, freeShip = false, code: string | null = null;
    if (cart.coupon_code) {
      const r = await checkCoupon(cart.coupon_code, lines, input.email, tx, true);
      if (!r.ok) throw new CheckoutError(`${cart.coupon_code}: ${r.reason} Remove the code to continue.`);
      discount = r.discountMinor; freeShip = r.freeShipping; code = r.coupon.code;
    }
    const subtotal = subtotalOf(priceLines(lines));
    const method = (await shippingOptions(input.address.country, input.address.state, lines, subtotal - discount, freeShip, tx, store.mode)).find((m) => m.id === input.shippingMethodId);
    if (!method) throw new CheckoutError("Choose a delivery option for this address.");
    const gift = input.giftWrap && commerce.gift_wrap_enabled ? commerce.gift_wrap_minor : 0;
    const t = totals({ subtotal, discount, shipping: method.cost, gift, taxPercent: commerce.tax_percent });
    if (t.total !== input.expectedTotal) throw new CheckoutError("A price or delivery fee changed while you were checking out. Check the new total, then pay.");
    const [o] = await tx<Order[]>`insert into orders ${tx({
      access_token: newToken(), checkout_key: input.checkoutKey, user_id: input.userId, mode: store.mode === "live" ? "live" : "sandbox", email: input.email, phone: input.phone, full_name: input.fullName,
      shipping_address: json(input.address) as never, billing_address: (input.billing ? json(input.billing) : null) as never, shipping_method_id: method.id, shipping_label: method.name, delivery_notes: input.notes,
      gift_message: commerce.gift_message_enabled ? input.giftMessage : "", gift_wrap: gift > 0 || (input.giftWrap && commerce.gift_wrap_enabled), gift_receipt: input.giftReceipt,
      subtotal_minor: subtotal, discount_minor: discount, shipping_minor: method.cost, gift_minor: gift, tax_minor: t.tax, total_minor: t.total, coupon_code: code,
    })} returning *`;
    const items = lines.map((l) => ({ order_id: o.id, product_id: l.productId, variant_id: l.variantId, bottom_variant_id: l.bottomVariantId, product_name: l.name, product_slug: l.slug, colour_name: l.colour, size_label: l.size, sku: l.sku, image_url: l.image, unit_price_minor: l.unitMinor!, price_status: l.priceStatus, quantity: l.quantity }));
    await tx`insert into order_items ${tx(items)}`;
    await hold(tx, o.id, items, holdMinutes(settings));
    await tx`insert into order_events (order_id, type, message) values (${o.id}, 'awaiting_payment', 'Order placed. Waiting for payment.')`;
    return o;
  }) as Promise<Order>;
}

/** Starts (or restarts) payment. Returns the URL the shopper should be sent to. */
export async function startPayment(orderId: string): Promise<string> {
  const settings = await getSettings(), minutes = holdMinutes(settings), wa = paysByWhatsApp(settings);
  const p = await sql.begin(async (tx) => {
    const [o] = await tx<Order[]>`select * from orders where id = ${orderId} for update`;
    if (!o) throw new CheckoutError("We could not find that order.");
    if (o.payment_status !== "pending" && o.payment_status !== "failed") return { done: o };
    if (o.fulfilment_status === "cancelled") throw new CheckoutError("That order was cancelled.");
    const [h] = await tx<{ n: number }[]>`select count(*)::int n from inventory_reservations where order_id = ${o.id} and status = 'held'`;
    if (h.n) await tx`update inventory_reservations set expires_at = now() + ${minutes} * interval '1 minute' where order_id = ${o.id} and status = 'held'`;
    else await hold(tx, o.id, await tx<OrderItem[]>`select * from order_items where order_id = ${o.id}`, minutes);
    if (wa) { // a second press on the button must not start a second payment
      const [open] = await tx`select 1 from payments where order_id = ${o.id} and provider = 'whatsapp' and status = 'pending'`;
      if (!open) await tx`insert into payments (order_id, provider, reference, amount_minor, currency) values (${o.id}, 'whatsapp', ${`${o.number}-WA-${crypto.randomUUID().slice(0, 8)}`}, ${o.total_minor}, ${o.currency})`;
      await tx`update orders set payment_status = 'pending' where id = ${o.id}`;
      return { done: o, sent: true };
    }
    const provider: "paystack" | "sandbox" = o.mode === "live" || paystackMode() === "test" ? "paystack" : "sandbox";
    if (o.mode === "live" && paystackMode() !== "live") throw new CheckoutError("Payments are not available right now.");
    const reference = `${o.number}-${crypto.randomUUID().slice(0, 8)}`;
    await tx`insert into payments (order_id, provider, reference, amount_minor, currency) values (${o.id}, ${provider}, ${reference}, ${o.total_minor}, ${o.currency})`;
    await tx`update orders set payment_status = 'pending' where id = ${o.id}`;
    return { o, provider, reference };
  });
  if ("done" in p) { if (p.sent) await afterPlaced(p.done!.id).catch((e) => console.error("order notifications failed", e)); return `/order/${p.done!.access_token}`; }
  if (p.provider === "sandbox") return `/pay/sandbox/${p.reference}`;
  const { authorization_url } = await initTransaction({ email: p.o.email, amount: p.o.total_minor, currency: p.o.currency, reference: p.reference, callback_url: `${siteUrl()}/pay/callback`, metadata: { order_number: p.o.number } });
  await sql`update payments set authorization_url = ${authorization_url} where reference = ${p.reference}`;
  return authorization_url;
}

// ───────────── settlement: the only place an order becomes paid ─────────────
export type Settlement = { provider: "sandbox" | "paystack" | "whatsapp"; eventKey: string; type: string; reference: string; status: "success" | "failed" | "abandoned"; amount: number; currency: string; channel?: string; reason?: string; payload: unknown };
export async function settlePayment(s: Settlement): Promise<"paid" | "failed" | "duplicate" | "already_processed" | "mismatch" | "unknown_reference"> {
  const { outcome, orderId } = await sql.begin(async (tx): Promise<{ outcome: "paid" | "failed" | "duplicate" | "already_processed" | "mismatch" | "unknown_reference"; orderId?: string }> => {
    const [ev] = await tx`insert into payment_events (provider, event_key, reference, type, payload) values (${s.provider}, ${s.eventKey}, ${s.reference}, ${s.type}, ${json(s.payload)}) on conflict do nothing returning id`;
    if (!ev) return { outcome: "duplicate" as const };
    const done = async <T extends string>(outcome: T, orderId?: string) => { await tx`update payment_events set outcome = ${outcome} where id = ${ev.id}`; return { outcome, orderId }; };
    const [p] = await tx`select * from payments where reference = ${s.reference} and provider = ${s.provider}`;
    if (!p) return done("unknown_reference" as const);
    const [o] = await tx<Order[]>`select * from orders where id = ${p.order_id} for update`; // serialises everything about this order
    const [pay] = await tx`select status from payments where id = ${p.id} for update`;
    if (pay.status === "success") return done("already_processed" as const);
    if (s.status !== "success") {
      await tx`update payments set status = ${s.status}, failure_reason = ${s.reason ?? null} where id = ${p.id}`;
      if (o.payment_status === "pending") await tx`update orders set payment_status = 'failed' where id = ${o.id}`;
      await tx`insert into order_events (order_id, type, message, customer_visible) values (${o.id}, 'payment_failed', ${s.reason ?? "Payment did not complete."}, false)`;
      return done("failed" as const);
    }
    if (s.amount !== p.amount_minor || s.amount !== o.total_minor || s.currency !== o.currency) {
      const msg = `Payment ${s.reference} does not match: received ${s.amount} ${s.currency}, expected ${o.total_minor} ${o.currency}.`;
      await tx`update orders set needs_attention = ${msg} where id = ${o.id}`;
      await tx`insert into order_events (order_id, type, message, customer_visible) values (${o.id}, 'payment_mismatch', ${msg}, false)`;
      return done("mismatch" as const);
    }
    await tx`update payments set status = 'success', channel = ${s.channel ?? null}, verified_at = now() where id = ${p.id}`;
    if (o.paid_at) { await tx`update orders set needs_attention = ${`Paid twice. Refund payment ${s.reference}.`} where id = ${o.id}`; return done("already_processed" as const); }

    let attention = o.fulfilment_status === "cancelled" ? "Paid after the order was cancelled. Refund or reinstate it." : null;
    const items = await tx<OrderItem[]>`select * from order_items where order_id = ${o.id}`;
    const held = new Map((await tx<{ variant_id: string }[]>`update inventory_reservations set status = 'consumed' where order_id = ${o.id} and status = 'held' returning variant_id`).map((h) => [h.variant_id, true]));
    if (o.fulfilment_status !== "cancelled") for (const [vid, q] of need(items)) {
      const [v] = held.has(vid)
        ? await tx`update variants set stock = stock - ${q}, reserved = reserved - ${q} where id = ${vid} returning stock`
        : await tx`update variants set stock = stock - ${q} where id = ${vid} and stock - reserved >= ${q} returning stock`; // hold expired before payment landed
      if (v) await tx`insert into inventory_movements (variant_id, delta, stock_after, reason, order_id) values (${vid}, ${-q}, ${v.stock}, 'sale', ${o.id})`;
      else attention = "Paid after the stock hold expired and an item has sold out. Contact the customer.";
    }
    await tx`update orders set payment_status = 'paid', paid_at = now(), fulfilment_status = case when fulfilment_status = 'awaiting_payment' then 'confirmed' else fulfilment_status end, needs_attention = ${attention} where id = ${o.id}`;
    await tx`insert into order_events (order_id, type, message) values (${o.id}, 'confirmed', 'Payment confirmed.')`;
    if (o.coupon_code) await tx`insert into coupon_usages (coupon_id, order_id, email, amount_minor) select id, ${o.id}, ${o.email}, ${o.discount_minor} from coupons where code = ${o.coupon_code} on conflict do nothing`;
    return done("paid" as const, o.id);
  });
  if (outcome === "paid" && orderId) await afterPaid(orderId).catch((e) => console.error("post-payment notifications failed", e));
  return outcome;
}
/** An order sent over WhatsApp may be the only sign of a sale, so the shop hears about it before it is paid. */
async function afterPlaced(orderId: string) {
  const o = (await getOrder({ id: orderId }))!, { notifications } = await getSettings();
  await sendEmail("order_received", o.email, o, `order_received:${o.id}`);
  await sendEmail("admin_new_order", notifications.order_email, o, `admin_new_order:${o.id}`);
}
/** Staff confirm that the money for a WhatsApp order has arrived. Goes through the same settlement as card payments. */
export const MANUAL_CHANNELS: Record<string, string> = { bank_transfer: "Bank transfer", cash: "Cash", other: "Other" };
export async function confirmWhatsAppPayment(number: string, channel: string, reference: string, actor: User) {
  if (!Object.hasOwn(MANUAL_CHANNELS, channel)) throw new Error("Choose how the customer paid.");
  const [p] = await sql<{ id: string; fulfilment_status: string; total_minor: number; currency: string; reference: string }[]>`select o.id, o.fulfilment_status, o.total_minor, o.currency, p.reference from orders o join payments p on p.order_id = o.id and p.provider = 'whatsapp' where o.number = ${number} order by p.created_at desc limit 1`;
  if (!p) throw new Error("Only orders placed through WhatsApp can be confirmed by hand.");
  if (p.fulfilment_status !== "awaiting_payment") throw new Error("This order is not waiting for payment.");
  const r = await settlePayment({ provider: "whatsapp", eventKey: `confirmed:${p.reference}`, type: "staff.confirmed", reference: p.reference, status: "success", amount: p.total_minor, currency: p.currency, channel, payload: { confirmed_by: actor.id, channel, reference } });
  if (r !== "paid") throw new Error("This payment has already been confirmed.");
  await sql`insert into order_events (order_id, type, message, customer_visible, actor_id) values (${p.id}, 'payment_confirmed_by_staff', ${`${MANUAL_CHANNELS[channel]}${reference ? `, reference ${reference}` : ""}`}, false, ${actor.id})`;
  await audit(actor, "order.payment_confirmed", "order", number, { channel, reference, amount: p.total_minor });
}
async function afterPaid(orderId: string) {
  const o = (await getOrder({ id: orderId }))!, { notifications } = await getSettings();
  await sendEmail("order_confirmation", o.email, o, `order_confirmation:${o.id}`);
  await sendEmail("payment_confirmation", o.email, o, `payment_confirmation:${o.id}`);
  await sendEmail("admin_new_order", notifications.order_email, o, `admin_new_order:${o.id}`);
  const low = await sql<{ sku: string; name: string; left: number }[]>`select v.sku, p.name || ', ' || pc.name || ', ' || v.size as name, v.stock - v.reserved as left from variants v join products p on p.id = v.product_id join product_colours pc on pc.id = v.colour_id
    where v.id in ${sql(o.items.flatMap((i) => [i.variant_id, i.bottom_variant_id]).filter(Boolean) as string[])} and v.stock - v.reserved <= v.low_stock_threshold`;
  if (low.length) await sendEmail("low_stock", notifications.low_stock_email || notifications.order_email, { items: low }, `low_stock:${o.id}`);
}

// ───────────── reading ─────────────
export async function getOrder(by: { id: string } | { token: string } | { number: string }): Promise<FullOrder | null> {
  const [o] = await sql<FullOrder[]>`select o.*,
    (select json_agg(i order by i.product_name) from order_items i where i.order_id = o.id) items,
    coalesce((select json_agg(json_build_object('id', e.id, 'type', e.type, 'message', e.message, 'customer_visible', e.customer_visible, 'created_at', e.created_at, 'actor', u.email) order by e.created_at) from order_events e left join users u on u.id = e.actor_id where e.order_id = o.id), '[]') events,
    (select min(h.expires_at) from inventory_reservations h where h.order_id = o.id and h.status = 'held' and h.expires_at > now()) held_until,
    (select row_to_json(s) from shipments s where s.order_id = o.id) shipment,
    coalesce((select json_agg(p order by p.created_at) from payments p where p.order_id = o.id), '[]') payments,
    coalesce((select json_agg(r order by r.created_at) from refunds r where r.order_id = o.id), '[]') refunds
    from orders o where ${"id" in by ? sql`o.id = ${by.id}` : "token" in by ? sql`o.access_token = ${by.token}` : sql`o.number = ${by.number}`}`;
  return o ?? null;
}

// ───────────── staff actions ─────────────
export const FLOW: Record<string, string[]> = {
  awaiting_payment: ["cancelled"], confirmed: ["processing", "cancelled"], processing: ["packed", "cancelled"], packed: ["shipped", "cancelled"],
  shipped: ["out_for_delivery", "delivered", "returned"], out_for_delivery: ["delivered", "returned"], delivered: ["returned"], cancelled: [], returned: [],
};
export const STATUS_LABEL: Record<string, string> = { awaiting_payment: "Awaiting payment", confirmed: "Payment confirmed", processing: "Processing", packed: "Packed", shipped: "Shipped", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled", returned: "Returned", pending: "Pending", paid: "Paid", failed: "Failed", partially_refunded: "Partly refunded", refunded: "Refunded" };
export async function moveOrder(number: string, to: string, actor: User, note = "", restock = true) {
  const o = await sql.begin(async (tx) => {
    const [o] = await tx<Order[]>`select * from orders where number = ${number} for update`;
    if (!o) throw new Error("Order not found.");
    if (!FLOW[o.fulfilment_status]?.includes(to)) throw new Error(`An order cannot go from ${STATUS_LABEL[o.fulfilment_status]} to ${STATUS_LABEL[to] ?? to}.`);
    if (to === "cancelled") await release(tx, o.id);
    if ((to === "cancelled" || to === "returned") && o.paid_at && restock) {
      const sold = await tx<{ variant_id: string; q: number }[]>`select variant_id, -sum(delta)::int q from inventory_movements where order_id = ${o.id} group by 1 having sum(delta) < 0 order by 1`;
      for (const s of sold) { const [v] = await tx`update variants set stock = stock + ${s.q} where id = ${s.variant_id} returning stock`; await tx`insert into inventory_movements (variant_id, delta, stock_after, reason, order_id, actor_id) values (${s.variant_id}, ${s.q}, ${v.stock}, 'return', ${o.id}, ${actor.id})`; }
    }
    await tx`update orders set fulfilment_status = ${to} where id = ${o.id}`;
    await tx`insert into order_events (order_id, type, message, actor_id) values (${o.id}, ${to}, ${note}, ${actor.id})`;
    await audit(actor, `order.${to}`, "order", o.number, undefined, tx);
    return o;
  });
  const tpl = ({ processing: "order_processing", shipped: "order_shipped", delivered: "order_delivered", cancelled: "order_cancelled" } as const)[to as "processing"];
  if (tpl) await sendEmail(tpl, o.email, (await getOrder({ id: o.id }))!, `${tpl}:${o.id}`);
}
export async function recordRefund(number: string, amount: number, reason: string, actor: User, viaPaystack: (ref: string) => Promise<string | null>) {
  const o = await sql.begin(async (tx) => {
    const [o] = await tx<Order[]>`select * from orders where number = ${number} for update`;
    if (!o?.paid_at) throw new Error("Only paid orders can be refunded.");
    const [{ done }] = await tx<{ done: number }[]>`select coalesce(sum(amount_minor), 0)::bigint done from refunds where order_id = ${o.id}`;
    if (amount <= 0 || amount > o.total_minor - done) throw new Error("That is more than is left to refund.");
    const [p] = await tx`select id, reference, provider from payments where order_id = ${o.id} and status = 'success' order by verified_at limit 1`;
    const ref = p?.provider === "paystack" ? await viaPaystack(p.reference) : null;
    await tx`insert into refunds (order_id, payment_id, amount_minor, reason, method, provider_reference, actor_id) values (${o.id}, ${p?.id ?? null}, ${amount}, ${reason}, ${ref ? "paystack" : "recorded"}, ${ref}, ${actor.id})`;
    await tx`update orders set payment_status = ${done + amount >= o.total_minor ? "refunded" : "partially_refunded"} where id = ${o.id}`;
    await tx`insert into order_events (order_id, type, message, actor_id) values (${o.id}, 'refunded', ${reason}, ${actor.id})`;
    await audit(actor, "order.refund", "order", o.number, { amount }, tx);
    return o;
  });
  await sendEmail("refund_confirmation", o.email, { ...(await getOrder({ id: o.id }))!, refund_minor: amount });
}
