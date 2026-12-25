import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product-card";
import { ProductView, Recent } from "@/components/product-view";
import { can, currentUser } from "@/lib/auth";
import { getProduct, relatedProducts, sameCategory } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { getContent, getSettings, siteUrl } from "@/lib/settings";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ colour?: string; preview?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProduct((await params).slug); if (!p) return {}; const i = p.colours[0]?.images.find((x) => x.kind === "photo") ?? p.colours[0]?.images[0];
  return { title: p.name, description: p.description, alternates: { canonical: `/products/${p.slug}` }, openGraph: { title: p.name, description: p.description, images: i ? [{ url: i.url, width: i.w, height: i.h, alt: i.alt }] : undefined } };
}
export default async function Product({ params, searchParams }: P) {
  const { slug } = await params, { colour, preview } = await searchParams, u = preview ? await currentUser() : null, p = await getProduct(slug, !!u && can(u.role, "products"));
  if (!p || !p.colours.length) notFound();
  const [look, related, s, c, reviews] = await Promise.all([relatedProducts(p.id, "complete_look"), relatedProducts(p.id, "related"), getSettings(), getContent(), sql<{ id: string; author_name: string; rating: number; body: string; created_at: Date }[]>`select id, author_name, rating, body, created_at from reviews where product_id = ${p.id} and status = 'approved' order by created_at desc limit 20`]);
  const more = related.length ? related : (await sameCategory(p)).filter((x) => !look.some((l) => l.id === x.id)), avg = reviews.length ? reviews.reduce((n, r) => n + r.rating, 0) / reviews.length : 0, real = s.store.mode === "live" && p.price_status === "confirmed" && p.price_minor != null;
  const chosen = p.colours.find((x) => x.slug === colour) ?? p.colours[0], prefer = chosen.name.split(" / ");
  // Offers and ratings go into structured data only when they are real.
  const ld = [{ "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description, image: p.colours.flatMap((x) => x.images.slice(0, 1)).map((i) => new URL(i.url, siteUrl()).href), brand: { "@type": "Brand", name: "YAG LUX" }, ...(real && { offers: { "@type": "Offer", price: (p.price_minor! / 100).toFixed(2), priceCurrency: "NGN", url: `${siteUrl()}/products/${p.slug}`, availability: `https://schema.org/${p.colours.some((x) => x.variants.some((v) => v.max > 0)) ? "InStock" : "OutOfStock"}` } }), ...(reviews.length && { aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: reviews.length } }) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Shop", "/shop"], ...(p.category ? [[p.category.name, `/shop?category=${p.category.slug}`]] : []), [p.name, `/products/${p.slug}`]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl() + item })) }];
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    {p.status !== "active" && <p className="bg-red px-4 py-2 text-center font-bold text-white">Staff preview. This product is {p.status} and hidden from customers.</p>}
    <ProductView p={p} initial={colour} whatsapp={s.business.whatsapp} siteUrl={siteUrl()} shipping={c.policies.shipping} returns={c.policies.returns} />
    {reviews.length > 0 && <section className="wrap py-14"><h2 className="display text-6xl">Reviews</h2><p className="mt-2">{avg.toFixed(1)} out of 5, from {reviews.length} verified {reviews.length === 1 ? "buyer" : "buyers"}</p><ul className="mt-6 grid gap-6 md:grid-cols-2">{reviews.map((r) => <li key={r.id} className="border-t-2 border-ink pt-3"><p className="font-bold">{r.author_name}, {r.rating}/5</p><p>{r.body}</p></li>)}</ul></section>}
    {look.length + more.length > 0 && <section><h2 className="display wrap pt-16 pb-6 text-6xl">{look.length ? "Complete the look" : "More like this"}</h2><ProductGrid items={[...look, ...more].slice(0, 4)} prefer={prefer} /></section>}<Recent not={p.slug} /></>;
}
