import Image from "next/image";
import Link from "next/link";
import type { ProductCard } from "@/lib/types";
/** Every colourway of a collection as one wall of strips. Hover or focus opens a strip. */
export function ColourWall({ items }: { items: ProductCard[] }) {
  const strips = items.flatMap((p) => p.colours.map((c) => ({ p, c, img: c.images.find((i) => i.kind === "set") ?? c.images[0] }))).filter((s) => s.img);
  return <ul className="flex snap-x snap-mandatory overflow-x-auto lg:h-[min(44rem,82svh)] lg:snap-none lg:overflow-hidden" tabIndex={-1}>{strips.map(({ p, c, img }) => <li key={c.id} className="group relative h-[30rem] w-[72vw] shrink-0 snap-center overflow-hidden transition-[flex-grow] duration-600 ease-(--ease-out-x) sm:w-[42vw] lg:h-auto lg:w-0 lg:shrink lg:grow lg:basis-0 lg:hover:grow-[4.5] lg:focus-within:grow-[4.5]" style={{ background: c.stage }}>
    <Link href={`/products/${p.slug}?colour=${c.slug}`} className="absolute inset-0 focus-visible:-outline-offset-4" aria-label={`${p.name} in ${c.name}`}>
      <Image src={img.url} alt="" width={img.w} height={img.h} sizes="(min-width:1024px) 480px, 72vw" className="absolute top-[4%] left-1/2 h-[84%] w-auto max-w-none -translate-x-1/2" />
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 "><span className="display text-4xl whitespace-nowrap transition-transform duration-500 ease-(--ease-out-x) lg:absolute lg:bottom-4 lg:left-4 lg:translate-y-16 lg:group-focus-within:translate-y-0 lg:group-hover:translate-y-0">{c.name}</span></span></Link></li>)}</ul>;
}
