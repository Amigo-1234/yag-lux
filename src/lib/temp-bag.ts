import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { sql } from "./db";
import { tempDb } from "./temp-db";

/** Design preview only. Each server copy has its own memory, so the bag and wishlist travel in a cookie and are put back on arrival. */
const NAME = "yl_temp_bag", uuid = z.uuid();
const shape = z.object({ c: z.string().max(40).nullable(), i: z.array(z.tuple([uuid, uuid, uuid.nullable(), z.number().int().min(1).max(20), z.boolean()])).max(20), w: z.array(uuid).max(30) });
export const OFFLINE = "This is a design preview, so nothing can be sent yet. It switches on when the store's database is connected.";

export async function restoreTempBag(vid: string | null) {
  if (!tempDb || !vid) return;
  const raw = (await cookies()).get(NAME)?.value; if (!raw) return;
  let p; try { p = shape.safeParse(JSON.parse(raw)); } catch { return; } if (!p.success) return;
  const { c, i, w } = p.data;
  await sql.begin(async (tx) => {
    const [cart] = await tx`insert into carts (visitor_id, coupon_code) values (${vid}, ${c}) on conflict (visitor_id) do update set coupon_code = excluded.coupon_code returning id`;
    await tx`delete from cart_items where cart_id = ${cart.id}`; await tx`delete from wishlist_items where visitor_id = ${vid}`;
    for (const [n, [id, v, b, q, saved]] of i.entries()) await tx`insert into cart_items (id, cart_id, variant_id, bottom_variant_id, quantity, saved_for_later, created_at) select ${id}, ${cart.id}, v.id, ${b}, ${q}, ${saved}, now() + ${n} * interval '1 millisecond' from variants v where v.id = ${v} on conflict do nothing`;
    for (const [n, id] of w.entries()) await tx`insert into wishlist_items (visitor_id, product_id, created_at) select ${vid}, p.id, now() - ${n} * interval '1 millisecond' from products p where p.id = ${id} on conflict do nothing`;
  });
}
export async function rememberTempBag(vid: string | null) {
  if (!tempDb || !vid) return;
  const [cart] = await sql`select id, coupon_code from carts where visitor_id = ${vid}`;
  const items = cart ? await sql`select id, variant_id, bottom_variant_id, quantity, saved_for_later from cart_items where cart_id = ${cart.id} order by created_at limit 20` : [], wish = await sql`select product_id from wishlist_items where visitor_id = ${vid} order by created_at desc limit 30`;
  (await cookies()).set(NAME, JSON.stringify({ c: cart?.coupon_code ?? null, i: items.map((x) => [x.id, x.variant_id, x.bottom_variant_id, x.quantity, x.saved_for_later]), w: wish.map((x) => x.product_id) }), { httpOnly: true, sameSite: "lax", secure: !process.env.ALLOW_LOCAL_DB, path: "/", maxAge: 7 * 86400 });
}
