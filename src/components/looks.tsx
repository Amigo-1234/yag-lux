"use client";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import type { Look } from "@/lib/catalog";
import { CloseButton, Dialog } from "./dialog";
import { OutfitSheet } from "./outfit";
export function LookArt({ look, sizes }: { look: Look; sizes: string }) {
  if (look.image_top_url && look.image_bottom_url) return <span className="absolute inset-0 block"><Image src={look.image_bottom_url} alt="" width={620} height={1258} sizes={sizes} className="absolute top-[39%] left-1/2 h-[57%] w-auto max-w-none -translate-x-1/2" /><Image src={look.image_top_url} alt={look.title} width={1140} height={940} sizes={sizes} className="absolute top-[4%] left-1/2 h-[38%] w-auto max-w-none -translate-x-1/2" /></span>;
  return look.image_url ? <Image src={look.image_url} alt={look.title} fill sizes={sizes} className="object-contain p-[6%]" /> : null;
}
function Spots({ look, onPick }: { look: Look; onPick: () => void }) {
  return <>{look.hotspots.map((h) => <button key={h.slug} type="button" onClick={onPick} aria-label={`Shop ${h.name}`} style={{ left: `${h.x}%`, top: `${h.y}%` }} className="group/spot absolute z-10 -translate-x-1/2 -translate-y-1/2 p-1.5"><span className="flex h-9 min-w-9 items-center justify-center gap-1 bg-ink px-2 font-semibold text-white transition-colors group-hover/spot:bg-red"><Plus size={18} /><span className="hidden whitespace-nowrap group-hover/spot:inline group-focus-visible/spot:inline">{h.name}</span></span></button>)}</>;
}
/** One shoppable look, large. */
export function ShopTheLook({ looks }: { looks: Look[] }) {
  const [i, setI] = useState(0), [open, setOpen] = useState(false), look = looks[i];
  return <section aria-labelledby="look-h" className="stage grid lg:grid-cols-2" style={{ backgroundColor: look.stage_hex }}>
    <div className="relative mx-auto aspect-[4/5] w-full max-w-2xl"><LookArt look={look} sizes="(min-width:1024px) 42rem, 100vw" /><Spots look={look} onPick={() => setOpen(true)} /></div>
    <div className="wrap flex flex-col justify-center gap-6 py-10"><h2 id="look-h" className="display text-[clamp(4rem,9vw,9rem)]">{look.title}</h2><p className="max-w-md text-xl">{look.caption}</p>
      <ul className="max-w-md">{look.hotspots.map((h) => <li key={h.slug} className="border-t-2 border-ink/80 py-2 text-lg font-semibold">{h.name}</li>)}</ul>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => setOpen(true)}>Shop this look</button>{looks.length > 1 && <button type="button" className="btn btn-line" onClick={() => setI((i + 1) % looks.length)}>Next look</button>}</div></div>
    <OutfitSheet title={look.title} open={open} onClose={useCallback(() => setOpen(false), [setOpen])} picks={look.hotspots.map((h) => ({ slug: h.slug, colour: h.colour }))} />
  </section>;
}
/** Lookbook wall with a full-screen viewer: swipe, arrows or keyboard. */
export function Lookbook({ looks }: { looks: Look[] }) {
  const [at, setAt] = useState<number | null>(null), [shop, setShop] = useState<Look | null>(null), x = useRef(0), close = useCallback(() => setAt(null), [setAt]), closeShop = useCallback(() => setShop(null), [setShop]);
  const go = (d: number) => setAt((a) => (a === null ? a : (a + d + looks.length) % looks.length)), cur = at === null ? null : looks[at], span = ["md:col-span-7", "md:col-span-5", "md:col-span-5", "md:col-span-7"];
  return <><ul className="grid md:grid-cols-12">{looks.map((l, i) => <li key={l.id} className={`group relative h-[34rem] overflow-hidden md:h-[42rem] ${span[i % 4]}`} style={{ background: l.stage_hex }}><button type="button" onClick={() => setAt(i)} className="absolute inset-0 w-full text-left focus-visible:-outline-offset-4" aria-label={`Open look: ${l.title}`}><span className="absolute top-0 bottom-16 left-1/2 block aspect-[4/5] md:bottom-20 max-w-full -translate-x-1/2 transition-transform duration-500 ease-(--ease-out-x) group-hover:scale-[1.03]"><LookArt look={l} sizes="(min-width:768px) 40rem, 90vw" /></span><span className="display absolute bottom-4 left-4 text-5xl md:text-6xl">{l.title}</span></button></li>)}</ul>
    <Dialog open={!!cur} onClose={close} className="fixed inset-0 h-dvh w-screen" label="Look viewer">{cur && <div className="stage relative flex h-full flex-col" style={{ backgroundColor: cur.stage_hex }} onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }} onPointerDown={(e) => { x.current = e.clientX; }} onPointerUp={(e) => { const d = e.clientX - x.current; if (Math.abs(d) > 60) go(d < 0 ? 1 : -1); }}>
      <CloseButton onClick={close} className="absolute top-3 right-3 z-20 bg-ink text-white" /><div className="relative mx-auto min-h-0 w-full flex-1 touch-pan-y"><div className="absolute inset-y-0 left-1/2 aspect-[4/5] max-w-full -translate-x-1/2"><LookArt look={cur} sizes="100vw" /></div></div>
      <div className="flex items-end justify-between gap-4 bg-ink p-5 text-white"><div aria-live="polite"><p className="display text-4xl sm:text-5xl">{cur.title}</p><p className="mt-1">{cur.caption}</p></div><div className="flex shrink-0">{cur.shoppable && cur.hotspots.length > 0 && <button type="button" className="btn btn-red mr-2 !px-5" onClick={() => { close(); setShop(cur); }}>Shop it</button>}<button type="button" className="icon-btn h-13" aria-label="Previous look" onClick={() => go(-1)}><ChevronLeft /></button><button type="button" className="icon-btn h-13" aria-label="Next look" onClick={() => go(1)}><ChevronRight /></button></div></div></div>}</Dialog>
    <OutfitSheet title={shop?.title ?? "Look"} open={!!shop} onClose={closeShop} picks={shop?.hotspots.map((h) => ({ slug: h.slug, colour: h.colour })) ?? []} /></>;
}
