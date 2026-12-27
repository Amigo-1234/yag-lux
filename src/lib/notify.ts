import "server-only";
import { sql } from "./db";
import { emailOn, sendEmail } from "./email";
import { siteUrl } from "./settings";

/** Emails everyone waiting on variants that now have stock. Requests are kept until email is switched on, never used up. Each request is claimed first, so it is sent once. */
export async function notifyRestock(variantIds?: string[]) {
  if (!emailOn()) return 0;
  const claimed = await sql<{ id: string; email: string; product: string; slug: string; colour: string; cslug: string; size: string }[]>`
    with due as (select r.id from restock_requests r join variants v on v.id = r.variant_id where r.notified_at is null and v.stock > v.reserved and v.active ${variantIds?.length ? sql`and v.id in ${sql(variantIds)}` : sql``} limit 200 for update of r skip locked),
    upd as (update restock_requests r set notified_at = now() from due where r.id = due.id returning r.*)
    select u.id, u.email, p.name product, p.slug, pc.name colour, pc.slug cslug, v.size from upd u join variants v on v.id = u.variant_id join products p on p.id = v.product_id join product_colours pc on pc.id = v.colour_id where p.status = 'active'`;
  for (const c of claimed) await sendEmail("restock", c.email, { ...c, url: `${siteUrl()}/products/${c.slug}?colour=${c.cslug}` }, `restock:${c.id}`);
  return claimed.length;
}
/** When a scheduled collection goes live, tells people who asked for a reminder. */
export async function notifyDrops() {
  if (!emailOn()) return 0;
  const claimed = await sql<{ email: string; id: string; name: string; tagline: string; slug: string }[]>`with upd as (update drop_signups d set notified_at = now() from collections c where c.id = d.collection_id and d.notified_at is null and c.published and c.release_at <= now() returning d.email, d.collection_id)
    select u.email, c.id, c.name, c.tagline, c.slug from upd u join collections c on c.id = u.collection_id`;
  for (const c of claimed) await sendEmail("new_collection", c.email, { name: c.name, tagline: c.tagline, url: `${siteUrl()}/collections/${c.slug}` }, `drop:${c.id}:${c.email}`);
  return claimed.length;
}
