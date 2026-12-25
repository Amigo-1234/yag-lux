import Link from "next/link";
import { facets, listCategories, listProducts } from "@/lib/catalog";
import { ProductGrid } from "./product-card";
import { ShopFilters } from "./shop-filters";
export type SP = Record<string, string | string[] | undefined>;
const PER = 12;
export async function Listing({ sp, collection, base }: { sp: SP; collection?: string; base: string }) {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : ""), many = (k: string) => one(k).split(",").filter(Boolean).slice(0, 20), num = (k: string) => (/^\d{1,9}$/.test(one(k)) ? Number(one(k)) * 100 : undefined);
  const page = Math.max(1, Math.min(50, Number(one("page")) || 1)), colours = many("colour");
  const [f, cats, { items, total }] = await Promise.all([facets(), listCategories(), listProducts({ q: one("q"), category: one("category"), collection, sizes: many("size"), colours, min: num("min"), max: num("max"), inStock: !!one("stock"), sort: one("sort"), perPage: PER * page })]);
  const more = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")); more.set("page", String(page + 1));
  return <ShopFilters facets={f} categories={cats} total={total} lockCategory={!!collection}>
    {items.length ? <ProductGrid items={items} prefer={colours} eager={2} /> : <div className="wrap py-24 text-center"><h2 className="display text-6xl">No match.</h2><p className="mt-3">Nothing fits all of those filters. Remove one, or start again.</p><Link href={base} className="btn mt-6">Clear filters</Link></div>}
    {items.length < total && <div className="wrap py-10 text-center"><p className="mb-3">Showing {items.length} of {total}</p><Link href={`${base}?${more}`} scroll={false} className="btn btn-line">Show more</Link></div>}
  </ShopFilters>;
}
