import "server-only";
import { currentUser, ensureVisitor, visitorId } from "./auth";
import { sql, type Db } from "./db";
import { applyCoupon, subtotalOf, type Coupon, type PriceLine } from "./pricing";
import { getSettings } from "./settings";
import { restoreTempBag } from "./temp-bag";
import type { Bag, BagLine } from "./types";

export async function findCart(db: Db = sql) {
  const [user, vid] = await Promise.all([currentUser(), visitorId()]);
  if (!user && !vid) return null;
  if (!user) await restoreTempBag(vid);
  const [c] = await db<{ id: string; coupon_code: string | null }[]>`select id, coupon_code from carts where ${user ? sql`user_id = ${user.id}` : sql`visitor_id = ${vid}`}`;
  return c ?? null;
}
export async function ensureCart() {
  const c = await findCart(); if (c) return c.id;
  const user = await currentUser(), vid = user ? null : await ensureVisitor();
  const [r] = user
    ? await sql<{ id: string }[]>`insert into carts (user_id) values (${user.id}) on conflict (user_id) do update set updated_at = now() returning id`
    : await sql<{ id: string }[]>`insert into carts (visitor_id) values (${vid}) on conflict (visitor_id) do update set updated_at = now() returning id`;
  return r.id;
}
/** On sign-in: fold the guest bag and wishlist into the account, keeping the larger quantity per line. */
export async function mergeGuest(userId: string) {
  const vid = await visitorId(); if (!vid) return;
  await sql.begin(async (tx) => {
    const [guest] = await tx`select id, coupon_code from carts where visitor_id = ${vid} for update`;
    if (guest) {
      const [mine] = await tx`insert into carts (user_id) values (${userId}) on conflict (user_id) do update set updated_at = now() returning id`;
      await tx`insert into cart_items (cart_id, variant_id, bottom_variant_id, quantity, saved_for_later)
        select ${mine.id}, variant_id, bottom_variant_id, quantity, saved_for_later from cart_items where cart_id = ${guest.id}
        on conflict (cart_id, variant_id, bottom_variant_id) do update set quantity = greatest(cart_items.quantity, excluded.quantity), saved_for_later = cart_items.saved_for_later and excluded.saved_for_later`;
      await tx`update carts set coupon_code = coalesce(coupon_code, ${guest.coupon_code}) where id = ${mine.id}`;
      await tx`delete from carts where id = ${guest.id}`;
    }
    await tx`insert into wishlist_items (user_id, product_id, colour_id) select ${userId}, product_id, colour_id from wishlist_items where visitor_id = ${vid} and user_id is null
      on conflict (user_id, product_id) where user_id is not null do nothing`;
    await tx`delete from wishlist_items where visitor_id = ${vid} and user_id is null`;
  });
}
/** Inside a transaction, pass the store mode: looking it up here would need a second connection and can deadlock a full pool. */
export async function loadLines(cartId: string, db: Db = sql, storeMode?: "preview" | "live"): Promise<BagLine[]> {
  const mode = storeMode ?? (await getSettings()).store.mode;
  const rows = await db<(Omit<BagLine, "purchasable" | "issue" | "saved"> & { saved_for_later: boolean; status: string; released: boolean; vactive: boolean; stock_ok: boolean; set_mode: string })[]>`
    select ci.id, ci.variant_id as "variantId", ci.bottom_variant_id as "bottomVariantId", ci.quantity, ci.saved_for_later, p.id as "productId", p.slug, p.name, p.status, p.set_mode,
      pc.name as colour, pc.slug as "colourSlug", pc.stage_hex as stage, case when b.id is null then v.size else 'Top ' || v.size || ', bottom ' || b.size end as size,
      (select url from product_images i where i.colour_id = pc.id order by i.sort limit 1) as image,
      coalesce(v.price_override_minor, p.price_minor) as "unitMinor", p.price_status as "priceStatus",
      least(20, v.stock - v.reserved, coalesce(b.stock - b.reserved, 20)) as max,
      (p.release_at is null or p.release_at <= now()) as released, v.active and coalesce(b.active, true) as vactive,
      (v.stock_status = 'confirmed' and coalesce(b.stock_status, 'confirmed') = 'confirmed') as stock_ok,
      coalesce((select array_agg(collection_id) from product_collections x where x.product_id = p.id), '{}') as "collectionIds",
      coalesce(v.weight_grams, 0) + coalesce(b.weight_grams, 0) as "weightGrams", v.sku || coalesce(' + ' || b.sku, '') as sku
    from cart_items ci join variants v on v.id = ci.variant_id left join variants b on b.id = ci.bottom_variant_id
      join products p on p.id = v.product_id join product_colours pc on pc.id = v.colour_id
    where ci.cart_id = ${cartId} order by ci.created_at`;
  return rows.map(({ saved_for_later, status, released, vactive, stock_ok, set_mode, ...l }) => {
    const issue = status !== "active" || !vactive || !released ? "No longer available"
      : l.unitMinor == null ? "Price not confirmed yet"
      : mode === "live" && (l.priceStatus !== "confirmed" || !stock_ok) ? "Not on sale yet"
      : set_mode === "split_sizes" && !l.bottomVariantId ? "Choose a bottom size"
      : l.max <= 0 ? "Sold out" : l.max < l.quantity ? `Only ${l.max} left` : null;
    return { ...l, saved: saved_for_later, issue, purchasable: !issue };
  });
}
export const priceLines = (lines: BagLine[]): PriceLine[] => lines.map((l) => ({ productId: l.productId, collectionIds: l.collectionIds, unitMinor: l.unitMinor ?? 0, quantity: l.quantity, weightGrams: l.weightGrams }));

export async function checkCoupon(code: string, lines: BagLine[], email: string | null, db: Db = sql, lock = false) {
  const [c] = await db<(Coupon & { id: string })[]>`select * from coupons where code = ${code.trim().toUpperCase()} ${lock ? sql`for update` : sql``}`;
  if (!c) return { ok: false as const, reason: "We do not recognise that code." };
  const [u] = await db<{ uses: number; mine: number; ordered: boolean }[]>`select
    (select count(*)::int from coupon_usages where coupon_id = ${c.id}) + (select count(distinct o.id)::int from orders o join inventory_reservations r on r.order_id = o.id where o.coupon_code = ${c.code} and o.payment_status = 'pending' and r.status = 'held' and r.expires_at > now()) as uses,
    (select count(*)::int from coupon_usages where coupon_id = ${c.id} and email = ${email}) as mine,
    exists (select 1 from orders where email = ${email} and paid_at is not null) as ordered`;
  const r = applyCoupon(c, priceLines(lines), { now: new Date(), uses: u.uses, customerUses: u.mine, customerHasOrdered: u.ordered });
  return r.ok ? { ...r, coupon: c } : r;
}
export async function getBag(): Promise<Bag> {
  const [user, vid] = await Promise.all([currentUser(), visitorId()]);
  if (!user) await restoreTempBag(vid);
  const wishlist = user || vid ? (await sql<{ product_id: string }[]>`select product_id from wishlist_items where ${user ? sql`user_id = ${user.id}` : sql`visitor_id = ${vid} and user_id is null`} order by created_at desc`).map((r) => r.product_id) : [];
  const empty: Bag = { lines: [], saved: [], count: 0, subtotalMinor: 0, discountMinor: 0, freeShipping: false, coupon: null, wishlist };
  const cart = await findCart(); if (!cart) return empty;
  const all = await loadLines(cart.id), lines = all.filter((l) => !l.saved), ok = lines.filter((l) => l.unitMinor != null);
  const bag: Bag = { ...empty, lines, saved: all.filter((l) => l.saved), count: lines.reduce((n, l) => n + l.quantity, 0), subtotalMinor: subtotalOf(priceLines(ok)) };
  if (cart.coupon_code && ok.length) {
    const r = await checkCoupon(cart.coupon_code, ok, user?.email ?? null);
    bag.coupon = { code: cart.coupon_code, error: r.ok ? null : r.reason };
    if (r.ok) { bag.discountMinor = r.discountMinor; bag.freeShipping = r.freeShipping; }
  }
  return bag;
}
