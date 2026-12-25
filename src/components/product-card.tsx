"use client";
import { Heart, Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import type { ProductCard as P } from "@/lib/types";
import { AddButton, RestockForm, SizePicker, Swatches, useSelection } from "./buy-box";
import { CloseButton, Dialog } from "./dialog";
import { Money } from "./money";
import { SetArt } from "./set-art";
import { useShop } from "./shop-provider";

export function WishButton({ id, colourId, name, className = "" }: { id: string; colourId?: string; name: string; className?: string }) {
  const { bag, wish } = useShop(), on = bag.wishlist.includes(id);
  return <button type="button" className={`icon-btn ${className}`} aria-pressed={on} aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`} onClick={() => wish(id, colourId)}><Heart key={String(on)} size={23} className={on ? "pop fill-ink" : ""} /></button>;
}
export function QuickView({ p, colour, open, onClose }: { p: P; colour: string; open: boolean; onClose: () => void }) {
  return <Dialog open={open} onClose={onClose} className="modal" label={`Quick view, ${p.name}`}><QuickBody p={p} colour={colour} onClose={onClose} /></Dialog>;
}
function QuickBody({ p, colour, onClose }: { p: P; colour: string; onClose: () => void }) {
  const sel = useSelection(p, colour), [nudge, setNudge] = useState(false);
  return <div className="grid md:grid-cols-2">
    <div className="stage relative aspect-[5/4] md:aspect-[4/5]" style={{ backgroundColor: sel.colour.stage }}><div className="absolute inset-y-0 left-1/2 aspect-[4/5] -translate-x-1/2"><SetArt colour={sel.colour} name={p.name} sizes="(min-width:768px) 30rem, 60vw" /></div></div>
    <div className="relative flex flex-col gap-5 p-6 md:p-8"><CloseButton onClick={onClose} className="absolute top-2 right-2" />
      <div className="pr-10"><h2 className="display text-5xl">{p.name}</h2><p className="mt-2 text-xl font-bold"><Money v={sel.price} was={p.compare_at_minor} /></p></div>
      <div><p className="mb-1 font-semibold">{sel.colour.name}</p><Swatches name={p.name} colours={p.colours} value={sel.colour.slug} onChange={sel.setColour} /></div>
      <SizePicker sel={sel} />{nudge && !sel.chosen && <p role="alert" className="font-semibold text-red-deep">Choose a size to add this.</p>}
      {sel.chosen && sel.max < 1 ? <RestockForm key={sel.top!.id} variant={sel.top!.max < 1 ? sel.top! : sel.bottom!} label={`${sel.colour.name}, ${sel.top!.max < 1 ? sel.top!.size : sel.bottom!.size}`} /> : <AddButton p={p} sel={sel} onNeedSize={() => setNudge(true)} />}
      <Link className="link font-semibold" href={`/products/${p.slug}?colour=${sel.colour.slug}`}>See full details</Link>
    </div></div>;
}
export function ProductCard({ p, prefer, priority }: { p: P; prefer?: string[]; priority?: boolean }) {
  const start = p.colours.find((c) => prefer?.some((x) => c.name.toLowerCase().split(" / ").includes(x.toLowerCase()))) ?? p.colours[0];
  const [slug, setSlug] = useState(start?.slug), [quick, setQuick] = useState(false), close = useCallback(() => setQuick(false), [setQuick]);
  if (!start) return null;
  const c = p.colours.find((x) => x.slug === slug) ?? start, gone = p.colours.every((x) => x.variants.every((v) => v.max < 1)), off = p.compare_at_minor && p.price_minor && p.compare_at_minor > p.price_minor ? Math.round((1 - p.price_minor / p.compare_at_minor) * 100) : 0;
  return <article className="tile stage relative flex flex-col" style={{ backgroundColor: c.stage }}>
    <Link href={`/products/${p.slug}?colour=${c.slug}`} className="block focus-visible:-outline-offset-4">
      <span className="relative block aspect-[4/5] overflow-hidden"><SetArt colour={c} name={p.name} priority={priority} sizes="(min-width:1024px) 25vw, 50vw" /></span>
      <span className="block px-3 sm:px-5"><span className="block text-[1.05rem] leading-tight font-bold sm:text-xl">{p.name}</span><Money v={p.price_minor} was={p.compare_at_minor} className="mt-0.5 block" /></span>
    </Link>
    {(gone || off > 0) && <p className="absolute top-3 left-3 bg-ink px-2 py-1 text-sm font-bold text-white">{gone ? "Sold out" : `${off}% off`}</p>}
    <WishButton id={p.id} colourId={c.id} name={p.name} className="absolute top-1 right-1" />
    <div className="mt-auto flex items-end justify-between gap-1 px-2 pt-2 pb-3 sm:px-4 sm:pb-4">
      {p.colours.length > 1 ? <Swatches small name={p.name} colours={p.colours} value={c.slug} onChange={setSlug} /> : <span />}
      <button type="button" className="icon-btn shrink-0 bg-ink text-white transition-colors hover:bg-white hover:text-ink" aria-label={`Quick add ${p.name}`} onClick={() => setQuick(true)}><Plus size={24} /></button>
    </div>
    <QuickView p={p} colour={c.slug} open={quick} onClose={close} />
  </article>;
}
export const ProductGrid = ({ items, prefer, cols = "lg:grid-cols-4", eager = 0 }: { items: P[]; prefer?: string[]; cols?: string; eager?: number }) => <ul className={`grid grid-cols-2 max-lg:[&>li:last-child:nth-child(odd)]:col-span-2 ${items.length < 4 ? ["", "lg:grid-cols-2", "lg:grid-cols-2", "lg:grid-cols-3"][items.length] : cols}`}>{items.map((p, i) => <li key={p.id} className="grid"><ProductCard p={p} prefer={prefer} priority={i < eager} /></li>)}</ul>;
