import { listCategories, listProducts } from "@/lib/catalog";
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  const [{ items, total }, cats, picks] = await Promise.all([q ? listProducts({ q, perPage: 6 }) : { items: [], total: 0 }, listCategories(), listProducts({ perPage: 4 })]);
  const l = q.toLowerCase();
  return Response.json({ items, total, categories: cats.filter((c) => !l || c.name.toLowerCase().includes(l) || l.split(" ").some((w) => w.length > 2 && c.name.toLowerCase().includes(w))).map((c) => ({ slug: c.slug, name: c.name })), picks: items.length ? [] : picks.items });
}
