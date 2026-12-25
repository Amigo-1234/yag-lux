import Image from "next/image";
import Link from "next/link";
import { ColourWall } from "@/components/colour-wall";
import { FitMachine, type Piece } from "@/components/fit-machine";
import { ShopTheLook } from "@/components/looks";
import { ProductGrid } from "@/components/product-card";
import { bestSellers, featuredProducts, listCategories, listCollections, listLooks, listProducts } from "@/lib/catalog";
import { getContent, getSettings } from "@/lib/settings";
import type { Img, ProductCard } from "@/lib/types";

const pieces = (ps: ProductCard[], kind: Img["kind"]): Piece[] => ps.flatMap((p) => p.colours.flatMap((c) => { const i = c.images.find((x) => x.kind === kind); return i ? [{ key: `${p.slug}/${c.slug}`, slug: p.slug, name: p.name, colour: c.slug, colourName: c.name, stage: c.stage, price: p.price_minor, isSet: p.set_mode !== "single", url: i.url, w: i.w, h: i.h }] : []; }));
export default async function Home() {
  const [content, settings, all, cats, cols, looks] = await Promise.all([getContent(), getSettings(), listProducts({ perPage: 60 }), listCategories(), listCollections(), listLooks()]);
  const best = await bestSellers(settings.store.mode === "live" ? "live" : "sandbox"), picks = best.length ? best : await featuredProducts(12);
  const caps = pieces(all.items, "cap"), tops = pieces(all.items, "top"), bottoms = pieces(all.items, "bottom"), at = (l: Piece[]) => Math.max(0, l.findIndex((p) => p.colour === "black-red"));
  const h = content.hero, col = cols.find((c) => c.featured && !(c.release_at && new Date(c.release_at) > new Date())), wall = col ? (await listProducts({ collection: col.slug, perPage: 12 })).items : [], shoppable = looks.filter((l) => l.hotspots.length > 1);
  const fresh = [...all.items].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 4), names = new Set(fresh.map((p) => p.id)), unseen = [...picks, ...all.items].filter((p, i, l) => !names.has(p.id) && l.findIndex((x) => x.id === p.id) === i), rest = (best.length ? best : unseen).slice(0, 4);
  return <>
    {caps.length && tops.length && bottoms.length ? <FitMachine caps={caps} tops={tops} bottoms={bottoms} start={[at(caps), at(tops), at(bottoms)]} headline={h.headline} sub={h.sub} cta={{ label: h.cta_label, href: h.cta_href }} />
      : <section className="on-ink wrap grid min-h-[70svh] content-end gap-6 bg-ink py-12 text-white"><h1 className="display text-[clamp(4.5rem,16vw,14rem)]">{h.headline}</h1><Link href={h.cta_href} className="btn btn-red w-fit">{h.cta_label}</Link></section>}
    {(h.video_url || h.image_url) && <section aria-label="Campaign" className="relative h-[70svh] bg-ink">{h.video_url ? <video src={h.video_url} poster={h.image_url || undefined} controls autoPlay muted loop playsInline preload="none" className="size-full object-cover" /> : <Image src={h.image_url!} alt="" fill sizes="100vw" className="object-cover" />}</section>}
    <section aria-labelledby="new-h"><div className="wrap flex items-end justify-between gap-4 pt-14 pb-6"><h2 id="new-h" className="display text-[clamp(3.5rem,8vw,7rem)]">New in</h2><Link href="/shop" className="link mb-2 shrink-0 font-bold">See all {all.total}</Link></div><ProductGrid items={fresh} /></section>
    {col && wall.length > 0 && <section aria-labelledby="col-h"><div className="wrap grid items-end gap-5 pt-16 pb-7 md:grid-cols-[1.4fr_1fr]"><h2 id="col-h" className="display text-[clamp(3.5rem,8.5vw,8.5rem)]">{col.tagline || col.name}</h2><div><p className="max-w-md text-lg">{col.description}</p><Link href={`/collections/${col.slug}`} className="link mt-3 inline-block font-bold">Shop {col.name}</Link></div></div><ColourWall items={wall} /></section>}
    <section aria-labelledby="cat-h" className="wrap py-16 lg:py-24"><h2 id="cat-h" className="sr-only">Shop by category</h2><ul>{cats.map((c) => <li key={c.id} className="group border-t-2 border-ink last:border-b-2"><Link href={`/shop?category=${c.slug}`} className="relative flex items-center justify-between gap-4 overflow-hidden px-1 transition-[background-color,padding] duration-400 ease-(--ease-out-x) hover:bg-(--s) hover:px-5 focus-visible:bg-(--s)" style={{ "--s": c.stage_hex } as React.CSSProperties}><span className="display py-4 text-[clamp(3rem,10vw,8.5rem)]">{c.name}</span>{c.image_url && <span className="relative block h-20 w-24 shrink-0 transition-transform duration-500 ease-(--ease-out-x) group-hover:scale-125 group-hover:-rotate-6 md:h-36 md:w-52"><Image src={c.image_url} alt="" fill sizes="(min-width:768px) 260px, 96px" className="object-contain" /></span>}</Link></li>)}</ul></section>
    {shoppable.length > 0 && <ShopTheLook looks={shoppable} />}
    {rest.length > 0 && <section aria-labelledby="pick-h"><div className="wrap pt-16 pb-6"><h2 id="pick-h" className="display text-[clamp(3.5rem,8vw,7rem)]">{best.length ? "Best sellers" : "Featured pieces"}</h2></div><ProductGrid items={rest} cols={rest.length === 4 ? "lg:grid-cols-4" : rest.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"} /></section>}
    {settings.social.tiktok && <section className="on-ink wrap grid gap-6 bg-ink py-16 text-white md:grid-cols-[1fr_auto] md:items-end lg:py-24"><div><h2 className="display text-[clamp(3.5rem,9vw,9rem)]">{content.community.title}</h2><p className="mt-3 text-xl text-white/85">{content.community.body}</p></div><a href={settings.social.tiktok} target="_blank" rel="noreferrer" className="btn !bg-white !text-ink hover:!bg-red hover:!text-white">Watch @yag_lux</a></section>}
  </>;
}
