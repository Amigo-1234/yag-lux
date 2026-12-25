import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { productAction, type ProductPayload } from "@/app/actions/admin";
import { lagos } from "@/components/admin/bits";
import { ProductEditor } from "@/components/admin/product-editor";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Edit product" };
const naira = (n: number | null) => (n == null ? "" : String(n / 100));
const blank: ProductPayload = { id: null, name: "", slug: "", description: "", category_id: null, size_chart_id: null, status: "draft", price: "", compare_at: "", price_confirmed: false, set_mode: "single", featured: false, materials: "", fit: "", care: "", tags: "", video_url: "", release_at: "", collections: [], look: [], colours: [] };
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("products"); const { id } = await params; let doc = blank, slug: string | null = null;
  const [cats, cols, charts, prods] = await Promise.all([sql<Opt[]>`select id, name from categories order by sort`, sql<Opt[]>`select id, name from collections order by sort`, sql<Opt[]>`select id, name from size_charts order by name`, sql<Opt[]>`select id, name from products where status <> 'archived' order by name`]);
  if (id !== "new") {
    if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
    const [p] = await sql`select * from products where id = ${id}`; if (!p) notFound(); slug = p.slug;
    const [pc, rel, colours, images, variants] = await Promise.all([sql`select collection_id from product_collections where product_id = ${id}`, sql`select related_id from product_relations where product_id = ${id} and kind = 'complete_look'`, sql`select * from product_colours where product_id = ${id} order by sort`, sql`select * from product_images where product_id = ${id} order by sort`, sql`select * from variants where product_id = ${id} order by sort`]);
    doc = { id, name: p.name, slug: p.slug, description: p.description, category_id: p.category_id, size_chart_id: p.size_chart_id, status: p.status, price: naira(p.price_minor), compare_at: naira(p.compare_at_minor), price_confirmed: p.price_status === "confirmed", set_mode: p.set_mode, featured: p.featured, materials: p.materials, fit: p.fit, care: p.care, tags: p.tags.join(", "), video_url: p.video_url ?? "", release_at: lagos(p.release_at), collections: pc.map((c) => c.collection_id), look: rel.map((r) => r.related_id),
      colours: colours.map((c) => ({ id: c.id, name: c.name, hex: c.hex, hex2: c.hex2 ?? "", stage: c.stage_hex, images: images.filter((i) => i.colour_id === c.id).map((i) => ({ url: i.url, alt: i.alt, w: i.width, h: i.height, kind: i.kind })), variants: variants.filter((v) => v.colour_id === c.id).map((v) => ({ id: v.id, part: v.part, size: v.size, sku: v.sku, price: naira(v.price_override_minor), stock: v.stock, threshold: v.low_stock_threshold, weight: v.weight_grams, active: v.active })) })) };
  }
  return <ProductEditor key={id} initial={doc} liveSlug={slug} options={{ cats, cols, charts, prods: prods.filter((p) => p.id !== id) }} actions={{ duplicate: productAction.bind(null, id, "duplicate"), archive: productAction.bind(null, id, "archive"), remove: productAction.bind(null, id, "delete") }} />;
}
type Opt = { id: string; name: string };
