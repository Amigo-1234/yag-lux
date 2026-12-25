"use client";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Expand, Minus, Plus, Share2 } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ProductCard, ProductDetail, SizeChart } from "@/lib/types";
import { AddButton, Quantity, RestockForm, SizePicker, Swatches, useSelection } from "./buy-box";
import { CloseButton, Dialog } from "./dialog";
import { Money } from "./money";
import { ProductGrid, WishButton } from "./product-card";
import { useShop } from "./shop-provider";
import { WhatsAppLink } from "./whatsapp";

export function SizeTable({ chart }: { chart: SizeChart }) {
  const [inch, setInch] = useState(false);
  return <div><div className="mb-3 flex gap-1" role="group" aria-label="Units">{[false, true].map((u) => <button key={String(u)} type="button" aria-pressed={inch === u} onClick={() => setInch(u)} className={`min-h-11 border-[1.5px] border-ink px-4 font-semibold ${inch === u ? "bg-ink text-white" : ""}`}>{u ? "Inches" : "Centimetres"}</button>)}</div>
    <div className="overflow-x-auto"><table className="w-full text-left tabular-nums"><thead><tr className="border-b-2 border-ink"><th className="py-2 pr-4">Size</th>{chart.columns.map((c) => <th key={c} className="py-2 pr-4">{c}</th>)}</tr></thead><tbody>{chart.rows.map((r) => <tr key={r.size} className="border-b border-line"><th className="py-2 pr-4">{r.size}</th>{chart.columns.map((c, i) => <td key={c} className="py-2 pr-4">{r.values[i] == null ? "" : inch ? (r.values[i]! / 2.54).toFixed(1) : r.values[i]}</td>)}</tr>)}</tbody></table></div>
    {chart.how_to_measure && <><h3 className="mt-6 font-bold">How to measure</h3><p className="whitespace-pre-line">{chart.how_to_measure}</p></>}{chart.fit_notes && <><h3 className="mt-6 font-bold">Fit</h3><p className="whitespace-pre-line">{chart.fit_notes}</p></>}</div>;
}
function Gallery({ p, colour }: { p: ProductDetail; colour: ProductDetail["colours"][number] }) {
  const imgs = colour.images, [at, setAt] = useState(0), [full, setFull] = useState(false), [zoom, setZoom] = useState(false), rail = useRef<HTMLDivElement>(null), closeFull = useCallback(() => { setFull(false); setZoom(false); }, [setFull, setZoom]);
  const go = (i: number) => { const n = (i + imgs.length) % imgs.length; setAt(n); rail.current?.scrollTo({ left: n * rail.current.clientWidth, behavior: "smooth" }); }, im = imgs[at] ?? imgs[0];
  return <div className="lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)]"><div className="stage relative h-[min(130vw,72svh)] lg:h-full" style={{ backgroundColor: colour.stage }}>
    <div ref={rail} tabIndex={0} role="group" aria-label={`Photos of ${p.name} in ${colour.name}`} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
      {imgs.map((i, n) => <div key={i.url} className="relative h-full w-full shrink-0 snap-center">{i.kind === "photo" ? <Image src={i.url} alt={i.alt} fill sizes="(min-width:1024px) 60vw, 100vw" className="object-cover" /> : <Image src={i.url} alt={i.alt} fill priority={n === 0} sizes="(min-width:1024px) 60vw, 100vw" className="object-contain p-[5%] pb-24" />}</div>)}
      {p.video_url && <video src={p.video_url} controls playsInline preload="none" className="h-full w-full shrink-0 snap-center bg-ink object-contain" />}</div>
    <div className="absolute bottom-3 left-3 flex gap-1.5">{imgs.length > 1 && imgs.map((i, n) => <button key={i.url} type="button" aria-label={`Photo ${n + 1}`} aria-current={at === n} onClick={() => go(n)} className={`relative h-18 w-14 bg-paper ${at === n ? "outline-3 outline-ink" : "opacity-85 hover:opacity-100"}`}><Image src={i.url} alt="" fill sizes="56px" className={i.kind === "photo" ? "object-cover" : "object-contain p-0.5"} /></button>)}</div>
    <button type="button" className="absolute right-3 bottom-3 icon-btn bg-paper hover:bg-ink hover:text-white" aria-label="View full screen" onClick={() => setFull(true)}><Expand size={21} /></button></div>
    <Dialog open={full} onClose={closeFull} className="fixed inset-0 h-dvh w-screen" label={`${p.name}, full screen`}><div className="relative h-full" style={{ background: colour.stage }} onKeyDown={(e) => { if (e.key === "ArrowRight") go(at + 1); if (e.key === "ArrowLeft") go(at - 1); }}>
      <div className="h-full touch-auto overflow-auto"><button type="button" onClick={() => setZoom(!zoom)} aria-label={zoom ? "Zoom out" : "Zoom in"} className={`relative block ${zoom ? "h-[220%] w-[220%] cursor-zoom-out" : "size-full cursor-zoom-in"}`}><Image src={im.url} alt={im.alt} fill sizes="200vw" className="object-contain" /></button></div>
      <CloseButton onClick={closeFull} className="absolute top-3 right-3 bg-ink text-white" />{imgs.length > 1 && <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 bg-ink text-white"><button type="button" className="icon-btn" aria-label="Previous photo" onClick={() => go(at - 1)}><ChevronLeft /></button><button type="button" className="icon-btn" aria-label="Next photo" onClick={() => go(at + 1)}><ChevronRight /></button></div>}</div></Dialog></div>;
}
const Acc = ({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) => <details className="acc group border-t border-line" open={open}><summary className="flex min-h-14 items-center justify-between py-3 text-lg font-bold">{title}<Plus size={22} className="group-open:hidden" /><Minus size={22} className="hidden group-open:block" /></summary><div className="pb-5 whitespace-pre-line">{children}</div></details>;
export function ProductView({ p, initial, whatsapp, siteUrl, shipping, returns }: { p: ProductDetail; initial?: string; whatsapp: string; siteUrl: string; shipping: string; returns: string }) {
  const router = useRouter(), sel = useSelection(p, initial), { add, say } = useShop(), [qty, setQty] = useState(1), [nudge, setNudge] = useState(false), [guide, setGuide] = useState(false), closeGuide = useCallback(() => setGuide(false), [setGuide]), sizes = useRef<HTMLDivElement>(null), out = sel.chosen && sel.max < 1, gone = out ? (sel.top!.max < 1 ? sel.top! : sel.bottom!) : null;
  const n = Math.min(qty, Math.max(1, sel.max)), need = () => { setNudge(true); sizes.current?.scrollIntoView({ block: "center", behavior: "smooth" }); };
  useEffect(() => { try { const k = "yl_recent", l = (JSON.parse(localStorage.getItem(k) ?? "[]") as string[]).filter((x) => x !== p.slug); localStorage.setItem(k, JSON.stringify([p.slug, ...l].slice(0, 9))); } catch { /* private mode */ } }, [p.slug]);
  const pickColour = (s: string) => { sel.setColour(s); const u = new URL(location.href); u.searchParams.set("colour", s); history.replaceState(null, "", u); };
  const url = `${siteUrl}/products/${p.slug}?colour=${sel.colour.slug}`, ask = `Hello YAG LUX, I'm interested in the ${p.name} in ${sel.colour.name}${sel.top ? `, size ${sel.top.size}${sel.bottom ? ` top and ${sel.bottom.size} bottom` : ""}` : ""}. Is it available? ${url}`;
  const share = async () => { try { if (navigator.share) await navigator.share({ title: p.name, url }); else { await navigator.clipboard.writeText(url); say("Link copied"); } } catch { /* dismissed */ } };
  const low = sel.chosen && !out && (sel.top?.low || sel.bottom?.low);
  return <div className="grid lg:grid-cols-[3fr_2fr]"><Gallery key={sel.colour.id} p={p} colour={sel.colour} />
    <div className="px-5 pt-8 pb-28 sm:px-8 lg:px-12 lg:py-12">
      <div className="flex items-start justify-between gap-3"><h1 className="display text-[clamp(3.6rem,6vw,6rem)]">{p.name}</h1><WishButton id={p.id} colourId={sel.colour.id} name={p.name} className="-mr-2" /></div>
      <p className="mt-3 text-2xl font-bold"><Money v={sel.price} was={p.compare_at_minor} /></p>{p.price_status !== "confirmed" && p.price_minor != null && <p className="text-mute">Price to be confirmed</p>}
      <p className="mt-5 text-lg">{p.description}</p>
      <div className="mt-7 space-y-6"><div><p className="mb-1"><b>Colour</b> {sel.colour.name}</p><Swatches name={p.name} colours={p.colours} value={sel.colour.slug} onChange={pickColour} /></div>
        <div ref={sizes}><SizePicker sel={sel} onGuide={p.size_chart && <button type="button" className="link" onClick={() => setGuide(true)}>Size guide</button>} />{nudge && !sel.chosen && <p role="alert" className="mt-2 font-semibold text-red-deep">Choose a size first.</p>}{low && <p className="mt-2 font-semibold">Last few in this size</p>}{p.set_mode !== "single" && <p className="mt-2 text-mute">{p.set_mode === "together" ? "Top and bottom come in the same size." : "Pick a size for each half."}</p>}</div>
        {gone ? <RestockForm key={gone.id} variant={gone} label={`${sel.colour.name}, ${gone.size}`} /> : sel.price == null && whatsapp ? <WhatsAppLink number={whatsapp} text={`Hello YAG LUX, how much is the ${p.name} in ${sel.colour.name}? ${url}`} className="btn btn-red w-full">Ask for the price on WhatsApp</WhatsAppLink> : <div className="space-y-2"><div className="flex gap-2"><Quantity value={n} max={sel.chosen ? sel.max : 20} onChange={setQty} label="Quantity" /><AddButton p={p} sel={sel} qty={n} className="flex-1" onNeedSize={need} /></div>
          <button type="button" className="btn btn-line w-full" disabled={sel.price == null} onClick={async () => { if (!sel.chosen) return need(); if (await add([{ variantId: sel.top!.id, bottomVariantId: sel.bottom?.id ?? null, quantity: n }])) router.push("/checkout"); }}>Buy now</button></div>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2"><button type="button" className="flex min-h-11 items-center gap-2 font-semibold hover:underline" onClick={share}><Share2 size={19} />Share</button><WhatsAppLink number={whatsapp} text={ask}>Ask about this on WhatsApp</WhatsAppLink></div></div>
      <div className="mt-8 border-b border-line">{p.materials && <Acc title="Materials">{p.materials}</Acc>}{p.fit && <Acc title="Fit and sizing">{p.fit}</Acc>}{p.care && <Acc title="Care">{p.care}</Acc>}<Acc title="Delivery">{shipping || "Enter your address at checkout to see the options and cost for your area before you pay."}</Acc>{returns && <Acc title="Returns and exchanges">{returns}</Acc>}</div></div>
    {!gone && sel.price != null && <div data-sticky className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-paper px-4 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden"><p className="min-w-0 flex-1 leading-tight"><span className="block truncate font-bold">{sel.colour.name}{sel.top ? `, ${sel.top.size}` : ""}</span><Money v={sel.price} /></p><AddButton p={p} sel={sel} qty={n} className="shrink-0" onNeedSize={need} /></div>}
    {p.size_chart && <Dialog open={guide} onClose={closeGuide} className="modal" label="Size guide"><div className="relative p-6 sm:p-10"><CloseButton onClick={closeGuide} className="absolute top-3 right-3" /><h2 className="display mb-5 text-5xl">{p.size_chart.name}</h2><SizeTable chart={p.size_chart} /></div></Dialog>}</div>;
}
export function Recent({ not }: { not: string }) {
  const [items, setItems] = useState<ProductCard[]>([]);
  useEffect(() => { let l: string[] = []; try { l = (JSON.parse(localStorage.getItem("yl_recent") ?? "[]") as string[]).filter((s) => s !== not).slice(0, 4); } catch { /* private mode */ } if (l.length) fetch(`/api/products?slugs=${l.join(",")}`).then((r) => r.json()).then(setItems).catch(() => {}); }, [not]);
  return items.length ? <section><h2 className="display wrap pt-16 pb-6 text-6xl">You looked at</h2><ProductGrid items={items} /></section> : null;
}
