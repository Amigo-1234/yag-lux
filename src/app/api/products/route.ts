import { productsByIds, productsBySlugs } from "@/lib/catalog";
/** Product cards for the wishlist, recently viewed and shop-the-look panels. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, list = (k: string) => (q.get(k) ?? "").split(",").filter(Boolean).slice(0, 24);
  const ids = list("ids").filter((i) => /^[0-9a-f-]{36}$/.test(i)), slugs = list("slugs"), order = ids.length ? ids : slugs;
  const items = ids.length ? await productsByIds(ids) : await productsBySlugs(slugs);
  return Response.json([...items].sort((a, b) => order.indexOf(ids.length ? a.id : a.slug) - order.indexOf(ids.length ? b.id : b.slug)), { headers: { "Cache-Control": "private, no-store" } });
}
