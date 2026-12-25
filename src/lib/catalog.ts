import "server-only";
import { sql } from "./db";
import type { ProductCard, ProductDetail } from "./types";

/** Shape every product query returns. Never exposes exact stock, only what the shopper can buy. */
const cardColumns = sql`
  p.id, p.slug, p.name, p.description, p.price_minor, p.compare_at_minor, p.price_status, p.set_mode, p.featured, p.release_at, p.created_at, p.status,
  (p.created_at > now() - interval '30 days') as is_new,
  (select json_build_object('slug', c.slug, 'name', c.name) from categories c where c.id = p.category_id) as category,
  coalesce((select json_agg(json_build_object('id', pc.id, 'name', pc.name, 'slug', pc.slug, 'hex', pc.hex, 'hex2', pc.hex2, 'stage', pc.stage_hex,
     'images', coalesce((select json_agg(json_build_object('url', i.url, 'alt', i.alt, 'w', i.width, 'h', i.height, 'kind', i.kind) order by i.sort) from product_images i where i.colour_id = pc.id), '[]'),
     'variants', coalesce((select json_agg(json_build_object('id', v.id, 'part', v.part, 'size', v.size, 'price', v.price_override_minor, 'max', greatest(0, least(20, v.stock - v.reserved)), 'low', v.stock - v.reserved between 1 and v.low_stock_threshold and v.stock_status = 'confirmed') order by v.sort) from variants v where v.colour_id = pc.id and v.active), '[]')
  ) order by pc.sort) from product_colours pc where pc.product_id = p.id), '[]') as colours`;
const live = sql`p.status = 'active' and (p.release_at is null or p.release_at <= now())`;

export type ShopFilters = { q?: string; category?: string; collection?: string; sizes?: string[]; colours?: string[]; min?: number; max?: number; inStock?: boolean; sort?: string; page?: number; perPage?: number };
export async function listProducts(f: ShopFilters = {}): Promise<{ items: ProductCard[]; total: number }> {
  const q = f.q?.trim().toLowerCase().slice(0, 80), per = f.perPage ?? 12, page = Math.max(1, f.page ?? 1);
  const where = sql`${live}
    ${f.category ? sql`and p.category_id = (select id from categories where slug = ${f.category} and active)` : sql``}
    ${f.collection ? sql`and exists (select 1 from product_collections x join collections c on c.id = x.collection_id where x.product_id = p.id and c.slug = ${f.collection} and c.published)` : sql``}
    ${f.sizes?.length ? sql`and exists (select 1 from variants v where v.product_id = p.id and v.active and v.stock > v.reserved and v.size in ${sql(f.sizes)})` : sql``}
    ${f.colours?.length ? sql`and exists (select 1 from product_colours pc where pc.product_id = p.id and string_to_array(lower(pc.name), ' / ') && ${f.colours.map((c) => c.toLowerCase())}::text[])` : sql``}
    ${f.min != null ? sql`and p.price_minor >= ${f.min}` : sql``} ${f.max != null ? sql`and p.price_minor <= ${f.max}` : sql``}
    ${f.inStock ? sql`and exists (select 1 from variants v where v.product_id = p.id and v.active and v.stock > v.reserved)` : sql``}
    ${q ? sql`and (p.search_text ilike ${"%" + q.replace(/[%_\\]/g, "") + "%"} or word_similarity(${q}, p.search_text) > 0.45)` : sql``}`;
  const order = f.sort === "price-asc" ? sql`p.price_minor asc nulls last, p.sort` : f.sort === "price-desc" ? sql`p.price_minor desc nulls last, p.sort`
    : f.sort === "newest" ? sql`p.created_at desc, p.sort`
    : f.sort === "popular" ? sql`(select coalesce(sum(oi.quantity), 0) from order_items oi join orders o on o.id = oi.order_id where oi.product_id = p.id and o.payment_status = 'paid') desc, p.sort`
    : q ? sql`word_similarity(${q}, lower(p.name)) desc, p.sort` : sql`p.featured desc, p.sort`;
  const [items, [{ n }]] = await Promise.all([
    sql<ProductCard[]>`select ${cardColumns} from products p where ${where} order by ${order} limit ${per} offset ${(page - 1) * per}`,
    sql<{ n: number }[]>`select count(*)::int n from products p where ${where}`,
  ]);
  return { items, total: n };
}
export const featuredProducts = (limit = 4) => sql<ProductCard[]>`select ${cardColumns} from products p where ${live} and p.featured order by p.sort limit ${limit}`;
/** Real paid sales in the given mode. Empty until there is enough data to rank honestly. */
export async function bestSellers(mode: "sandbox" | "live", limit = 4) {
  const rows = await sql<ProductCard[]>`select ${cardColumns} from products p join (
      select oi.product_id, sum(oi.quantity) q from order_items oi join orders o on o.id = oi.order_id
      where o.mode = ${mode} and o.payment_status = 'paid' group by 1 having sum(oi.quantity) >= 5) s on s.product_id = p.id
    where ${live} order by s.q desc limit ${limit}`;
  return rows.length >= 3 ? rows : [];
}
export const productsBySlugs = (slugs: string[]) => slugs.length ? sql<ProductCard[]>`select ${cardColumns} from products p where ${live} and p.slug in ${sql(slugs)}` : Promise.resolve([] as ProductCard[]);
export const productsByIds = (ids: string[]) => ids.length ? sql<ProductCard[]>`select ${cardColumns} from products p where ${live} and p.id in ${sql(ids)}` : Promise.resolve([] as ProductCard[]);
export async function getProduct(slug: string, preview = false): Promise<ProductDetail | null> {
  const [p] = await sql<ProductDetail[]>`select ${cardColumns}, p.materials, p.fit, p.care, p.video_url, p.tags,
      (select row_to_json(s) from size_charts s where s.confirmed and (s.id = p.size_chart_id or (p.size_chart_id is null and s.category_id = p.category_id)) limit 1) as size_chart
    from products p where p.slug = ${slug} and ${preview ? sql`true` : sql`p.status = 'active'`}`;
  return p ?? null;
}
export const relatedProducts = (id: string, kind: "complete_look" | "related") => sql<ProductCard[]>`select ${cardColumns} from products p join product_relations r on r.related_id = p.id where r.product_id = ${id} and r.kind = ${kind} and ${live} order by p.sort limit 4`;
export const sameCategory = (p: ProductCard) => sql<ProductCard[]>`select ${cardColumns} from products p where ${live} and p.id <> ${p.id} order by (p.category_id = (select category_id from products where id = ${p.id})) desc nulls last, p.sort limit 4`;

export type Category = { id: string; slug: string; name: string; description: string; image_url: string | null; stage_hex: string; count: number };
export const listCategories = () => sql<Category[]>`select * from (select c.id, c.slug, c.name, c.description, c.image_url, c.stage_hex, c.sort,
  (select count(*)::int from products p where p.category_id = c.id and ${live}) count from categories c where c.active) t where count > 0 order by sort`;
export type Collection = Category & { tagline: string; featured: boolean; release_at: Date | null };
export const listCollections = () => sql<Collection[]>`select * from (select c.id, c.slug, c.name, c.tagline, c.description, c.image_url, c.stage_hex, c.featured, c.release_at, c.sort,
  (select count(*)::int from product_collections x join products p on p.id = x.product_id where x.collection_id = c.id and p.status = 'active') count from collections c where c.published) t where count > 0 or release_at > now() order by sort`;
export async function facets() {
  const [sizes, colours] = await Promise.all([
    sql<{ size: string }[]>`select v.size from variants v join products p on p.id = v.product_id where ${live} and v.active group by v.size order by min(v.sort), v.size`,
    sql<{ name: string }[]>`select distinct initcap(trim(x)) as name from product_colours pc join products p on p.id = pc.product_id, unnest(string_to_array(pc.name, ' / ')) x where ${live} order by 1`,
  ]);
  return { sizes: sizes.map((s) => s.size), colours: colours.map((c) => c.name) };
}
export type Look = { id: string; slug: string; title: string; caption: string; image_url: string | null; image_top_url: string | null; image_bottom_url: string | null; stage_hex: string; shoppable: boolean; hotspots: { x: number; y: number; productId: string; slug: string; name: string; colour: string | null }[] };
export const listLooks = () => sql<Look[]>`select l.*, coalesce((select json_agg(json_build_object('x', h.x, 'y', h.y, 'productId', p.id, 'slug', p.slug, 'name', p.name, 'colour', pc.slug) order by h.y)
  from lookbook_hotspots h join products p on p.id = h.product_id left join product_colours pc on pc.id = h.colour_id where h.entry_id = l.id and ${live}), '[]') hotspots
  from lookbook_entries l where l.published order by l.sort`;
